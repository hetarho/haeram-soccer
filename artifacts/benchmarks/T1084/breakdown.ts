/**
 * T1084: median ms of each incremental derivation for the reply reaching minute 11 and minute 87,
 * built reply by reply as the staging sends them. Run from the tree's root:
 *   pnpm exec tsx artifacts/benchmarks/T1084/breakdown.ts
 */
import { nextOwnFixture, simulateMatch } from '../../../packages/engine/src/index';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { stagedPlayback } from '../../../packages/engine/src/testing';
import {
  createFigureActionWindows,
  createGaitDistances,
  createKeepersBySample,
  createPresentationTimeline,
  extendDeadBallBeats,
  type Preparation,
} from '../../../apps/web/src/entities/match/logic';
import { createGoalInstants } from '../../../apps/web/src/features/match-viewer/lib/goalFeedback';
import { extendTrackTravel } from '../../../apps/web/src/features/match-viewer/lib/playbackTimeline';

const w = careerWorld({ country: 'ENG', seed: 'moments' });
const staged = stagedPlayback(simulateMatch(w, nextOwnFixture(w)!, true));
const parts = ['samples', 'travel', 'beats', 'goals', 'windows', 'gait', 'keepers'] as const;
const totals: Record<number, Record<string, number[]>> = {};
for (let rep = 0; rep < 25; rep++)
  for (const target of [9, 85]) {
    const t = createPresentationTimeline();
    const travel: number[] = [];
    const beats: Preparation[] = [];
    const starts: number[] = [];
    const goals = createGoalInstants(staged.record);
    const windows = createFigureActionWindows();
    const gait = createGaitDistances();
    const keepers = createKeepersBySample(staged.squads);
    for (let n = 1; n <= target + 2; n = n === 1 ? 3 : n + 2) {
      const frames = staged.frames.slice(0, n);
      const time: Record<string, number> = {};
      let at = performance.now();
      const lap = (name: string) => {
        const now = performance.now();
        time[name] = now - at;
        at = now;
      };
      const from = t.frames;
      const sFrom = t.read().samples.length;
      t.extend(frames);
      const timed = t.read();
      for (let k = sFrom; k < timed.samples.length; k++)
        starts[timed.samples[k]!.frame] ??= timed.samples[k]!.time;
      lap('samples');
      extendTrackTravel(travel, timed.track);
      lap('travel');
      extendDeadBallBeats(beats, frames, from);
      lap('beats');
      goals.extend(frames, starts);
      lap('goals');
      windows.extend(frames, timed);
      lap('windows');
      gait.extend(timed.samples);
      lap('gait');
      keepers.extend(timed.samples);
      lap('keepers');
      if (n === target + 2 && rep > 3) {
        totals[target] ??= Object.fromEntries(parts.map((p) => [p, []]));
        for (const p of parts) totals[target]![p]!.push(time[p]!);
      }
    }
  }
const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!.toFixed(3);
for (const target of [9, 85])
  console.log(target, Object.fromEntries(parts.map((p) => [p, med(totals[target]![p]!)])));
