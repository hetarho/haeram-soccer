// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MatchPlayback, World } from '../../../../../../packages/contracts/src/types';
import type { SourceMessageId } from '../../../../../../packages/contracts/src/messages';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import { gameStore, initialClientState } from '../../../runtime/store';
import { displayMessage } from '../../../presentation/text';
import { useNavigation } from '../../../shared/routing/state';
import { LiveSeason } from './LiveSeason';

// The theatre and the league panels are not the subject: the theatre only says when it ended.
const theatre = vi.hoisted(() => ({ end: () => {} }));
vi.mock('../../../features/match-viewer/ui/Pitch', () => ({
  Pitch: ({
    playback,
    onFinish,
    onPresentationChange,
  }: {
    playback?: MatchPlayback;
    onFinish: (id: string) => void;
    onPresentationChange: (state: object) => void;
  }) => {
    theatre.end = () => {
      const matchId = playback!.record.id;
      onPresentationChange({ matchId, finished: true, details: false });
      onFinish(matchId);
    };
    return null;
  },
}));
vi.mock('../../../widgets/league-insights', () => ({
  LeagueOverview: () => null,
  Standings: () => null,
}));

const world = {
  id: 'w',
  year: 2024,
  round: 1,
  calendar: { day: 7 },
  playerClub: 'us',
  clubs: [{ id: 'us', country: 'ENG', tier: 0, group: 0 }],
  players: [],
  history: [],
  tables: {},
  fixtures: [],
} as unknown as World;
const watched = (id: string, extra: Partial<MatchPlayback['record']> = {}) =>
  ({
    record: { id, home: 'them', away: 'us', score: { home: 2, away: 0 }, ...extra },
    frames: [],
    squads: [[], []],
    otherWorlds: [
      { home: 0, away: 1, count: 40 },
      { home: 1, away: 1, count: 25 },
      { home: 0, away: 2, count: 15 },
      { home: 2, away: 0, count: 12 },
      { home: 3, away: 0, count: 8 },
    ],
  }) as unknown as MatchPlayback;

let root: Root, container: HTMLDivElement;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  gameStore.setState({ ...initialClientState, view: { world } as never }, true);
  useNavigation.setState({ page: 'match' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      createElement(LiveSeason, {
        page: 'match',
        client: {} as GameClient,
        controller: { setWatching() {} } as unknown as ProgressionController,
      }),
    ),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.setState(initialClientState, true);
  vi.unstubAllGlobals();
});
const play = (playback?: MatchPlayback) => act(async () => gameStore.setState({ playback }));
const end = () => act(async () => theatre.end());
const panel = () => container.querySelector('[data-testid="other-worlds"]');
const text = (id: SourceMessageId, values?: Record<string, unknown>) => displayMessage(id, values);

it('says nothing of the other worlds until the match has ended (→MULTI-4)', async () => {
  await play(watched('m1'));
  expect(panel()).toBeNull();
  const markup = container.innerHTML;
  await play({ ...watched('m1'), otherWorlds: undefined });
  expect(container.innerHTML).toBe(markup);
  expect(markup).not.toContain(text('otherWorlds.title'));
  await play(watched('m1'));
  await end();
  // Away from home, our goals come first: 55 wins against 20 defeats made this 0–2 unlucky.
  expect(panel()!.textContent).toContain(text('otherWorlds.unluckyLoss'));
  expect([...panel()!.querySelectorAll('dd')].map((x) => x.textContent)).toEqual([
    '55',
    '25',
    '20',
  ]);
  expect(panel()!.textContent).toContain(text('otherWorlds.real', { score: '0–2', count: '12' }));
  expect(panel()!.querySelector('summary')!.textContent).toBe(
    text('otherWorlds.common', { score: '1–0', count: '40' }),
  );
  const ours = panel()!.querySelectorAll('li[data-real]');
  expect(ours).toHaveLength(1);
  expect(ours[0]!.textContent).toBe(`0–2${text('otherWorlds.ours')}12`);
  expect(panel()!.querySelector('details')!.open).toBe(false);
  expect(panel()!.querySelector('button, a')).toBeNull();
  expect(panel()!.textContent).not.toContain(text('otherWorlds.regulation'));
  // The next match starts silent again.
  await play(watched('m2'));
  expect(panel()).toBeNull();
});

it('shows nothing for a match without counts and leaves with the playback (→MULTI-2/3)', async () => {
  await play({ ...watched('m1'), otherWorlds: undefined });
  await end();
  expect(container.querySelector('h3')).not.toBeNull();
  expect(panel()).toBeNull();
  await play(watched('m2'));
  await end();
  expect(panel()).not.toBeNull();
  await play();
  expect(panel()).toBeNull();
});

it('says a match past 90 minutes is compared after 90 before it gives the verdict', async () => {
  // Lost 1–2 after extra time from 1–1: the verdict speaks of the draw, so the note leads.
  await play(watched('m1', { score: { home: 2, away: 1 }, regulation: { home: 1, away: 1 } }));
  await end();
  const lines = [...panel()!.querySelectorAll(':scope > p')].map((p) => p.textContent);
  expect(lines).toEqual([
    text('otherWorlds.regulation'),
    text('otherWorlds.unluckyDraw'),
    text('otherWorlds.real', { score: '1–1', count: '25' }),
  ]);
});

it('says when no other world saw the real score', async () => {
  await play(watched('m1', { score: { home: 0, away: 7 } }));
  await end();
  expect(panel()!.textContent).toContain(text('otherWorlds.rareScore'));
  expect(panel()!.textContent).toContain(text('otherWorlds.never', { score: '7–0' }));
  expect(panel()!.querySelector('li[data-real] b')!.textContent).toBe('0');
});
