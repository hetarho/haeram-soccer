import { create } from 'zustand';

let opened = 0;

/**
 * The clubs whose details are open, oldest first: a club named inside a detail opens on top of it
 * and closing returns to the one below (→WEB-58). Opening a club already in the stack returns to
 * its detail instead of stacking it twice, opened again above any sheet opened over it since (a
 * player's sheet from its squad): `keys` names each opening, so a reopened detail mounts anew.
 */
export const useClubDetail = create<{
  ids: string[];
  /** One per entry of `ids`: a new key for every opening. */
  keys: number[];
  open: (id: string) => void;
  close: () => void;
  reset: () => void;
}>((set) => ({
  ids: [],
  keys: [],
  open: (id) =>
    set(({ ids, keys }) => {
      const kept = ids.includes(id) ? ids.indexOf(id) : ids.length;
      return { ids: [...ids.slice(0, kept), id], keys: [...keys.slice(0, kept), ++opened] };
    }),
  close: () => set(({ ids, keys }) => ({ ids: ids.slice(0, -1), keys: keys.slice(0, -1) })),
  reset: () => set({ ids: [], keys: [] }),
}));

/** Opens a club's detail over whatever is shown. */
export function openClub(id: string) {
  useClubDetail.getState().open(id);
}
