import { create } from 'zustand';

let opened = 0;

/**
 * The clubs whose details are open, oldest first: a club named inside a detail opens on top of it
 * and closing returns to the one below (→WEB-58). Opening a club already in the stack returns to
 * its detail instead of stacking it twice. When another layer covers that detail (a player's sheet
 * opened from its squad, a career opened inside it), `raise` gives it a new key in `keys`, so it
 * mounts again above them; named inside its own detail, already on top, it stays as it is.
 */
export const useClubDetail = create<{
  ids: string[];
  /** One per entry of `ids`: the opening each detail is mounted for. */
  keys: number[];
  open: (id: string, raise?: boolean) => void;
  close: () => void;
  reset: () => void;
}>((set) => ({
  ids: [],
  keys: [],
  open: (id, raise = true) =>
    set(({ ids, keys }) => {
      const at = ids.indexOf(id);
      if (at < 0) return { ids: [...ids, id], keys: [...keys, ++opened] };
      return {
        ids: ids.slice(0, at + 1),
        keys: [...keys.slice(0, at), raise ? ++opened : keys[at]!],
      };
    }),
  close: () => set(({ ids, keys }) => ({ ids: ids.slice(0, -1), keys: keys.slice(0, -1) })),
  reset: () => set({ ids: [], keys: [] }),
}));

/**
 * Opens a club's detail over whatever is shown; `raise` (the default) brings a detail already open
 * under another layer back on top.
 */
export function openClub(id: string, raise = true) {
  useClubDetail.getState().open(id, raise);
}
