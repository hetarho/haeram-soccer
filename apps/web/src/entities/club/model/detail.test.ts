import { afterEach, expect, it } from 'vitest';
import { openClub, useClubDetail } from './detail';

afterEach(() => useClubDetail.getState().reset());

it('stacks clubs and opens one already in the stack again on top (→WEB-58)', () => {
  openClub('a');
  openClub('b');
  const { ids, keys } = useClubDetail.getState();
  expect(ids).toEqual(['a', 'b']);
  expect(new Set(keys).size).toBe(2);
  // A club named in a sheet opened over it (a player of its squad) returns to the top as a new
  // layer, so its detail mounts again above that sheet.
  openClub('a');
  const again = useClubDetail.getState();
  expect(again.ids).toEqual(['a']);
  expect(again.keys).toHaveLength(1);
  expect(keys).not.toContain(again.keys[0]);
  useClubDetail.getState().close();
  expect(useClubDetail.getState()).toMatchObject({ ids: [], keys: [] });
});
