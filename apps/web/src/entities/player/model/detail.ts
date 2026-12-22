import { create } from 'zustand';
import type { PlayerProfileRead } from '../../../../../../packages/contracts/src/types';

/** The record a player's detail opens on: this season or the club career. */
export type PlayerScope = 'season' | 'career';

/** Whose detail to open: ours by id alone; another club's with the club he plays for, as a hint. */
export interface PlayerTarget {
  id: string;
  club?: string;
  scope?: PlayerScope;
  /** An already checked name can supply the sheet's first read for this revision only. */
  resolved?: { world: string; revision: number; profile: PlayerProfileRead };
}

/**
 * The player whose detail is open: one at a time, from any view and over any dialog, the way club
 * details open (→WEB-59). `scope` is the record it starts on; players who left only have their
 * club career. `opened` counts the openings, so a sheet opened again — from a team sheet opened
 * over it — mounts anew on top.
 */
export const usePlayerDetail = create<{
  id?: string;
  club?: string;
  scope: PlayerScope;
  resolved?: PlayerTarget['resolved'];
  opened: number;
  open: (target: PlayerTarget) => void;
  close: () => void;
}>((set) => ({
  scope: 'career',
  opened: 0,
  open: ({ id, club, scope = 'career', resolved }) =>
    set(({ opened }) => ({ id, club, scope, resolved, opened: opened + 1 })),
  close: () => set({ id: undefined, club: undefined, resolved: undefined }),
}));

/** Opens a player's detail over whatever is shown. */
export function openPlayer(target: PlayerTarget) {
  usePlayerDetail.getState().open(target);
}
