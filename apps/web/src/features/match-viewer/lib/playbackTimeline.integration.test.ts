import { expect, it } from 'vitest';
import type { MatchPlayback } from '../../../../../../packages/contracts/src/types';
import { nextOwnFixture, simulateMatch } from '../../../../../../packages/engine/src/index';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { stagedPlayback } from '../../../../../../packages/engine/src/testing';
import {
  deadBallBeats,
  figureActionWindows,
  gaitDistances,
  keepersBySample,
  presentationSamples,
} from '../../../entities/match/logic';
import { STAGING_BATCH_MINUTES } from '../../../runtime/stagingProtocol';
import { goalInstants } from './goalFeedback';
import { createPlaybackTimeline } from './playbackTimeline';

const w = careerWorld({ country: 'ENG', seed: 'moments' });
// A released own match carries its script; its frames are its staging, all at once (→MATCH-39).
const staged = stagedPlayback(simulateMatch(w, nextOwnFixture(w)!, true));

/** The pitch's seven frame-wide readings over `frames`, each read from all of them at once. */
function wholeRead(playback: MatchPlayback) {
  const { frames } = playback;
  const timed = presentationSamples(frames);
  const starts: number[] = [];
  for (const sample of timed.samples) starts[sample.frame] ??= sample.time;
  let sum = 0;
  return {
    samples: timed.samples,
    times: timed.times,
    sampleBreaks: timed.samples.slice(1).map((_, k) => timed.sampleBreak(k)),
    track: timed.track,
    trackTimes: timed.trackTimes,
    trackBreaks: timed.track.slice(1).map((_, k) => timed.trackBreak(k)),
    travel: timed.track.map((point, i) => {
      const before = timed.track[i - 1];
      if (before) sum += Math.hypot(point[0] - before[0], point[1] - before[1]);
      return sum;
    }),
    preparations: deadBallBeats(frames),
    goals: goalInstants(playback.record, frames, starts),
    windows: [...figureActionWindows(frames)],
    distances: [...gaitDistances(timed.samples)].map(([id, row]) => [id, [...row]]),
    keepers: keepersBySample(timed.samples, playback.squads),
  };
}

it('extends the playback by each staging reply to what reading every frame at once gives (T1084)', () => {
  const base: MatchPlayback = { ...staged, frames: [], staged: { done: false } };
  const timeline = createPlaybackTimeline();
  expect(timeline.read(base)!.timed.samples).toEqual([]);
  // The staging's replies: the first minute alone, then batches (→MATCH-39).
  let frames = staged.frames.slice(0, 1);
  let boundaries = 0;
  while (true) {
    const playback = { ...base, frames };
    const got = timeline.read(playback)!;
    // Reading the same frames again takes nothing in and keeps the reading.
    expect(timeline.read({ ...playback })).toBe(got);
    const { timed } = got;
    expect({
      samples: timed.samples,
      times: timed.times,
      sampleBreaks: timed.samples.slice(1).map((_, k) => timed.sampleBreak(k)),
      track: timed.track,
      trackTimes: timed.trackTimes,
      trackBreaks: timed.track.slice(1).map((_, k) => timed.trackBreak(k)),
      travel: got.travel,
      preparations: got.preparations,
      goals: got.goals,
      windows: [...got.windows],
      distances: [...got.distances].map(([id, row]) => [id, [...row]]),
      keepers: got.keepers,
    }).toEqual(wholeRead(playback));
    boundaries++;
    if (frames.length === staged.frames.length) break;
    frames = [
      ...frames,
      ...staged.frames.slice(frames.length, frames.length + STAGING_BATCH_MINUTES),
    ];
  }
  expect(boundaries).toBeGreaterThan(40);
  // The whole match was read: goals, beats, every kind of figure action and keepers in every sample.
  const whole = wholeRead(staged);
  expect(whole.goals.length).toBe(staged.record.score.home + staged.record.score.away);
  expect(whole.preparations.length).toBeGreaterThan(0);
  const kinds = new Set(whole.windows.flatMap(([, list]) => list.map((window) => window.kind)));
  for (const kind of ['kick', 'shot', 'tackle'] as const) expect(kinds).toContain(kind);
  // Another playback starts its own reading.
  const other = { ...staged, frames: staged.frames.slice(0, 3) };
  expect(timeline.read(other)!.timed.samples).toEqual(presentationSamples(other.frames).samples);
});
