import { afterEach, expect, it } from 'vitest';
import { openClub, useClubDetail } from './detail';

afterEach(() => useClubDetail.getState().reset());

it('stacks clubs and raises one already open only when a layer covers it (→WEB-58)', () => {
  openClub('a');
  openClub('b');
  const { ids, keys } = useClubDetail.getState();
  expect(ids).toEqual(['a', 'b']);
  expect(new Set(keys).size).toBe(2);
  // Named inside its own sheet, the top club stays mounted as it is.
  openClub('b', false);
  expect(useClubDetail.getState()).toMatchObject({ ids: ['a', 'b'], keys });
  // Named in a layer over it (a player of its squad), it returns to the top as a new layer, so
  // its detail mounts again above that layer; the clubs above it close.
  openClub('a');
  const again = useClubDetail.getState();
  expect(again.ids).toEqual(['a']);
  expect(again.keys).toHaveLength(1);
  expect(keys).not.toContain(again.keys[0]);
  useClubDetail.getState().close();
  expect(useClubDetail.getState()).toMatchObject({ ids: [], keys: [] });
});
