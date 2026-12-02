import { expect, it } from 'vitest';
import { openPlayer, usePlayerDetail } from './detail';

it('counts every opening, so a sheet opened again mounts on top (→WEB-59)', () => {
  openPlayer({ id: 'p', club: 'a' });
  const first = usePlayerDetail.getState().opened;
  openPlayer({ id: 'p', club: 'a' });
  expect(usePlayerDetail.getState()).toMatchObject({ id: 'p', club: 'a', opened: first + 1 });
  usePlayerDetail.getState().close();
  expect(usePlayerDetail.getState().id).toBeUndefined();
});
