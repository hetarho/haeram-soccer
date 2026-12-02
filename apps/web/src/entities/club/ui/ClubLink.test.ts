// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { worldMarketFixture } from '../../../../../../packages/engine/src/world-market.testkit';
import { lockLayer } from '../../../shared/ui/Dialog';
import { useClubDetail } from '../model/detail';
import { ClubLink } from './ClubLink';

const w = worldMarketFixture();
let releases: (() => void)[], roots: Root[];
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  releases = [];
  roots = [];
});
afterEach(async () => {
  for (const root of roots) await act(async () => root.unmount());
  for (const release of releases.reverse()) release();
  document.body.replaceChildren();
  useClubDetail.getState().reset();
  vi.unstubAllGlobals();
});

/**
 * One open layer, stacked over the earlier ones as a dialog's backdrop is: a team sheet's body
 * names its club (`data-club-sheet`), a player sheet's backdrop its kind.
 */
function layer(kind?: 'team-sheet' | 'player-sheet', club?: string) {
  const backdrop = document.createElement('div');
  if (kind) backdrop.dataset.layer = kind;
  const body = document.createElement('div');
  if (club) body.dataset.clubSheet = club;
  backdrop.append(body);
  document.body.append(backdrop);
  releases.push(lockLayer(backdrop, releases.length));
  return body;
}
/** Presses a link to `id` rendered inside `place`. */
async function press(place: HTMLElement, id: string) {
  const root = createRoot(place);
  roots.push(root);
  await act(async () => root.render(createElement(ClubLink, { w, id })));
  await act(async () => place.querySelector('button')!.click());
}
const keyOf = (id: string) => {
  const { ids, keys } = useClubDetail.getState();
  return keys[ids.indexOf(id)];
};

it('cuts back to a club named as another team sheet’s opponent without opening it again (→WEB-58)', async () => {
  layer('team-sheet', 'own');
  useClubDetail.getState().open('own');
  const first = keyOf('own');
  const other = layer('team-sheet', 'foreign');
  useClubDetail.getState().open('foreign');
  await press(other, 'own');
  // Its sheet stays mounted as it is: same key, nothing read again, no tab reset.
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(keyOf('own')).toBe(first);
});

it('opens it again on top when a player sheet over it stays open after the cut', async () => {
  layer('team-sheet', 'own');
  useClubDetail.getState().open('own');
  const first = keyOf('own');
  layer('player-sheet');
  const other = layer('team-sheet', 'foreign');
  useClubDetail.getState().open('foreign');
  await press(other, 'own');
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(keyOf('own')).not.toBe(first);
});

it('opens it again on top from a link outside every team sheet, and never from its own', async () => {
  const own = layer('team-sheet', 'own');
  useClubDetail.getState().open('own');
  const first = keyOf('own');
  await press(own, 'own');
  expect(keyOf('own')).toBe(first);
  const player = layer('player-sheet');
  await press(player, 'own');
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(keyOf('own')).not.toBe(first);
});

it('opens it again on top when a layer it opened would outlive the cut (its coach’s career)', async () => {
  layer('team-sheet', 'own');
  useClubDetail.getState().open('own');
  const first = keyOf('own');
  // 인물 경력 opened inside its sheet, then another club's sheet from a club in that career.
  layer();
  const other = layer('team-sheet', 'foreign');
  useClubDetail.getState().open('foreign');
  await press(other, 'own');
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(keyOf('own')).not.toBe(first);
});

it('reads no exit-animation copy of a sheet as the sheet', async () => {
  // A closed sheet's fading copy, earlier in the page than the live one.
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  const copy = document.createElement('div');
  copy.dataset.clubSheet = 'own';
  ghost.append(copy);
  document.body.append(ghost);
  layer('team-sheet', 'own');
  useClubDetail.getState().open('own');
  const first = keyOf('own');
  const other = layer('team-sheet', 'foreign');
  useClubDetail.getState().open('foreign');
  await press(other, 'own');
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(keyOf('own')).toBe(first);
});
