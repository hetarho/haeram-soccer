import type { MatchPlayback } from '../../../../../../packages/contracts/src/types';
import {
  createFigureActionWindows,
  createGaitDistances,
  createKeepersBySample,
  createPresentationTimeline,
  extendDeadBallBeats,
  type FigureActionWindow,
  type Preparation,
  type PresentationTimeline,
} from '../../../entities/match/logic';
import { createGoalInstants, type GoalInstant } from './goalFeedback';

/**
 * Everything the pitch reads over a playback's frames (→MATCH-12/37, WEB-32/94): its samples and
 * ball track on the presentation clock, the ball's travel, the dead-ball beats, the goal instants,
 * each player's action windows and metres travelled, and who is in goal in each sample.
 */
export interface PlaybackTimeline {
  timed: PresentationTimeline;
  /** The ground distance the ball has travelled by each track point, pitch units. */
  travel: number[];
  preparations: Preparation[];
  goals: GoalInstant[];
  windows: ReadonlyMap<string, readonly FigureActionWindow[]>;
  distances: ReadonlyMap<string, Float64Array>;
  keepers: [string | undefined, string | undefined][];
}

/** The timeline of no playback. */
export const EMPTY_PLAYBACK_TIMELINE: PlaybackTimeline = {
  timed: createPresentationTimeline().read(),
  travel: [],
  preparations: [],
  goals: [],
  windows: new Map(),
  distances: new Map(),
  keepers: [],
};

/** Adds to `travel` (that of the track before its length) the distance by each later track point. */
export function extendTrackTravel(
  travel: number[],
  track: readonly (readonly [number, number, number])[],
) {
  for (let i = travel.length; i < track.length; i++) {
    const before = track[i - 1];
    travel.push(
      before ? travel[i - 1]! + Math.hypot(track[i]![0] - before[0], track[i]![1] - before[1]) : 0,
    );
  }
  return travel;
}

/**
 * The playback's derivations built once per frame (T1084): a staging reply adds its minutes to the
 * same timeline instead of reading the whole match again, so taking a reply in costs its new frames
 * only. `read` returns a new `PlaybackTimeline` whenever the frames grow, equal to reading all the
 * frames at once; its arrays and maps keep growing with the playback, so a reader reads the latest.
 * A playback that does not extend the one read before (another match, roster or record, fewer or
 * other frames) starts a new timeline. Presentation only: nothing here changes a frame or a fact.
 */
export function createPlaybackTimeline() {
  let source: MatchPlayback | undefined;
  let current: PlaybackTimeline | undefined;
  let next: ((playback: MatchPlayback) => PlaybackTimeline) | undefined;
  const start = (playback: MatchPlayback) => {
    const timeline = createPresentationTimeline();
    const travel: number[] = [];
    const preparations: Preparation[] = [];
    const starts: number[] = [];
    const goals = createGoalInstants(playback.record);
    const windows = createFigureActionWindows();
    const distances = createGaitDistances();
    const keepers = createKeepersBySample(playback.squads);
    return (grown: MatchPlayback): PlaybackTimeline => {
      const from = timeline.frames;
      const samplesFrom = timeline.read().samples.length;
      timeline.extend(grown.frames);
      const timed = timeline.read();
      for (let k = samplesFrom; k < timed.samples.length; k++)
        starts[timed.samples[k]!.frame] ??= timed.samples[k]!.time;
      return {
        timed,
        travel: extendTrackTravel(travel, timed.track),
        preparations: extendDeadBallBeats(preparations, grown.frames, from),
        goals: goals.extend(grown.frames, starts),
        windows: windows.extend(grown.frames, timed),
        distances: distances.extend(timed.samples),
        keepers: keepers.extend(timed.samples),
      };
    };
  };
  /** Whether `playback` is `source` with more frames after the ones it had. */
  const extendsSource = (playback: MatchPlayback) => {
    if (!source || !next) return false;
    const before = source.frames;
    const after = playback.frames;
    return (
      playback.record === source.record &&
      playback.squads === source.squads &&
      after.length >= before.length &&
      (!before.length ||
        (after[0] === before[0] && after[before.length - 1] === before[before.length - 1]))
    );
  };
  return {
    read(playback: MatchPlayback | undefined): PlaybackTimeline | undefined {
      if (!playback) {
        source = current = next = undefined;
        return undefined;
      }
      const fresh = !extendsSource(playback);
      if (fresh) next = start(playback);
      const more = fresh || playback.frames.length > source!.frames.length;
      source = playback;
      if (more) current = next!(playback);
      return current;
    },
  };
}
