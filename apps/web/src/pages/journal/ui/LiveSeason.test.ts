// @vitest-environment happy-dom
import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import type {
  InboxItem,
  MatchPlayback,
  MatchRecord,
} from '../../../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { nextOwnFixture } from '../../../../../../packages/engine/src/calendar';
import { StrategyPanel } from '../../../features/match-prep';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { displayMessage, setTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import { useMatchView } from '../../../runtime/matchView';
import type { ProgressionController } from '../../../runtime/progression';
import type { ProjectedWorld, View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useNavigation } from '../../../shared/routing/state';
import { EventCard } from '../../../widgets/event-center';
import { LiveSeason } from './LiveSeason';

/** The theatre's picture, reduced to when it ends. */
const picture = vi.hoisted(() => ({ finished: false }));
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
    const id = playback?.record.id,
      { finished } = picture;
    useEffect(() => {
      onPresentationChange({ matchId: id, finished, details: false });
      if (finished && id) onFinish(id);
    }, [id, finished, onFinish, onPresentationChange]);
    return null;
  },
}));
vi.mock('../../../shared/ui/ResultBadge', () => ({ ResultBadge: () => null }));
vi.mock('../../../features/match-prep/ui/FixtureKitSelector', () => ({
  FixtureKitSelector: () => null,
}));

const W = careerWorld({ seed: 'stories' });
const NEXT = nextOwnFixture(W)!;
const RIVAL = W.clubs.find((c) => c.id === (NEXT.home === W.playerClub ? NEXT.away : NEXT.home))!;
const meeting = (n: number) =>
  ({ ...NEXT, id: `meeting-${n}`, year: 1949, score: { home: 1, away: 1 } }) as MatchRecord;
/** A former player of ours starts for them, and we have not beaten them in three meetings. */
const BOY = { ...W.players[0]!, id: 'old-boy', name: 'Old Boy', status: 'sold' as const };
const world = {
  ...W,
  players: [...W.players, BOY],
  ownMatches: [1, 2, 3].map(meeting),
  nextOpponentLineup: {
    fixture: NEXT.id,
    club: RIVAL.id,
    players: [{ id: BOY.id, name: BOY.name }],
    manager: { name: 'Boss' },
  },
} as unknown as ProjectedWorld;
const view = { world, tallies: { players: {}, leagueReds: {} } } as unknown as View;
const record = {
  ...NEXT,
  score: { home: 1, away: 1 },
  metrics: [Array(12).fill(0), Array(12).fill(0)],
  players: [{ id: BOY.id, metrics: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90, 0] }],
} as unknown as MatchRecord;

const command = vi.fn(async () => ({ ok: true, playback: { record } }));
const client = { command, whenIdle: async () => {} } as unknown as GameClient;
const controller = {
  clearMatchEve: vi.fn(),
  beginWatch: vi.fn(),
  endWatch: vi.fn(),
  setWatching: vi.fn(),
  pause: vi.fn(),
} as unknown as ProgressionController;

let root: Root, container: HTMLDivElement;
/** Leaves out the copies that fade away after a dialog or card has closed. */
const stories = () =>
  [...document.querySelectorAll('[data-story]')].filter(
    (item) => !item.closest('[aria-hidden="true"]'),
  );
const kinds = () => stories().map((item) => item.getAttribute('data-story'));
const endings = () => document.querySelector('[data-testid="story-endings"]');
const render = (node: Parameters<Root['render']>[0]) => act(async () => root.render(node));
const eve = () =>
  createElement(EventCard, {
    client,
    controller,
    item: { id: 'eve', kind: 'match', ref: NEXT.id } as InboxItem,
  });
const live = () => createElement(LiveSeason, { client, controller, page: 'match' });
const watched = (of = record) =>
  act(async () => gameStore.setState({ playback: { record: of, frames: [] } as never }));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  picture.finished = false;
  gameStore.setState({ ...initialClientState, busy: false, processing: false, view }, true);
  useMatchView.setState({ matchId: undefined, finished: false, told: undefined });
  useNavigation.setState({ page: 'match' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.setState(initialClientState, true);
  setTextLocale();
  vi.unstubAllGlobals();
});

describe('storylines around a watched match (→TALE)', () => {
  it('shows on the match-eve report and the dossier, names untouched in another language', async () => {
    setTextLocale(
      createLoadedLocale(
        validateRegistry(registry, 'locale'),
        english as LocalePack,
        korean as LocalePack,
      ),
    );
    await render(eve());
    expect(kinds()).toEqual(['oldBoy', 'run']);
    expect(stories()[0]?.textContent).toBe(
      displayMessage('match.story.oldBoy', {
        player: 'Old Boy',
        club: RIVAL.name,
        matches: '0',
        goals: '0',
      }),
    );
    expect(stories()[0]?.textContent).toContain('is expected to start for');
    await render(createElement(StrategyPanel, { w: world, client }));
    expect(kinds()).toEqual(['oldBoy', 'run']);
  });

  it('keeps the next stories off while a settled match still plays', async () => {
    await watched({ ...record, id: 'playing' });
    await render(createElement(StrategyPanel, { w: world, client }));
    expect(kinds()).toEqual([]);
    await act(async () => useMatchView.setState({ matchId: 'playing', finished: true }));
    expect(kinds()).toEqual(['oldBoy', 'run']);
  });

  it('tells how they ended only once the watched match is over', async () => {
    const day = vi.spyOn(
      await import('../../../../../../packages/engine/src/calendar'),
      'daysUntilNextMatch',
    );
    day.mockReturnValue(1);
    await render(eve());
    await act(async () => container.querySelector<HTMLElement>('[data-ui="primary"]')!.click());
    day.mockRestore();
    expect(command).toHaveBeenCalledOnce();
    expect(useMatchView.getState().told?.stories.map((story) => story.kind)).toEqual([
      'oldBoy',
      'run',
    ]);
    await watched();
    await render(live());
    expect(endings()).toBeNull();
    expect(kinds()).toEqual([]);
    picture.finished = true;
    await render(live());
    await watched({ ...record });
    expect(endings()?.textContent).toContain(
      displayMessage('match.ending.oldBoy.scored', { player: 'Old Boy' }),
    );
    expect(endings()?.textContent).toContain(
      displayMessage('match.ending.winless.on', { club: RIVAL.name, count: '4' }),
    );
    expect(endings()?.querySelector('a, button')).toBeNull();
  });

  it('tells no endings for another match, another career or a reloaded session', async () => {
    picture.finished = true;
    const told = {
      world: W.id,
      fixture: NEXT.id,
      stories: [{ kind: 'debut', player: 'p', name: 'P' }],
    };
    await watched();
    await render(live());
    expect(endings()).toBeNull();
    const tell = (over: object) =>
      act(async () => useMatchView.setState({ told: { ...told, ...over } as never }));
    await tell({ fixture: 'played-through' });
    expect(endings()).toBeNull();
    await tell({ world: 'another' });
    expect(endings()).toBeNull();
    await tell({});
    expect(endings()).not.toBeNull();
  });
});
