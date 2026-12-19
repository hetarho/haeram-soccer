// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { facts, result } from '../../../../../../tests/fixtures/read-facts';
import type { GameClient } from '../../../runtime/client';
import type { ProjectedWorld, View } from '../../../runtime/protocol';
import { initialClientState } from '../../../runtime/store';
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
