import { captureRender } from '../../../shared/lib/render.testkit';
import { createElement, isValidElement, type ReactElement } from 'react';
import { createStore } from 'zustand/vanilla';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { ClientState } from '../../../runtime/client';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import {
  approvalRequests,
  overdueSummary,
  type ProgressionController,
  type ProgressionState,
} from '../../../runtime/progression';
import { defaultSettings } from '../../../../../../packages/engine/src/responsibilities';
import { useUnfinishedPlayback } from '../../../runtime/matchView';
import {
  ClubHub,
  ClubSituation,
  NextMatchCard,
  OfficeEntrance,
  OfficeTeam,
  OwnerLine,
  SeasonCard,
  CupBriefing,
} from './ClubHub';
import type { GameClient } from '../../../runtime/client';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import arabic from '../../../../public/presentation/locales/ar-SA.json';
import { setLocaleFormatters } from '../../../presentation/format';
import localeRegistry from '../../../../public/presentation/locales/index.json';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import { clubSituation, type SituationFact } from '../../../entities/player';
import { openApprovalInbox, openCupSeason } from '../../../shared/routing/state';
import { ownLeagueProgress } from '../../../entities/league';
import { EventCenter } from '../../../widgets/event-center';

vi.mock('../../../shared/routing/state', async (original) => ({
  ...(await original<typeof import('../../../shared/routing/state')>()),
  openCupSeason: vi.fn(),
  openApprovalInbox: vi.fn(),
}));

vi.mock('../../../presentation/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../presentation/react')>()),
  useLocale: () => ({
    t: (key: string) => korean.messages[key as keyof typeof korean.messages] ?? key,
  }),
}));
vi.mock('../../../runtime/store', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../runtime/store')>();
  return {
    ...original,
    useGameState: (selector: (state: ClientState) => unknown) =>
      selector(original.gameStore.getState()),
  };
});
vi.mock('../../../entities/player/lib/teamState', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../entities/player/lib/teamState')>()),
  clubSituation: vi.fn(),
}));
// The artwork adapter resolves theme resources; these units only place its reserved slot.
vi.mock('../../../entities/office/ui/FacilityArt', () => ({
  FacilityArt: ({ kind }: { kind: string }) => createElement('span', { 'data-facility-art': kind }),
}));
// Match presentation is its own store; the line only asks whether an observation is unfinished.
vi.mock('../../../runtime/matchView', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../runtime/matchView')>()),
  useUnfinishedPlayback: vi.fn(() => undefined),
}));
// The approval read model is the queue's own; the entrance only states its counts.
vi.mock('../../../runtime/progression', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../runtime/progression')>()),
  approvalRequests: vi.fn(() => []),
  overdueSummary: vi.fn(() => ({ overdue: 0, morale: 0 })),
}));

// Only the card/calendar fields; no generated world or season simulation is needed.
const world = () =>
  ({
    id: 'compact-card',
    seed: 'compact-card',
    year: 1950,
    round: 0,
    playerClub: 'own',
    tactic: 'balanced',
    clubs: [
      { id: 'own', name: 'Our Club', country: 'ENG', color: '#225588' },
      { id: 'opponent', name: 'A Very Long Opponent Athletic Club', color: '#aa5533' },
    ],
    fixtures: [{ id: 'next', year: 1950, round: 1, kind: 'league', home: 'own', away: 'opponent' }],
    europe: [],
    cups: [],
    ownMatches: [],
  }) as unknown as World;

beforeEach(() => {
  gameStore.setState(
    {
      ...initialClientState,
      busy: false,
      processing: false,
      view: { world: world() } as View,
    },
    true,
  );
});
afterEach(() => gameStore.setState(initialClientState, true));

describe('contextual home match access', () => {
  it.each(['home', 'away'] as const)(
    'keeps the %s venue, opponent and preparation without a future observation shortcut',
    (venue) => {
      const w = world();
      if (venue === 'away') {
        w.fixtures[0].home = 'opponent';
        w.fixtures[0].away = 'own';
      }
      const markup = renderToStaticMarkup(createElement(NextMatchCard, { w, onPrepare: vi.fn() }));
      expect(markup).toContain(
        `data-ui="home-away-badge" data-side="${venue}">${venue === 'home' ? '홈' : '원정'}</span>`,
      );
      expect(markup).toContain('NEXT MATCH');
      expect(markup).toContain('A Very Long Opponent Athletic Club');
      expect(markup).toContain('1950년 8월 8일');
      expect(markup).toContain('현재 전술 <bdi>3-5-2</bdi> · 균형');
      expect(markup).not.toContain('hub-preparation');
      expect(markup).toContain('상세 리포트</button>');
      expect(markup).not.toContain('data-testid="home-watch"');
      expect(markup).not.toContain('경기로 돌아가기');
    },
  );

  it('formats the fixture date and current tactic in the display locale', () => {
    const registry = validateRegistry(localeRegistry, 'locale');
    setTextLocale(createLoadedLocale(registry, english as LocalePack, korean as LocalePack));
    try {
      const w = world();
      w.tactic = 'press';
      const markup = renderToStaticMarkup(createElement(NextMatchCard, { w, onPrepare: vi.fn() }));
      expect(markup).toContain('8 August 1950');
      expect(markup).toContain('Current tactics: <bdi>4-2-3-1</bdi> · High press');
    } finally {
      setTextLocale();
    }
  });

  it('shows the earlier midweek cup date and the current tactic after a previous match', () => {
    const w = world();
    w.tactic = 'press';
    w.calendar = { day: 2 } as World['calendar'];
    w.ownMatches = [{ tactics: ['counter', 'balanced'] }] as World['ownMatches'];
    w.cups = [
      {
        country: 'ENG',
        name: 'Domestic Cup',
        fixtures: [
          {
            ...w.fixtures[0],
            id: 'cup',
            kind: 'cup',
            groupKey: 'cup:ENG',
            home: 'opponent',
            away: 'own',
          },
        ],
      },
    ] as World['cups'];
    const markup = renderToStaticMarkup(createElement(NextMatchCard, { w, onPrepare: vi.fn() }));
    expect(markup).toContain('Domestic Cup');
    expect(markup).toContain('1950년 8월 5일');
    expect(markup).toContain('현재 전술 <bdi>4-2-3-1</bdi> · 전방 압박');
    expect(markup).not.toContain('4-4-2');
  });

  it('keeps preparation for an empty schedule and preserves critical-state protection', () => {
    const w = world();
    w.fixtures = [];
    w.critical = '결정을 먼저 처리해 주세요';
    const markup = renderToStaticMarkup(
      createElement(NextMatchCard, {
        w,
        onPrepare: vi.fn(),
      }),
    );
    expect(markup).toContain('다음 시즌을 준비해요');
    expect(markup).not.toContain('현재 전술');
    expect(markup).not.toContain('1950년');
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>상세 리포트<\/button>/);
  });

  it('keeps unfinished observation out of the upcoming-match card', () => {
    gameStore.setState({ playback: { record: { id: 'live' } } as ClientState['playback'] });
    const markup = renderToStaticMarkup(
      createElement(NextMatchCard, { w: world(), onPrepare: vi.fn() }),
    );
    expect(markup).toContain('A Very Long Opponent Athletic Club');
    expect(markup).toContain('상세 리포트');
    expect(markup).not.toContain('관전 이어보기');
    expect(markup).not.toContain('home-watch');
  });
});

describe('home season card', () => {
  // A two-club division of England's fourth tier reads its field and rounds from its fixtures.
  const league = () => {
    const w = world();
    w.clubs = w.clubs.map((c) => ({ ...c, country: 'ENG', tier: 3, group: 0 }));
    w.round = 1;
    const groupKey = 'ENG:3:0';
    w.fixtures = [
      { id: 'r1', year: 1950, round: 1, kind: 'league', home: 'own', away: 'opponent', groupKey },
      { id: 'r2', year: 1950, round: 2, kind: 'league', home: 'opponent', away: 'own', groupKey },
    ] as World['fixtures'];
    w.tables = {
      own: { played: 1, won: 1, drawn: 0, lost: 0, gf: 2, ga: 0, points: 3 },
      opponent: { played: 1, won: 0, drawn: 0, lost: 1, gf: 0, ga: 2, points: 0 },
    } as unknown as World['tables'];
    return w;
  };
  const render = (active: boolean) =>
    renderToStaticMarkup(createElement(SeasonCard, { w: league(), active }));

  it('reads the round, our rank and the record above the progress rule without opening anything', () => {
    const markup = render(true);
    // The links below the card open the league and the cups; the card itself only reads.
    expect(markup).not.toContain('<button');
    for (const label of ['라운드', '리그 순위']) expect(markup).toContain(label);
    expect(markup).toContain('data-testid="hub-rank"');
    expect(markup).toContain('1-0-0');
    expect(markup).toContain('승점 3');
    expect(markup).toMatch(/data-testid="game-round"[^>]*>1</);
    expect(markup).toMatch(/data-testid="game-round-total"[^>]*>\/ 2</);
    expect(markup).toContain('aria-label="리그 진행률"');
    expect(markup.indexOf('<progress')).toBeGreaterThan(markup.indexOf('data-testid="hub-record"'));
  });

  it('shows net points and the recorded deduction on the season card', () => {
    const w = league();
    w.tables.own.deducted = 10;
    w.tables.own.deductionReason = 'administration';
    const markup = renderToStaticMarkup(createElement(SeasonCard, { w, active: true }));
    expect(markup).toContain('승점 -7');
    expect(markup).toContain('data-testid="points-deduction"');
    expect(markup).toContain('1-0-0');
  });

  it('fills league progress a day at a time from the first to the last league match day', () => {
    const progress = (day: number) => {
      const w = league();
      w.calendar = { ...w.calendar, day } as World['calendar'];
      return ownLeagueProgress(w);
    };
    // Rounds 1 and 2 are played on days 7 and 14.
    expect([6, 7, 9, 14, 20].map(progress)).toEqual([0, 0, 28.6, 100, 100]);
  });

  it('leaves the round ids to the information row while home is hidden', () => {
    const markup = render(false);
    expect(markup).not.toContain('data-testid="game-round"');
    expect(markup).not.toContain('data-testid="game-round-total"');
    expect(markup).toContain('라운드');
  });

  it('reserves one separate cup slot and counts retained unfinished competitions only', () => {
    const w = league();
    w.cups = [
      {
        country: 'ENG',
        name: 'Domestic Cup',
        clubs: ['own'],
        fixtures: [],
        rounds: [],
      },
    ] as unknown as World['cups'];
    w.europe = [
      { key: 'ucl', name: 'European Cup', clubs: [], fixtures: [], rounds: [] },
      {
        key: 'uel',
        name: 'Completed Cup',
        clubs: ['own'],
        fixtures: [],
        rounds: [],
        winner: 'own',
      },
    ] as unknown as World['europe'];
    const markup = renderToStaticMarkup(createElement(SeasonCard, { w, active: true }));
    expect(markup).toMatch(
      /data-home-part="cup-summary"[^>]*><span>컵대회<\/span><b>2<small>개<\/small><\/b>/,
    );
    expect(markup).not.toContain('European Cup 현재 대회 보기');
    expect(render(true)).not.toContain('진행 중 없음');
  });
});

describe('the office current-club summary (→WEB-44)', () => {
  const facts: SituationFact[] = [
    { key: 'strength', label: '팀 전력', value: '31', note: '리그 14/16위', tone: 'warn' },
    {
      key: 'squad',
      label: '출전 가능',
      value: '16/19',
      note: '부상 2 · 정지 1',
      tone: 'warn',
      warning: '주의',
    },
    { key: 'fatigue', label: '선발 피로', value: '12', note: '상쾌', tone: 'good' },
    { key: 'morale', label: '분위기', value: '34', note: '위기', tone: 'bad', warning: '위험' },
    { key: 'manager', label: '감독 입지', value: '대행', note: '대행 체제', tone: 'warn' },
  ];
  const render = (items: SituationFact[]) => {
    vi.mocked(clubSituation).mockReturnValue(items);
    return renderToStaticMarkup(createElement(ClubSituation, { w: world() }));
  };

  it('reads every fact as text, strength first, with no tile to press', () => {
    const markup = render(facts);
    // A readable summary, not a grid of redirect buttons.
    expect(markup).not.toContain('<button');
    expect(markup).not.toContain('aria-haspopup');
    expect(markup).toContain('aria-label="클럽 현황"');
    expect(markup.indexOf('data-fact="strength"')).toBeLessThan(
      markup.indexOf('data-fact="squad"'),
    );
    for (const text of ['팀 전력', '리그 14/16위', '출전 가능', '16/19', '부상 2 · 정지 1'])
      expect(markup).toContain(text);
    expect(markup).toContain('<dt>감독 입지</dt><dd><b>대행</b>');
  });

  it('names warnings in plain words beside their fact and drops them once the state recovers', () => {
    const markup = render(facts);
    expect(markup).toMatch(/data-testid="situation-warning-squad"[^>]*> · 주의</);
    expect(markup).toMatch(/data-testid="situation-warning-morale"[^>]*> · 위험</);
    // Strength compares; it never carries a repair badge.
    expect(markup).not.toContain('situation-warning-strength');
    const calm = render(facts.map((fact) => ({ ...fact, warning: undefined })));
    expect(calm).not.toContain('situation-warning-');
  });
});

describe('home office entrance (→WEB-11/72)', () => {
  const entrance = (w = world()) => renderToStaticMarkup(createElement(OfficeEntrance, { w }));

  it('states the actual waiting and overdue approvals in the illustrated entrance', () => {
    vi.mocked(approvalRequests).mockReturnValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ] as ReturnType<typeof approvalRequests>);
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 1, morale: 1 });
    const markup = entrance();
    expect(markup).toContain('aria-label="구단주 사무실"');
    // The whole illustrated card is the one way in, named by its title and waiting count.
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toMatch(/<button[^>]*aria-labelledby="([^" ]+)-title \1-waiting"/);
    expect(markup).toMatch(/<b id="[^"]+-title">구단주 사무실<\/b>/);
    expect(markup.match(/data-facility-art="[^"]+"/g)).toEqual(['data-facility-art="manager"']);
    expect(markup.indexOf('data-facility-art')).toBeLessThan(markup.indexOf('결재 대기'));
    expect(markup).toMatch(/결재 대기 <b data-ui="count"[^>]*>3<\/b>건/);
    expect(markup).toContain('지연 1건');
    // The office holds the team summary and its priorities, not its entrance.
    expect(markup).not.toContain('club-situation');
    expect(markup).not.toContain('<dl');
  });

  it('uses the same waiting badge limit as the approval inbox', () => {
    vi.mocked(approvalRequests).mockReturnValue(Array(100).fill({}));
    expect(entrance()).toMatch(/결재 대기 <b data-ui="count"[^>]*>99\+<\/b>건/);
  });

  it('reads 0 with nothing waiting and invents no work', () => {
    vi.mocked(approvalRequests).mockReturnValue([]);
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 0, morale: 0 });
    const markup = entrance();
    expect(markup).toContain('결재 대기 0건');
    expect(markup).not.toContain('data-ui="count"');
    expect(markup).not.toContain('지연');
  });
});

/** A clock the line reads: stopped unless `running`; its report request is recorded. */
function clock(running = false) {
  const store = createStore<ProgressionState>(
    () => ({ running, eventRequest: 0 }) as ProgressionState,
  );
  return { store, openMatchReport: vi.fn() } as unknown as ProgressionController & {
    openMatchReport: ReturnType<typeof vi.fn>;
  };
}

describe('the home briefing and the office team content (→WEB-11/39)', () => {
  const client = {} as GameClient;
  const facts: SituationFact[] = [
    { key: 'strength', label: '팀 전력', value: '31', note: '리그 14/16위', tone: 'ok' },
  ];

  it('keeps the season card, NEXT MATCH and the illustrated entrance only on home', () => {
    vi.mocked(approvalRequests).mockReturnValue([]);
    vi.mocked(clubSituation).mockReturnValue(facts);
    gameStore.setState({ clockRunning: true });
    const w = world();
    w.tables = {} as World['tables'];
    const markup = renderToStaticMarkup(createElement(ClubHub, { w, client, controller: clock() }));
    const line = markup.indexOf('data-home-part="agenda"'),
      season = markup.indexOf('data-home-part="season-card"'),
      fixture = markup.indexOf('data-home-part="fixture"'),
      office = markup.indexOf('data-home-part="office"');
    expect(line).toBeGreaterThan(-1);
    expect(line).toBeLessThan(season);
    expect(season).toBeGreaterThan(-1);
    expect(season).toBeLessThan(fixture);
    expect(fixture).toBeLessThan(office);
    expect(markup).toContain('data-facility-art="manager"');
    const areas = markup.indexOf('data-running="true"');
    expect(markup.indexOf('>들어가기</button>')).toBeLessThan(areas);
    expect(markup.slice(areas)).toContain('data-home-part="areas"');
    expect(markup.slice(areas)).toContain('aria-disabled="true"');
    // No section bar or team summary stays on home.
    for (const moved of ['club-situation', 'role="tablist"', '팀 전력'])
      expect(markup, moved).not.toContain(moved);
  });

  it('places the read-only summary once, with no owner action beside it (→WEB-39/44)', () => {
    vi.mocked(clubSituation).mockReturnValue(facts);
    const markup = renderToStaticMarkup(createElement(OfficeTeam, { w: world() }));
    expect(markup).toContain('aria-label="팀 현황"');
    expect(markup.match(/data-testid="club-situation"/g)).toHaveLength(1);
    // The summary only reads: no control, tile band or remedy sits in the office's team content.
    expect(markup).not.toContain('<button');
    expect(markup).not.toContain('quick-actions');
    expect(markup).not.toContain('data-home-part="office"');
    expect(markup).not.toContain('data-facility-art');
  });
});

describe('current competition briefing markup', () => {
  it('closes the originating overview before opening the exact cup and season', () => {
    const w = world();
    w.europe = [
      { key: 'ucl', name: 'European Cup', clubs: [], fixtures: [], rounds: [] },
    ] as unknown as World['europe'];
    const close = vi.fn();
    const overview = captureRender(() => CupBriefing({ w, onOpen: close }));
    const entries = overview.props.children;
    entries[1].props.actions.props.onClick();
    expect(close).toHaveBeenCalledOnce();
    expect(openCupSeason).toHaveBeenCalledWith(w.year, 'ucl', w.year);
    expect(close.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(openCupSeason).mock.invocationCallOrder[0],
    );
  });
  it('names each precise competition and its actual participation state', () => {
    const w = world();
    w.clubs[0].country = 'ENG';
    w.europe = [
      {
        key: 'ucl',
        name: 'Champions League',
        clubs: [],
        rounds: [],
        fixtures: [],
        stage: '조별 리그',
      },
    ] as unknown as World['europe'];
    const markup = renderToStaticMarkup(createElement(CupBriefing, { w }));
    expect(markup).toContain('aria-label="잉글랜드 컵 현재 대회 보기"');
    expect(markup).toContain('aria-label="Champions League 현재 대회 보기"');
    expect(markup).toContain('대진 정보 없음');
    expect(markup.match(/data-ui="card"/g)).toHaveLength(2);
    expect(markup.match(/미참가/g)).toHaveLength(1);
  });
});

describe("home's first line: what waits for the owner (→WEB-11)", () => {
  const client = {} as GameClient;
  /** Our minimal world in `mode`; day 6 is the eve of its day-7 fixture. */
  const at = (mode: 'automatic' | 'manual', day = 3) => {
    const w = world();
    w.settings = { ...defaultSettings(), mode };
    w.calendar = { day } as World['calendar'];
    w.tables = {} as World['tables'];
    return w;
  };
  /** The line reads the shown world, as the controls do. */
  const show = (w: World) => gameStore.setState({ view: { world: w } as View });
  const line = (w: World, controller = clock()) => {
    show(w);
    return renderToStaticMarkup(createElement(OwnerLine, { w, controller }));
  };
  const buttons = (node: unknown): ReactElement<{ onClick: (event: unknown) => void }>[] => {
    if (Array.isArray(node)) return node.flatMap(buttons);
    if (!isValidElement(node)) return [];
    const children = buttons((node.props as { children?: unknown }).children);
    return node.type === 'button' ? [node as never, ...children] : children;
  };
  const actions = (w: World, controller = clock()) => {
    show(w);
    return buttons(captureRender(() => OwnerLine({ w, controller })));
  };
  const isAction = (button: ReactElement) =>
    (button.props as Record<string, unknown>)['data-agenda-action'] !== undefined;
  const press = (button: ReactElement<{ onClick: (event: unknown) => void }>) =>
    button.props.onClick({ currentTarget: { focus: vi.fn() } });
  const window = (w: World) => {
    w.settings!.observations.windowOpen = true;
    w.inbox = [
      {
        id: 'window',
        kind: 'window-open',
        year: w.year,
        day: 3,
        title: '여름 이적시장 개장',
        detail: '',
        attention: true,
      },
    ] as World['inbox'];
    return w;
  };
  beforeEach(() => {
    vi.mocked(approvalRequests).mockReturnValue([]);
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 0, morale: 0 });
    vi.mocked(openApprovalInbox).mockClear();
  });
  afterEach(() => vi.mocked(useUnfinishedPlayback).mockReturnValue(undefined));

  it('is the first block of home, above the season card', () => {
    const w = at('automatic');
    show(w);
    const markup = renderToStaticMarkup(createElement(ClubHub, { w, client, controller: clock() }));
    expect(markup).toMatch(
      /^<section[^>]*data-testid="club-hub"[^>]*><section[^>]*data-home-part="agenda"/,
    );
    expect(markup.indexOf('data-home-part="agenda"')).toBeLessThan(
      markup.indexOf('data-home-part="season-card"'),
    );
    expect(markup).toContain('aria-label="구단주 현안"');
  });

  it('opens 결재함 for overdue approvals, stating their count and the morale they cost', () => {
    vi.mocked(approvalRequests).mockReturnValue([{ id: 'a' }, { id: 'b' }] as ReturnType<
      typeof approvalRequests
    >);
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 2, morale: 4 });
    const w = at('manual', 6);
    const markup = line(w);
    expect(markup).toContain('data-agenda="overdue"');
    expect(markup).toContain('data-tone="warn"');
    expect(markup).toContain('지연 2');
    // The queue heading's own terms: what each round costs, never a promised net fall.
    expect(markup).toContain('기한을 넘긴 결재 2건 · 라운드마다 분위기 −4');
    expect(markup).not.toContain('떨어져요');
    const [inbox, ...more] = actions(w);
    expect(more).toHaveLength(0);
    press(inbox);
    expect(openApprovalInbox).toHaveBeenCalledOnce();
  });

  it('opens 결재함 for waiting approvals, stating their count and the nearest 결재 기한', () => {
    vi.mocked(approvalRequests).mockReturnValue([{ id: 'a' }, { id: 'b' }, { id: 'c' }] as never);
    const w = at('manual', 6);
    w.approvalWaits = { a: 1, b: 5, c: 2 };
    const markup = line(w);
    expect(markup).toContain('결재 대기 3건');
    expect(markup).toMatch(
      /<span class="_agendaProse_[^"]*">가장 급한 결재의 기한: <\/span><bdi>D-2<\/bdi>/,
    );
    // The queue's D-n notation with the days in the reader's own digits.
    const loaded = createLoadedLocale(
      validateRegistry(localeRegistry, 'locale'),
      arabic as LocalePack,
      korean as LocalePack,
    );
    setTextLocale(loaded);
    setLocaleFormatters(loaded.formatters);
    try {
      expect(line(w)).toContain('<bdi>D-٢</bdi>');
    } finally {
      setTextLocale();
      setLocaleFormatters();
    }
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toMatch(
      /<button[^>]*><span class="_agendaLabel_[^"]*">결재함<\/span><\/button>/,
    );
  });

  it('opens a match-eve report in automatic mode only, through the clock and with no command', () => {
    const automatic = clock();
    const w = at('automatic', 6);
    const markup = line(w, automatic);
    expect(markup).toContain('data-agenda="match-eve"');
    expect(markup).toContain('경기 전날 보고');
    expect(markup).toMatch(
      /<span class="_agendaProse_[^"]*">내일 <\/span><button[^>]*data-ui="link"[^>]*>.*A Very Long Opponent Athletic Club.*<\/button><span class="_agendaProse_[^"]*">전이에요\.<\/span>/,
    );
    const [report, ...more] = actions(w, automatic).filter(isAction);
    expect(more).toHaveLength(0);
    press(report);
    expect(automatic.openMatchReport).toHaveBeenCalledOnce();
    // Manual mode reopens the report through 다음 이벤트, so the line states it without an action.
    const manual = line(at('manual', 6));
    expect(manual).toContain('data-agenda="match-eve"');
    expect(manual).not.toContain('data-agenda-action');
  });

  it('states a window-opening report without an action: its own card answers it', () => {
    const markup = line(window(at('automatic')));
    expect(markup).toContain('data-agenda="window"');
    expect(markup).toContain('여름 이적시장 개장 보고가 올라왔어요.');
    expect(markup).not.toContain('<button');
  });

  it('lets the card ask for a reveal only while home is shown and restored (→WEB-11/42)', () => {
    const w = window(at('automatic'));
    show(w);
    const card = (shown: boolean) => {
      const found: ReactElement<{ onShown?: () => void }>[] = [];
      const walk = (node: unknown) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!isValidElement(node)) return;
        if (node.type === EventCenter) found.push(node as never);
        walk((node.props as { children?: unknown }).children);
      };
      walk(captureRender(() => ClubHub({ w, client, controller: clock(), shown })));
      expect(found).toHaveLength(1);
      return found[0].props;
    };
    expect(card(false).onShown).toBeUndefined();
    expect(card(true).onShown).toBeTypeOf('function');
  });

  it('keeps the line first on a window-opening stop, its card once after it and before the season card', () => {
    const w = window(at('automatic'));
    show(w);
    const controller = clock();
    const markup = renderToStaticMarkup(createElement(ClubHub, { w, client, controller }));
    expect(markup).toMatch(
      /^<section[^>]*data-testid="club-hub"[^>]*><section[^>]*data-home-part="agenda"/,
    );
    const agenda = markup.indexOf('data-home-part="agenda"'),
      card = markup.indexOf('data-testid="event-group"'),
      season = markup.indexOf('data-home-part="season-card"');
    expect(agenda).toBeLessThan(card);
    expect(card).toBeLessThan(season);
    expect(markup.match(/data-testid="event-group"/g)).toHaveLength(1);
    // The shell's part on home brings no second card above the page; it keeps only dialogs.
    const shell = renderToStaticMarkup(
      createElement(EventCenter, { client, controller, part: 'dialogs' }),
    );
    expect(shell).toBe('');
    // No stop, no card: the slot stays empty.
    const calm = at('automatic');
    show(calm);
    const quiet = renderToStaticMarkup(createElement(ClubHub, { w: calm, client, controller }));
    expect(quiet).not.toContain('event-group');
  });

  it('names a club as the usual club link, a 44px headline target counted apart from the action (→WEB-58)', () => {
    const w = at('automatic', 6);
    const markup = line(w);
    expect(markup).toContain('aria-label="A Very Long Opponent Athletic Club 팀 정보"');
    const links = markup.match(/<button data-ui="link"[^>]*>/g) ?? [];
    expect(links).toHaveLength(1);
    expect(links[0]).toMatch(/class="[^"]*_large_/);
    expect(links[0]).not.toContain('data-agenda-action');
    expect(markup.match(/data-agenda-action/g)).toHaveLength(1);
    expect(actions(w).filter(isAction)).toHaveLength(1);
  });

  it('keeps one structure and set of classes whatever the line states or offers', () => {
    const shape = (markup: string) =>
      // Its parts in order of first appearance; a sentence may hold more than one prose run.
      [...new Set([...markup.matchAll(/class="([^"]*_agenda[A-Za-z]*_[^"]*)"/g)].map((m) => m[1]))];
    vi.mocked(approvalRequests).mockReturnValue([{ id: 'a' }] as never);
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 1, morale: 2 });
    const overdue = shape(line(at('manual', 6)));
    vi.mocked(overdueSummary).mockReturnValue({ overdue: 0, morale: 0 });
    const waiting = shape(line(at('manual', 6)));
    vi.mocked(approvalRequests).mockReturnValue([]);
    const cases = [
      overdue,
      waiting,
      shape(line(at('automatic', 6))),
      shape(line(at('manual', 6))),
      shape(line(window(at('automatic')))),
      shape(line(at('automatic'))),
      shape(line(at('manual'))),
    ];
    // Labels sit only inside the controls a case carries; the club link has its own classes.
    const own = (name: string) => !/ClubLink|link|_agendaLabel_/i.test(name);
    const parts = cases[0].filter(own);
    for (const part of [
      'agenda',
      'agendaBody',
      'agendaLead',
      'agendaText',
      'agendaStatement',
      'agendaProse',
      'agendaNote',
      'agendaActions',
    ])
      expect(
        parts.some((name) => name.includes(`_${part}_`)),
        part,
      ).toBe(true);
    for (const shown of cases) expect(shown.filter(own)).toEqual(parts);
  });

  it('says nothing waits with the next fixture, adding the staff-decide statement in automatic only', () => {
    const automatic = line(at('automatic'));
    expect(automatic).toContain('결재·보고 없음');
    expect(automatic).toMatch(
      /<span class="_agendaProse_[^"]*">다음 경기 (1950년 )?8월 8일 · <\/span><button[^>]*data-ui="link"[^>]*>.*A Very Long Opponent Athletic Club.*<\/button><span class="_agendaProse_[^"]*">전<\/span>/,
    );
    // With a loaded locale the line names month and day only: the HUD shows the year.
    setTextLocale(
      createLoadedLocale(
        validateRegistry(localeRegistry, 'locale'),
        english as LocalePack,
        korean as LocalePack,
      ),
    );
    try {
      const loaded = line(at('automatic'));
      expect(loaded).toMatch(/>Next match 8 August · <\/span>/);
      expect(loaded).not.toContain('1950');
    } finally {
      setTextLocale();
    }
    // The mode's rule sits on its own row, not squeezed beside the sentence.
    expect(automatic).toMatch(
      /<p class="_agendaNote_[^"]*">자동 모드에서는 모든 업무를 위임해요\./,
    );
    expect(automatic.indexOf('_agendaNote_')).toBeGreaterThan(automatic.indexOf('</p>'));
    expect(automatic).not.toContain('data-agenda-action');
    const manual = line(at('manual'));
    expect(manual).toContain('결재·보고 없음');
    expect(manual).not.toContain('자동 모드에서는');
    const empty = at('manual');
    empty.fixtures = [];
    expect(line(empty)).toContain('다음 경기 일정은 아직 없어요.');
  });

  it('shows no countdown, play control or offer to resume an unfinished observation', () => {
    const w = at('automatic', 6);
    vi.mocked(useUnfinishedPlayback).mockReturnValue({
      record: { id: 'live' },
    } as ReturnType<typeof useUnfinishedPlayback>);
    const markup = line(w);
    expect(markup).toContain('data-agenda="clear"');
    for (const banned of ['D-', '관전', '이어보기', 'data-pixel-icon', '다음 이벤트'])
      expect(markup, banned).not.toContain(banned);
    // The only control is the opponent's club link (→WEB-58), not an action.
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).not.toContain('data-agenda-action');
  });

  it('still reads while the clock runs: 결재함 stays enabled and no report is stated yet', () => {
    const eve = at('automatic', 6);
    gameStore.setState({ clockRunning: false });
    expect(line(eve)).toContain('data-agenda="match-eve"');
    expect(line(eve, clock(true))).toContain('data-agenda="clear"');
    // A stop still showing its computed days has not landed on the eve yet (→WEB-97).
    gameStore.setState({ clockRunning: true });
    expect(line(eve)).toContain('data-agenda="clear"');
    vi.mocked(approvalRequests).mockReturnValue([{ id: 'a' }] as never);
    const waiting = line(at('manual', 6), clock(true));
    expect(waiting).toContain('data-agenda="waiting"');
    expect(waiting).toMatch(
      /<button[^>]*><span class="_agendaLabel_[^"]*">결재함<\/span><\/button>/,
    );
    expect(waiting).not.toContain('disabled');
  });

  it('is gone once the career has ended, where the game-over page stands instead', () => {
    const w = at('automatic');
    w.ended = 'owner';
    expect(line(w)).toBe('');
    show(w);
    expect(
      renderToStaticMarkup(createElement(ClubHub, { w, client, controller: clock() })),
    ).not.toContain('data-home-part="agenda"');
  });

  it('offers the menu’s guide beside the matter until the first match, never opening it itself (→WEB-16)', () => {
    const onGuide = vi.fn();
    const offered = (w: World, debut: boolean, guideOpen = false) => {
      gameStore.setState({
        view: {
          world: w,
          milestones: { goals: [{ id: 'debut', done: debut }] },
        } as unknown as View,
      });
      return renderToStaticMarkup(
        createElement(ClubHub, { w, client, controller: clock(), onGuide, guideOpen }),
      );
    };
    vi.mocked(approvalRequests).mockReturnValue([{ id: 'a' }] as never);
    const waiting = at('manual', 6);
    const first = offered(waiting, false);
    const line = first.slice(
      first.indexOf('data-home-part="agenda"'),
      first.indexOf('season-card'),
    );
    // The matter keeps its one action; the guide sits beside it, a quieter button.
    expect(line).toMatch(
      /<button[^>]*data-ui="primary"[^>]*><span class="_agendaLabel_[^"]*">결재함<\/span><\/button>/,
    );
    expect(line).toMatch(
      /<button[^>]*data-ui="secondary"[^>]*aria-label="클럽 키우기 가이드"[^>]*><span class="_agendaLabel_[^"]*">가이드<\/span><\/button>/,
    );
    expect(onGuide).not.toHaveBeenCalled();
    gameStore.setState({
      view: { world: waiting, milestones: { goals: [{ id: 'debut', done: false }] } } as never,
    });
    const guide = buttons(
      captureRender(() => OwnerLine({ w: waiting, controller: clock(), onGuide })),
    ).at(-1)!;
    press(guide);
    expect(onGuide).toHaveBeenCalledOnce();
    // Nothing waiting: the offer is the line's only control.
    vi.mocked(approvalRequests).mockReturnValue([]);
    expect(offered(at('automatic'), false).match(/<button[^>]*data-agenda-guide/g)).toHaveLength(1);
    // Once the first match is played the offer is gone; the menu keeps the guide.
    for (const w of [at('automatic'), at('manual', 6)])
      expect(offered(w, true)).not.toContain('클럽 키우기 가이드');
    // The guide opened from the menu after the first match brings no offer back to the line.
    expect(offered(at('automatic'), true, true)).not.toContain('data-agenda-guide');
    expect(onGuide).toHaveBeenCalledOnce();
  });
});
