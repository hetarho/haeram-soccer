// @vitest-environment happy-dom
import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PlayerProfileRead } from '../../../../../packages/contracts/src/types';
import type { ClubProfile } from '../../../../../packages/contracts/src/owner';
import { worldMarketFixture } from '../../../../../packages/engine/src/world-market.testkit';
import korean from '../../../public/presentation/locales/ko-KR.json';
import type { ClientState, GameClient } from '../../runtime/client';
import { gameStore, initialClientState } from '../../runtime/store';
import { useClubDetail } from '../../entities/club';
import { openPlayer, usePlayerDetail } from '../../entities/player';
import { ClubDetailHost } from '../../widgets/club-detail';
import { PlayerDetailHost } from '../../widgets/player-detail';

vi.mock('../../shared/ui/motion', () => ({
  play: () => undefined,
  exit: () => Promise.resolve(),
  detachedCopy: (element: Element) => element.cloneNode(true),
  reducedMotion: () => true,
}));
vi.mock('../../presentation/react', async (original) => ({
  ...(await original<typeof import('../../presentation/react')>()),
  useLocale: () => ({
    t: (id: string) => korean.messages[id as keyof typeof korean.messages] ?? id,
  }),
}));

// Prepared synthetic world and worker answers only; no world generation, progression or worker.
let w: ReturnType<typeof worldMarketFixture>;
let root: Root, container: HTMLDivElement;
const client = {
  playerProfile: vi.fn(async (id: string): Promise<PlayerProfileRead> => ({
    player: w.players.find((p) => p.id === id)!,
    kind: 'own',
    club: w.playerClub,
    lines: [],
  })),
  clubProfile: vi.fn(async (): Promise<ClubProfile> => ({
    squad: w.players.slice(0, 3).map((p) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      age: w.year - p.born,
      ovr: 50,
    })),
    staff: [],
    stadium: { seats: 1000 },
    history: { league: 0, cup: 0, europe: 0, seasons: [] },
  })),
} as unknown as GameClient;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  w = worldMarketFixture();
  gameStore.publish({
    ...initialClientState,
    busy: false,
    processing: false,
    view: { world: w, tallies: { players: {}, leagueReds: {} } } as unknown as ClientState['view'],
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  // Warm the real lazy boundaries without replacing them.
  await import('../../widgets/player-detail/ui/OpenPlayerDetail');
  await import('../../widgets/club-detail/ui/CareerClubDetail');
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  usePlayerDetail.getState().close();
  useClubDetail.getState().reset();
  gameStore.publish(initialClientState);
  vi.unstubAllGlobals();
});

/** The open dialog titled `label` (a player's or a club's name). */
const dialog = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
    (node) => node.querySelector('h2')?.textContent === label,
  )!;
const layer = (label: string) => dialog(label).parentElement!;
const depth = (label: string) => Number(layer(label).style.getPropertyValue('--dialog-depth') || 0);
const press = async (button: Element | null | undefined) => {
  await act(async () => (button as HTMLElement).click());
  // The detail's lazy chunk and its worker reads settle.
  await act(async () => {});
};

it('stacks the club and player hosts: each sheet opens above the one it was opened from (→WEB-58, WEB-59)', async () => {
  const [first, second] = w.players;
  await act(async () =>
    root.render(
      createElement(
        Fragment,
        {},
        createElement(ClubDetailHost, { client }),
        createElement(PlayerDetailHost, { client }),
      ),
    ),
  );
  await act(async () => openPlayer({ id: first!.id }));
  await act(async () => {});
  // 사람 › 선수: his sheet, then our club from its header.
  await press(dialog(first!.name).querySelector('button[aria-label="own 팀 정보"]'));
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(depth('own')).toBeGreaterThan(depth(first!.name));
  expect(layer(first!.name).inert).toBe(true);
  expect(layer('own').inert).toBe(false);

  // A squad player from the team sheet: the player host's one sheet opens again, above it.
  await press(
    [...dialog('own').querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) =>
      tab.textContent?.includes('선수단'),
    ),
  );
  await press(dialog('own').querySelector(`button[aria-label="${second!.name} 선수 기록"]`));
  expect(usePlayerDetail.getState().id).toBe(second!.id);
  expect(depth(second!.name)).toBeGreaterThan(depth('own'));
  expect(layer('own').inert).toBe(true);

  // Our club named in that sheet again: its team sheet, under the player sheet, comes back on top.
  await press(dialog(second!.name).querySelector('button[aria-label="own 팀 정보"]'));
  expect(useClubDetail.getState().ids).toEqual(['own']);
  expect(depth('own')).toBeGreaterThan(depth(second!.name));
  expect(layer(second!.name).inert).toBe(true);

  // Escape closes only the top sheet; the player sheet under it is the top layer again.
  await act(async () =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  );
  expect(useClubDetail.getState().ids).toEqual([]);
  expect(usePlayerDetail.getState().id).toBe(second!.id);
  expect(layer(second!.name).inert).toBe(false);
});
