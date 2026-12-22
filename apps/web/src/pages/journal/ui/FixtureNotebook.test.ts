// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { facts, result } from '../../../../../../tests/fixtures/read-facts';
import type { GameClient } from '../../../runtime/client';
import type { ProjectedWorld, View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useMatchView } from '../../../runtime/matchView';
import { FixtureResultRow } from '../../../widgets/league-insights';
import { selectLeagueWorld } from '../../../shared/lib/liveState';
import { FixtureNotebook } from './FixtureNotebook';

vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../../features/match-viewer', () => ({
  MatchMaterial: ({ record }: { record: MatchRecord }) => createElement('output', null, record.id),
}));

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  gameStore.publish(initialClientState);
  useMatchView.setState(useMatchView.getInitialState(), true);
  vi.unstubAllGlobals();
});

it.each([true, false])(
  'opens the first watched match on demand with a recent map=%s',
  async (recent) => {
    const w = facts();
    const matches = Array.from({ length: 31 }, (_, i) => result(w, i + 1));
    const material = { shots: [], report: Array<number>(60).fill(0) };
    matches[0]!.material = material;
    if (recent) matches[30]!.material = material;
    const world = {
      id: 'notebook',
      year: w.year,
      playerClub: w.playerClub,
      clubs: w.clubs,
      europe: [],
      fixtures: matches.map(({ id, year, round, home, away, kind, score }) => ({
        id,
        year,
        round,
        home,
        away,
        kind,
        score,
      })),
      ownMatches: matches.slice(-30),
    } as unknown as ProjectedWorld;
    const archive = vi.fn(async () => ({ matches: [...matches].reverse() }));
    const client = { archive } as unknown as GameClient;
    const materialButton = (card: Element) =>
      [...card.querySelectorAll('button')].find((button) => button.textContent === '경기 자료');
    const render = async (projection: ProjectedWorld) => {
      const state = { ...initialClientState, view: { world: projection } as View };
      await act(async () =>
        root.render(createElement(FixtureNotebook, { w: selectLeagueWorld(state)!, client })),
      );
      const cards = [...container.querySelectorAll('[data-testid="fixture-card"]')];
      expect(cards).toHaveLength(31);
      return cards.flatMap((card, i) => (materialButton(card) ? [i + 1] : []));
    };

    // Older prepared views only know the material retained in the latest 30 records.
    expect(await render(world)).toEqual(recent ? [31] : []);
    const materialMatchIds = matches.filter((m) => m.material).map((m) => m.id);
    expect(await render({ ...world, materialMatchIds })).toEqual(recent ? [1, 31] : [1]);
    expect(archive).not.toHaveBeenCalled();
    const first = container.querySelector('[data-testid="fixture-card"]')!;
    await act(async () => materialButton(first)!.click());
    expect(archive).toHaveBeenCalledExactlyOnceWith(w.year);
    expect(container.querySelector('output')?.textContent).toBe(matches[0]!.id);
    expect(await render({ ...world, materialMatchIds: [] })).toEqual([]);
  },
);

it('withholds the watched result and its report and map until the exact watch finishes', async () => {
  const w = facts();
  const earlier = result(w, 1, 2);
  const watched = result(w, 2, 4);
  const upcoming = { ...result(w, 3), score: undefined };
  const world = {
    id: 'watching',
    year: w.year,
    playerClub: w.playerClub,
    clubs: w.clubs,
    europe: [],
    fixtures: [earlier, watched, upcoming],
    ownMatches: [earlier, watched],
    materialMatchIds: [watched.id],
  } as unknown as ProjectedWorld;
  const archive = vi.fn(async () => ({ matches: [earlier, watched] }));
  const client = { archive } as unknown as GameClient;
  gameStore.publish({
    ...initialClientState,
    view: { world } as View,
    playback: { record: watched, frames: [], squads: [[], []] },
  });
  // The new score exists before the theatre replaces the last match's presentation.
  useMatchView.setState({ matchId: earlier.id, finished: true });
  await act(async () => root.render(createElement(FixtureNotebook, { w: world, client })));
  const [previous, current, next] = container.querySelectorAll('[data-testid="fixture-card"]');
  const expectHidden = () => {
    expect(current!.textContent).not.toContain('4 – 0');
    expect(current!.querySelector('[aria-label="4 대 0"]')).toBeNull();
    expect(current!.querySelector('[aria-label="관전 중인 경기"]')).not.toBeNull();
    expect([...current!.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
      'Town',
      'City',
    ]);
    expect(previous!.textContent).toContain('2 – 0');
    expect(previous!.textContent).toContain('이 경기 분석 보기');
    expect(next!.querySelector('[aria-label="경기 예정"]')).not.toBeNull();
    expect(next!.hasAttribute('data-next')).toBe(true);
  };
  expectHidden();
  await act(async () => useMatchView.setState({ matchId: watched.id, finished: false }));
  expectHidden();
  await act(async () => useMatchView.setState({ finished: true }));
  expect(current!.textContent).toContain('4 – 0');
  expect(current!.querySelector('[aria-label="4 대 0"]')).not.toBeNull();
  expect(current!.textContent).toContain('이 경기 분석 보기');
  const map = [...current!.querySelectorAll('button')].find((b) => b.textContent === '경기 자료');
  expect(archive).not.toHaveBeenCalled();
  await act(async () => map!.click());
  expect(archive).toHaveBeenCalledExactlyOnceWith(world.year);
  expect(container.querySelector('output')?.textContent).toBe(watched.id);
});

it('keeps a matching fixture ID visible outside this watch’s world and season', async () => {
  const w = { ...facts(), id: 'watching' };
  const record = result(w, 2, 3);
  gameStore.publish({
    ...initialClientState,
    view: { world: { id: w.id, year: w.year } } as View,
    playback: { record, frames: [], squads: [[], []] },
  });
  useMatchView.setState({ matchId: record.id, finished: false });
  const render = async (world: typeof w, fixture: MatchRecord) => {
    await act(async () => root.render(createElement(FixtureResultRow, { w: world, fixture })));
    return container.textContent;
  };
  expect(await render(w, record)).not.toContain('3 – 0');
  expect(await render({ ...w, id: 'another' }, record)).toContain('3 – 0');
  expect(await render({ ...w, year: w.year + 1 }, record)).toContain('3 – 0');
  expect(await render(w, { ...record, year: record.year - 1 })).toContain('3 – 0');
});
