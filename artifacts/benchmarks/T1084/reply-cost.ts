/**
 * T1084: main-thread time to take in one staging reply near minute 10 and near minute 85 (ARCH-34).
 *
 * `whole` (the pre-T1084 Pitch path, runnable on any tree): each reply copies the frame list and
 * reads the pitch's seven frame-wide derivations over every frame so far (`presentationSamples`,
 * ball travel, `deadBallBeats`, `goalInstants`, `figureActionWindows`, `gaitDistances`,
 * `keepersBySample`). `incremental` (T1084): the reply's frames are added to a playback timeline
 * built up to the previous reply (`createPlaybackTimeline`). Usage, from a tree's root:
 *   pnpm exec tsx artifacts/benchmarks/T1084/reply-cost.ts whole|incremental [reps]
 * Every reply arriving at minutes 5–15 and 81–91 is timed over `reps` passes; prints one JSON line
 * with the median, mean and p90 ms per reply in each window (performance.now, CPU-bound) and the
 * minute-85 to minute-10 ratios. The mean counts the replies on which V8 grows the long arrays.
 */
import type { MatchPlayback } from '../../../packages/contracts/src/types';
import { nextOwnFixture, simulateMatch } from '../../../packages/engine/src/index';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { stagedPlayback } from '../../../packages/engine/src/testing';
import {
  deadBallBeats,
  figureActionWindows,
  gaitDistances,
  keepersBySample,
  presentationSamples,
} from '../../../apps/web/src/entities/match/logic';
import { goalInstants } from '../../../apps/web/src/features/match-viewer/lib/goalFeedback';

const mode = process.argv[2] === 'incremental' ? 'incremental' : 'whole';
const reps = Number(process.argv[3] ?? 40);
const w = careerWorld({ country: 'ENG', seed: 'moments' });
const staged = stagedPlayback(simulateMatch(w, nextOwnFixture(w)!, true));
const base: MatchPlayback = { ...staged, frames: [], staged: { done: false } };
const BATCH = 2;

function wholeRead(playback: MatchPlayback) {
  const { frames } = playback;
  const timed = presentationSamples(frames);
  let sum = 0;
  const travel = timed.track.map((point, i) => {
    const before = timed.track[i - 1];
    if (before) sum += Math.hypot(point[0] - before[0], point[1] - before[1]);
    return sum;
  });
  const starts: number[] = [];
  for (const sample of timed.samples) starts[sample.frame] ??= sample.time;
  return [
    travel,
    deadBallBeats(frames),
    goalInstants(playback.record, frames, starts),
    figureActionWindows(frames),
    gaitDistances(timed.samples),
    keepersBySample(timed.samples, playback.squads),
  ];
}

/** Replies as the staging sends them: the first minute alone, then batches (→MATCH-39). */
const replyEnds: number[] = [];
for (let n = 1; n < staged.frames.length; n = n === 1 ? 1 + BATCH : n + BATCH)
  replyEnds.push(Math.min(n, staged.frames.length));
replyEnds.push(staged.frames.length);
/** The replies arriving around minute 10 and minute 85. */
const WINDOWS = { minute10: [5, 15], minute85: [81, 91] } as const;
const inWindow = (n: number) =>
  Object.entries(WINDOWS).find(([, [from, to]]) => n >= from && n <= to)?.[0];

async function main() {
  const createPlaybackTimeline =
    mode === 'incremental'
      ? (await import('../../../apps/web/src/features/match-viewer/lib/playbackTimeline'))
          .createPlaybackTimeline
      : undefined;
  const times: Record<string, number[]> = { minute10: [], minute85: [] };
  // One pass over the match: every reply taken in as the pitch takes it, the windows' ones timed.
  const pass = (record: boolean) => {
    const timeline = createPlaybackTimeline?.();
    let frames = staged.frames.slice(0, 0);
    for (const n of replyEnds) {
      const window = inWindow(n);
      if (!timeline && !window) {
        frames = staged.frames.slice(0, n);
        continue;
      }
      const start = performance.now();
      // The staging's copy of the frame list, then the pitch's reading of it.
      frames = [...frames, ...staged.frames.slice(frames.length, n)];
      const playback = { ...base, frames };
      if (timeline) timeline.read(playback);
      else wholeRead(playback);
      const ms = performance.now() - start;
      if (record && window) times[window]!.push(ms);
    }
  };
  for (let r = 0; r < 3; r++) pass(false);
  for (let r = 0; r < reps; r++) pass(true);
  const stats = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return {
      replies: values.length,
      median: +sorted[Math.floor(sorted.length / 2)]!.toFixed(3),
      mean: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(3),
      p90: +sorted[Math.floor(sorted.length * 0.9)]!.toFixed(3),
    };
  };
  const m10 = stats(times.minute10!);
  const m85 = stats(times.minute85!);
  console.log(
    JSON.stringify({
      mode,
      frames: staged.frames.length,
      reps,
      minute10: m10,
      minute85: m85,
      medianRatio85to10: +(m85.median / m10.median).toFixed(2),
      meanRatio85to10: +(m85.mean / m10.mean).toFixed(2),
    }),
  );
}
void main();
