// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Metrics,
  Player,
  PlayerProfileRead,
  World,
} from '../../../../../../packages/contracts/src/types';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import { worldMarketFixture } from '../../../../../../packages/engine/src/world-market.testkit';
import { useClubDetail } from '../../../entities/club';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import type { ClientState, GameClient } from '../../../runtime/client';
import { openPlayer, usePlayerDetail } from '../../../entities/player';
import { OpenPlayerDetail } from './OpenPlayerDetail';
import type { Read } from '../../../shared/lib';
import { PlayerSheet } from './PlayerSheet';

vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children, label }: { children: ReactNode; label: string }) =>
    createElement('section', { 'aria-label': label }, children),
}));
vi.mock('../../../features/person-career', () => ({
  PersonCareerLink: () => createElement('button', { 'data-section': 'person-career' }),
}));
vi.mock('../../../entities/player', async (original) => ({
  ...(await original<typeof import('../../../entities/player')>()),
  PlayerProfile: ({ player, own }: { player: Player; own: boolean }) =>
    createElement('output', { 'data-own': String(own) }, `${player.name}: ${player.attrs.passing}`),
  PlayerPerformance: () => createElement('div', { 'data-section': 'detail' }),
  PlayerAdvancedStats: () => null,
  Attributes: () => null,
  playerCallLine: () => undefined,
}));

const loaded = (pack: typeof korean | typeof english) =>
  createLoadedLocale(
    validateRegistry(registry, 'locale'),
    pack as LocalePack,
    korean as LocalePack,
  );
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setTextLocale(loaded(korean));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  setTextLocale();
  useClubDetail.getState().reset();
  vi.unstubAllGlobals();
});

const ID = 'sheet-player';
const zero = () => Array(11).fill(0) as Metrics;
/** One prepared player: no world generation or progression. */
function player(extra: Partial<Player> = {}): Player {
  return {
    id: ID,
    name: 'Synthetic Player',
    position: 'CM',
    born: 1930,
    agent: 3,
    attrs: { passing: 50 },
    season: zero(),
    career: [12, 3, 0, 0, 0, 0, 0, 0, 0, 0, 900] as Metrics,
    status: 'active',
    ...extra,
  } as Player;
}
// The fixture's clubs: ours ('own'), another ('foreign') and a representative one.
const line = { year: 1955, club: 'foreign', appearances: 20, goals: 4, assists: 2 };
/** The sections in the one order WEB-59 gives, as each kind's sheet marks them. */
const ORDER = [
  'header',
  'honours',
  'profile',
  'club-career',
  'record',
  'detail',
  'discipline',
  'person-career',
] as const;
function sections() {
  const sheet = container.querySelector('section')!;
  const found: [(typeof ORDER)[number], Element | null][] = [
    ['header', sheet.querySelector('[data-testid="player-header"]')],
    ['honours', sheet.querySelector('[data-testid="ballon-dor-honours"]')],
    ['profile', sheet.querySelector('output')],
    ['club-career', sheet.querySelector('section[aria-label="우리 클럽 통산"]')],
    ['record', sheet.querySelector('table')],
    ['detail', sheet.querySelector('[data-section="detail"]')],
    ['discipline', sheet.querySelector('[data-testid="player-discipline"]')],
    ['person-career', sheet.querySelector('[data-section="person-career"]')],
  ];
  return found
    .filter((entry): entry is [(typeof ORDER)[number], Element] => !!entry[1])
    .sort(([, a], [, b]) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(([key]) => key);
}
async function show({
  record,
  read,
  w: extra = {},
  onClose = () => {},
}: {
  record?: Player;
  read: Read<PlayerProfileRead>;
  w?: Partial<World>;
  onClose?: () => void;
}) {
  const w = {
    ...worldMarketFixture(),
    year: 1960,
    players: record ? [record] : [],
    history: [{ year: 1955, ballonDor: [{ id: ID }] }],
    ...extra,
  } as unknown as World;
  await act(async () =>
    root.render(
      createElement(PlayerSheet, {
        w,
        id: ID,
        record,
        read,
        scope: 'season',
        client: {} as GameClient,
        onClose,
      }),
    ),
  );
}
const ready = (value: PlayerProfileRead): Read<PlayerProfileRead> => ({ status: 'ready', value });
const header = () => container.querySelector('[data-testid="player-header"]')!;
/** The real club link in the header, by the club it names. */
const clubLink = (club: string) =>
  header().querySelector<HTMLButtonElement>(`button[aria-label="${club} 팀 정보"]`);

describe('one player sheet for every player (→WEB-59)', () => {
  it('lays out a current player of ours: our club, his profile, club totals, record and detail', async () => {
    const own = player();
    await show({
      record: own,
      read: ready({ player: own, kind: 'own', club: 'own', lines: [line] }),
    });
    expect(sections()).toEqual(ORDER);
    expect(header().textContent).toBe('CM · 30세 · 에이전트 3등급 · own');
    expect(clubLink('own')).not.toBeNull();
    expect(container.querySelector('output')!.getAttribute('data-own')).toBe('true');
    expect(container.querySelector('section[aria-label="우리 클럽 통산"]')!.textContent).toContain(
      '현역',
    );
    // The season and the club career in detail, and this season's cards.
    expect(container.querySelector('[role="group"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="player-discipline"]')!.textContent).toContain(
      '이번 시즌',
    );
  });

  it('reads a former player live, as any other club reads him, his club totals kept', async () => {
    const left = player({ status: 'sold', attrs: { passing: 50 } as Player['attrs'] });
    const live = player({ attrs: { passing: 71 } as Player['attrs'] });
    await show({
      record: left,
      read: ready({ player: live, kind: 'squad', club: 'foreign', lines: [line] }),
    });
    expect(sections()).toEqual(ORDER);
    expect(clubLink('foreign')).not.toBeNull();
    // His profile now, as the scout reads anyone not ours (→PLAYER-18).
    expect(container.querySelector('output')!.textContent).toBe('Synthetic Player: 71');
    expect(container.querySelector('output')!.getAttribute('data-own')).toBe('false');
    const career = container.querySelector('section[aria-label="우리 클럽 통산"]')!;
    expect(career.textContent).toContain('이적');
    expect(career.textContent).toContain('12');
    // Only the club career with us is tracked in detail; no season choice, no season cards.
    expect(container.querySelector('[role="group"]')).toBeNull();
    expect(container.querySelector('[data-testid="player-discipline"]')!.textContent).not.toContain(
      '이번 시즌',
    );
  });

  it('shows a current player’s sheet at once, his record’s slot reading one line till it arrives', async () => {
    const own = player();
    // What the view holds shows at once — his detail and discipline too — while the worker read,
    // held during automatic play, brings only his season-and-club lines.
    const pending = ORDER.filter((key) => key !== 'record');
    const slot = () => container.querySelector('[data-testid="player-record-pending"]');
    await show({ record: own, read: { status: 'loading' } });
    expect(sections()).toEqual(pending);
    // The slot sits where the record goes: under his club totals, above the detail.
    const career = container.querySelector('section[aria-label="우리 클럽 통산"]')!;
    const detail = container.querySelector('[data-section="detail"]')!;
    expect(career.compareDocumentPosition(slot()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(slot()!.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(slot()!.textContent).toContain('기록을 불러오는 중');
    // A read kept from another player is not his.
    const other = { ...player(), id: 'someone-else' };
    await show({
      record: own,
      read: ready({ player: other, kind: 'squad', club: 'foreign', lines: [line] }),
    });
    expect(sections()).toEqual(pending);
    expect(slot()).not.toBeNull();
    await show({
      record: own,
      read: ready({ player: own, kind: 'own', club: 'own', lines: [line] }),
    });
    expect(sections()).toEqual(ORDER);
    expect(slot()).toBeNull();
    // A failed read leaves out only the lines it would have brought.
    await show({ record: own, read: { status: 'failed', error: 'synthetic' } });
    expect(sections()).toEqual(pending);
    expect(slot()).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('waits for a former player read before showing anything that would shift', async () => {
    await show({ record: player({ status: 'sold' }), read: { status: 'loading' } });
    expect(sections()).toEqual(['person-career']);
    expect(container.querySelector('[role="status"]')!.textContent).toContain('불러오는 중');
    expect(container.querySelector('section')!.getAttribute('aria-label')).toBe('Synthetic Player');
  });

  it('shows another club’s player in the same order, without our sections, a ban when he has one', async () => {
    const other = player({ agent: undefined });
    await show({ read: ready({ player: other, kind: 'squad', club: 'foreign', lines: [line] }) });
    expect(sections()).toEqual(['header', 'honours', 'profile', 'record', 'person-career']);
    expect(header().textContent).toBe('CM · 30세 · foreign');
    await show({
      read: ready({ player: other, kind: 'squad', club: 'foreign', lines: [line] }),
      w: {
        discipline: { bans: [{ player: ID, club: 'foreign', matches: 2, scope: 'league' }] },
      } as Partial<World>,
    });
    expect(sections()).toEqual([
      'header',
      'honours',
      'profile',
      'record',
      'discipline',
      'person-career',
    ]);
    expect(container.querySelector('[data-testid="player-discipline"]')!.textContent).toContain(
      '2',
    );
  });

  it.each(['free', 'retired', 'representative'] as const)(
    'shows a %s player in the same layout',
    async (kind) => {
      const onClose = vi.fn();
      const club = kind === 'representative' ? 'representative' : 'foreign';
      await show({
        onClose,
        read: ready({
          player: player(),
          kind,
          ...(kind === 'free' ? {} : { club }),
          ...(kind === 'retired' ? { retired: { year: 1959, club } } : {}),
          lines: kind === 'representative' ? [] : [line],
        }),
      });
      const expected = ORDER.filter(
        (key) =>
          !['club-career', 'detail', 'discipline'].includes(key) &&
          (kind !== 'representative' || (key !== 'honours' && key !== 'record')),
      );
      expect(sections()).toEqual(expected);
      expect(header().textContent).toContain(
        kind === 'free'
          ? '자유계약'
          : kind === 'retired'
            ? '은퇴 · 1959/60 · foreign'
            : '대표 구단 · representative',
      );
      if (kind !== 'free') {
        // His club, a real link, opens its team sheet on the club host's stack; the player
        // sheet stays open under it (→WEB-58).
        await act(async () => clubLink(club)!.click());
        expect(useClubDetail.getState().ids).toEqual([club]);
        expect(onClose).not.toHaveBeenCalled();
      }
      await act(async () => setTextLocale(loaded(english)));
      expect(header().textContent).toContain(
        kind === 'free'
          ? english.messages['copy.PlayerCompare.f201ec1d4f']
          : kind === 'retired'
            ? 'Retired'
            : 'Representative club',
      );
      expect(container.textContent).not.toContain('1930');
    },
  );
});

describe('following a player from the sheet', () => {
  beforeEach(() => {
    gameStore.publish({ ...initialClientState, busy: false, processing: false });
  });
  afterEach(async () => {
    await act(async () => {
      usePlayerDetail.getState().close();
      useTaskMemory.setState({ world: undefined, values: {} });
      gameStore.publish(initialClientState);
    });
  });
  const action = (text: string) =>
    [...container.querySelectorAll('button')].find((button) => button.textContent === text);
  const add = () => action('관심 선수에 추가');
  it('keeps a single identity through navigation and locale changes, without copying the club', async () => {
    const p = player();
    const read = ready({ player: p, kind: 'squad', club: 'foreign', lines: [] });
    await show({ read });
    expect(container.textContent).toContain('이번 플레이');
    const button = add()!;
    expect(
      document.getElementById(button.getAttribute('aria-describedby')!)?.textContent,
    ).toContain('이적시장');
    await act(async () => {
      button.click();
      button.click();
    });
    expect(useTaskMemory.getState().values['owner-watchlist']).toEqual([
      { id: p.id, name: p.name },
    ]);
    await act(async () => root.render(null));
    await show({ read: ready({ player: p, kind: 'free', lines: [] }) });
    expect(action('관심 해제')).toBeDefined();
    await act(async () => setTextLocale(loaded(english)));
    expect(action('Unfollow')).toBeDefined();
    await act(async () => action('Unfollow')!.click());
    expect(action('Add to watchlist')).toBeDefined();
    await act(async () => action('Add to watchlist')!.click());
    await show({ read, w: { id: 'another-world' } });
    expect(action('Add to watchlist')).toBeDefined();
  });

  it('uses the name lookup once in the shared sheet and reads again next season', async () => {
    const w = worldMarketFixture();
    const profile: PlayerProfileRead = {
      player: player(),
      kind: 'squad',
      club: 'foreign',
      lines: [],
    };
    const playerProfile = vi.fn(async (): Promise<PlayerProfileRead> => ({
      player: player(),
      kind: 'free',
      lines: [],
    }));
    const client = { playerProfile } as unknown as GameClient;
    const publish = (world: World) => {
      gameStore.publish({
        ...initialClientState,
        busy: false,
        processing: false,
        view: { world, tallies: { players: {}, leagueReds: {} } } as unknown as ClientState['view'],
      });
    };
    publish(w);
    openPlayer({
      id: ID,
      club: 'foreign',
      resolved: { world: w.id, revision: w.revision, profile },
    });
    await act(async () => root.render(createElement(OpenPlayerDetail, { id: ID, client })));
    expect(clubLink('foreign')).not.toBeNull();
    expect(playerProfile).not.toHaveBeenCalled();
    await act(async () => publish({ ...w, year: w.year + 1, revision: w.revision + 1 }));
    expect(playerProfile).toHaveBeenCalledExactlyOnceWith(ID, 'foreign');
    expect(header().textContent).toContain('자유계약');
    await act(async () => usePlayerDetail.getState().close());
    expect(usePlayerDetail.getState().resolved).toBeUndefined();
  });

  it('excludes our players, transient, inactive, missing and unresolved identities', async () => {
    for (const read of [
      ready({ player: player(), kind: 'own', club: 'own', lines: [] }),
      ready({ player: player(), kind: 'representative', club: 'representative', lines: [] }),
      ready({ player: player(), kind: 'retired', lines: [] }),
      ready({ player: player(), kind: 'squad', club: 'missing', lines: [] }),
      ready({ player: player({ status: 'sold' }), kind: 'free', lines: [] }),
      ready({ player: player({ id: 'other' }), kind: 'free', lines: [] }),
      { status: 'loading' } as const,
      { status: 'failed', error: 'unavailable' } as const,
    ]) {
      await show({ read });
      expect(add()).toBeUndefined();
    }
    await show({ record: player(), read: ready({ player: player(), kind: 'free', lines: [] }) });
    expect(add()).toBeUndefined();
  });
});
