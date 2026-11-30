import { expect, it } from 'vitest';
import type {
  MatchEvent,
  MatchFrame,
  MatchPlayback,
  PlayerMotion,
} from '../../../../../../packages/contracts/src/types';
import {
  deadBallBeats,
  figureActionWindows,
  gaitDistances,
  keepersBySample,
  presentationSamples,
} from '../../../entities/match/logic';
import { createPlaybackTimeline } from './playbackTimeline';

const motion = (id: string, position: [number, number], keeper = false): PlayerMotion => ({
  id,
  position,
  velocity: [0, 0],
  state: keeper ? 'keeper' : 'run',
  intent: position,
});

/** Minute `i`: samples at 0, 30 and 58 s with the keeper at `keeper`, and `events`. */
function frame(i: number, keeper: [number, number], events: MatchEvent[] = []): MatchFrame {
  return {
    minute: i + 1,
    label: String(i + 1),
    period: 1,
    score: { home: 0, away: 0 },
    ball: [50, 50],
    startSeconds: i * 60,
    motion: [0, 30, 58].map((t) => ({
      elapsedSeconds: i * 60 + t,
      ball: [50 + t / 10, 50],
      players: [[motion('shooter', [80, 50 + t / 10])], [motion('keeper', keeper, true)]],
    })),
    ballTrack: [
      [50, 50, 0],
      [80, 50, 0],
    ],
    ballTimes: [i * 60 + 10, i * 60 + 40],
    events,
    stoppages: i === 1 ? [{ kind: 'goalKick', dead: 50, settled: 55, kick: 70 }] : undefined,
  } as MatchFrame;
}

// A shot saved in the minute's last two seconds: where the keeper is drawn then runs on to the
// next minute's first sample, so its catch becomes a dive once that minute arrives.
const save: MatchEvent = {
  t: 59.5,
  kind: 'shot',
  side: 0,
  actor: 'shooter',
  opponent: 'keeper',
  from: [80, 50],
  to: [100, 45],
  outcome: 'save',
  text: '',
};
const frames = [
  frame(0, [100, 45], [save]),
  frame(1, [100, 60]),
  frame(2, [100, 60], [{ ...save, t: 20, outcome: 'save' }]),
];
const playback = {
  record: { id: 'm', home: 'a', away: 'b', score: { home: 0, away: 0 }, highlights: [] },
  squads: [[], []],
  frames: [],
} as unknown as MatchPlayback;

it('reads a minute-end save again once the next minute arrives (T1084)', () => {
  const timeline = createPlaybackTimeline();
  for (let n = 1; n <= frames.length; n++) {
    const shown = frames.slice(0, n);
    const got = timeline.read({ ...playback, frames: shown })!;
    const timed = presentationSamples(shown);
    expect([...got.windows]).toEqual([...figureActionWindows(shown)]);
    expect(got.preparations).toEqual(deadBallBeats(shown));
    expect(got.distances).toEqual(gaitDistances(timed.samples));
    expect(got.keepers).toEqual(keepersBySample(timed.samples, playback.squads));
    expect(got.windows.get('keeper')?.[0]?.kind).toBe(n === 1 ? 'catch' : 'dive');
  }
});
