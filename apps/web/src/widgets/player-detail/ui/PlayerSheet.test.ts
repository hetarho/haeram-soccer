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
import type { GameClient } from '../../../runtime/client';
import type { Read } from '../../../shared/lib';
import { PlayerSheet } from './PlayerSheet';

vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children, label }: { children: ReactNode; label: string }) =>
    createElement('section', { 'aria-label': label }, children),
}));
vi.mock('../../../entities/club', () => ({
  ClubLink: ({ id }: { id: string }) => createElement('button', { 'data-club': id }, id),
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
const line = { year: 1955, club: 'rival', appearances: 20, goals: 4, assists: 2 };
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
    year: 1960,
    playerClub: 'ours',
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

describe('one player sheet for every player (→WEB-59)', () => {
  it('lays out a current player of ours: our club, his profile, club totals, record and detail', async () => {
    const own = player();
    await show({
      record: own,
      read: ready({ player: own, kind: 'own', club: 'ours', lines: [line] }),
    });
    expect(sections()).toEqual(ORDER);
    expect(header().textContent).toBe('CM · 30세 · 에이전트 3등급 · ours');
    expect(header().querySelector('[data-club="ours"]')).not.toBeNull();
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
      read: ready({ player: live, kind: 'squad', club: 'rival', lines: [line] }),
    });
    expect(sections()).toEqual(ORDER);
    expect(header().querySelector('[data-club="rival"]')).not.toBeNull();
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

  it('waits for a former player read before showing anything that would shift', async () => {
    await show({ record: player({ status: 'sold' }), read: { status: 'loading' } });
    expect(sections()).toEqual(['person-career']);
    expect(container.querySelector('[role="status"]')!.textContent).toContain('불러오는 중');
    expect(container.querySelector('section')!.getAttribute('aria-label')).toBe('Synthetic Player');
  });

  it('shows another club’s player in the same order, without our sections, a ban when he has one', async () => {
    const other = player({ agent: undefined });
    await show({ read: ready({ player: other, kind: 'squad', club: 'rival', lines: [line] }) });
    expect(sections()).toEqual(['header', 'honours', 'profile', 'record', 'person-career']);
    expect(header().textContent).toBe('CM · 30세 · rival');
    await show({
      read: ready({ player: other, kind: 'squad', club: 'rival', lines: [line] }),
      w: {
        discipline: { bans: [{ player: ID, club: 'rival', matches: 2, scope: 'league' }] },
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
      await show({
        onClose,
        read: ready({
          player: player(),
          kind,
          ...(kind === 'free' ? {} : { club: 'rival' }),
          ...(kind === 'retired' ? { retired: { year: 1959, club: 'rival' } } : {}),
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
            ? '은퇴 · 1959/60 · rival'
            : '대표 구단 · rival',
      );
      if (kind !== 'free') {
        // His club opens its team sheet on top; the player sheet stays open (→WEB-58).
        await act(async () =>
          header().querySelector<HTMLButtonElement>('[data-club="rival"]')!.click(),
        );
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
