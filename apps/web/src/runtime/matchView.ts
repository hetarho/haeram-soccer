import { create } from 'zustand';
import type { MatchPlayback } from '../../../../packages/contracts/src/types';
import { useGameState } from './store';

/** A factual storyline of the next own match (→TALE-2); people and clubs by id and shown name. */
export type MatchStory =
  | {
      kind: 'oldBoy';
      player: string;
      name: string;
      club: string;
      matches: number;
      goals: number;
    }
  | { kind: 'milestone'; player: string; name: string; of: 'goals' | 'matches'; mark: number }
  | { kind: 'debut'; player: string; name: string }
  | { kind: 'revenge'; club: string; ours: number; theirs: number }
  | {
      kind: 'rival';
      clubId: string;
      club: string;
      gap: number;
      place: number;
      rivalPlace: number;
    }
  | { kind: 'run'; club: string; without: 'win' | 'defeat'; count: number };

interface MatchPresentation {
  matchId?: string;
  finished: boolean;
  /** What stood at the kick-off of the match last watched; this play session only (→TALE-5). */
  told?: { world: string; fixture: string; stories: MatchStory[] };
}

/** Presentation completion is separate from the already settled simulation result. */
export const useMatchView = create<MatchPresentation & { set: (state: MatchPresentation) => void }>(
  (set) => ({ finished: false, set }),
);

export function unfinishedPlayback(
  playback: MatchPlayback | undefined,
  presentation: MatchPresentation,
) {
  return playback && presentation.matchId === playback.record.id && !presentation.finished
    ? playback
    : undefined;
}

/** A watched match is settled while its picture still runs: until then nothing may read on (→TALE-4). */
export const useResultHidden = () => {
  const id = useGameState((state) => state.playback?.record.id);
  return useMatchView((view) => !!id && !(view.finished && view.matchId === id));
};

export function useUnfinishedPlayback() {
  const playback = useGameState((state) => state.playback);
  return unfinishedPlayback(playback, useMatchView());
}
