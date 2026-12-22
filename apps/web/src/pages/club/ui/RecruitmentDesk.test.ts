// @vitest-environment happy-dom
import { act, createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PlayerProfileRead,
  World,
  WorldMarketOffer,
  WorldMarketPage,
} from '../../../../../../packages/contracts/src/types';
import { LINES, POSITIONS } from '../../../../../../packages/contracts/src/player';
import { worldMarketFixture } from '../../../../../../packages/engine/src/world-market.testkit';
import type { ClientState, GameClient } from '../../../runtime/client';
import { initialClientState } from '../../../runtime/store';
import { projectWorldFacts } from '../../../runtime/worldProjection';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import { PlayerLink, PositionBadge, usePlayerDetail } from '../../../entities/player';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { money } from '../../../presentation/format';
import { atWage, candidateSide, RecruitmentDesk } from './RecruitmentDesk';
import {
  DEFAULT_MARKET_QUERY,
  createMarketReader,
  type MarketDetail,
  type MarketQuery,
} from '../lib/worldMarket';

const { choices, reads } = vi.hoisted(() => ({
  choices: {} as Record<string, unknown>,
  reads: {
    page: undefined as WorldMarketPage | undefined,
    detail: undefined as MarketDetail | undefined,
    error: undefined as string | undefined,
    blocked: false,
    current: true,
    mounted: false,
    mountedPage: false,
    query: vi.fn(),
    inspect: vi.fn(),
  },
}));
vi.mock('../lib/worldMarket', async (original) => {
  const actual = await original<typeof import('../lib/worldMarket')>();
  return {
    ...actual,
    useMarketPage: (...args: unknown[]) => {
      reads.query(...args);
      if (reads.mountedPage)
        return actual.useMarketPage(...(args as Parameters<typeof actual.useMarketPage>));
      return {
        value: reads.page,
        error: reads.error,
        retry: vi.fn(),
        money: { code: 'ENG', year: w.year },
      };
    },
    useMarketDetail: (...args: unknown[]) => {
      reads.inspect(...args);
      if (reads.mounted)
        return actual.useMarketDetail(...(args as Parameters<typeof actual.useMarketDetail>));
      return {
        value: args[3] ? reads.detail : undefined,
        current: reads.current,
        retry: vi.fn(),
        money: { code: 'ENG', year: w.year },
      };
    },
  };
});
vi.mock('../../../shared/routing/taskMemory', async (original) => {
  const actual = await original<typeof import('../../../shared/routing/taskMemory')>();
  return {
    ...actual,
    useTaskState: (world: string, key: string, initial: unknown) =>
      reads.mounted
        ? actual.useTaskState(world, key, initial)
        : [
            choices[key] ?? initial,
            (value: unknown) => {
              choices[key] = typeof value === 'function' ? value(choices[key] ?? initial) : value;
            },
          ],
  };
});
vi.mock('../../../runtime/store', async (original) => ({
  ...(await original<typeof import('../../../runtime/store')>()),
  useGameState: (selector: (state: ClientState) => unknown) =>
    reads.blocked ? true : selector({ ...initialClientState, busy: false, processing: false }),
}));
vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children, actions }: { children: ReactNode; actions: ReactNode }) =>
    createElement('div', {}, children, actions),
}));
vi.mock('../../../presentation/react', async (original) => ({
  ...(await original<typeof import('../../../presentation/react')>()),
  useLocale: () => ({
    t: (id: string) => korean.messages[id as keyof typeof korean.messages] ?? id,
  }),
}));

// Three represented clubs and a prepared XI; no world initialization, progression or worker.
const w = worldMarketFixture();
const offer: WorldMarketOffer = {
  player: { ...w.players[0], id: 'external', name: 'External Player', wage: '200' },
  target: { world: w.id, kind: 'club', clubId: 'foreign', playerId: 'external' },
  source: { club: 'foreign', name: 'Foreign Club', country: 'ESP', tier: 0, group: 0 },
  fee: '1000',
  loanFee: '100',
  freeAgent: false,
  available: true,
  recommended: false,
  own: false,
  foreign: true,
};
const preview = {
  slot: {
    index: 0,
    position: 'GK',
    role: 'shotStopper',
    arrival: 32,
    settled: 40,
    value: 40,
    starter: { id: 'starter', name: 'Starting Keeper', value: 34 },
  },
  beforeStrength: 40,
  afterStrength: 41,
  strengthDelta: 1,
  beforeFit: 50,
  afterFit: 51,
  fitDelta: 1,
  manual: false,
  willStart: true,
  fee: offer.fee,
  wage: '200',
  annualAfter: '1000',
  cashAfter: '999999998999',
  runwayRounds: 999,
  affordable: true,
  eligible: true,
  reason: '자동 선발 후보',
} as MarketDetail['buy'];
const detail = (): MarketDetail => ({
  world: w.id,
  revision: w.revision,
  offer,
  buy: { ...preview },
  loan: { ...preview, fee: offer.loanFee },
  bid: { asking: offer.fee, chance: 0.5, counter: 0.2, lines: [] },
  verdict: {
    grade: 'B',
    label: '주전 보강',
    gap: 6,
    slot: { position: 'GK', role: 'shotStopper', value: 40 },
    starter: { id: 'starter', name: 'Starting Keeper', value: 34 },
    pros: ['전술 적합도 +1'],
    cons: ['적응 전 32 · 적응 후 40'],
  },
});
const wageTerms: MarketDetail['bid']['terms'] = {
  demand: '100',
  steps: [
    { step: 1, wage: '100', chance: 0.4, lines: [] },
    { step: 1.25, wage: '125', chance: 0.6, lines: [] },
    { step: 1.5, wage: '150', chance: 0.75, lines: [] },
    { step: 2, wage: '200', chance: 0.9, lines: [] },
  ],
};
let tree: ReactElement;
const client = {
  state: { view: { world: w }, error: undefined },
  command: vi.fn(async () => ({ ok: true })),
} as unknown as GameClient;
const state = { view: { world: w, transfers: [] } } as unknown as ClientState;
function Capture() {
  tree = RecruitmentDesk({ state, client });
  return tree;
}
const render = () => renderToStaticMarkup(createElement(Capture));
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap((child) => elements(child));
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [
    node,
    ...elements((node.props.children as ReactNode) ?? null),
    ...elements((node.props.actions as ReactNode) ?? null),
  ];
}
const review = `${offer.player.position} · External Player 상세 보기`;
const control = (label: string) =>
  elements(tree).find((node) => node.props['aria-label'] === label)!;
const submit = () =>
  elements(tree).find(
    (node) =>
      node.type === 'button' &&
      Array.isArray(node.props.children) &&
      node.props.children.includes(' 제안 보내기'),
  )!;
const ids = (markup: string) =>
  [...markup.matchAll(/data-candidate-id="([^"]+)"/g)].map((match) => match[1]);
/** Each row's source line (→CLUB-50), in row order. */
const sources = (markup: string) =>
  [...markup.matchAll(/data-testid="market-source">(.*?)<\/small>/g)].map((match) => match[1]);

beforeEach(() => {
  for (const key of Object.keys(choices)) delete choices[key];
  reads.page = {
    world: w.id,
    revision: w.revision,
    page: 0,
    pageSize: 50,
    total: 101,
    items: [offer],
  };
  reads.detail = undefined;
  reads.error = undefined;
  reads.blocked = false;
  reads.current = true;
  reads.mounted = false;
  reads.mountedPage = false;
  w.bids = undefined;
  vi.clearAllMocks();
  Object.assign(client.state, {
    ...initialClientState,
    busy: false,
    processing: false,
    clockRunning: false,
    error: undefined,
  });
  client.state.view = state.view;
});

describe('paged whole-world recruitment desk', () => {
  it('renders only worker page rows, total/page state, source and non-recommended inspection', () => {
    const markup = render();
    expect(ids(markup)).toEqual(['external']);
    expect(markup).toContain('총 101명');
    expect(markup).toContain('1 / 3 페이지');
    // Where he is (→CLUB-50): the world's club as a link, its division, and 해외 for abroad.
    const [source] = sources(markup);
    expect(source).toContain('data-source="club"');
    expect(source).toContain('aria-label="foreign 팀 정보"');
    expect(source).toContain('<span>foreign</span></button> · 스페인 1부');
    expect(source).toContain('해외');
    // The review is named by the position code its badge shows, then the player (label in name).
    expect(markup).toContain(`aria-label="${offer.player.position} · External Player 상세 보기"`);
    expect(markup).toContain('aria-label="영입 필터"');
    expect(markup).toContain('aria-label="이적 협상 · 0건 진행 중"');
    expect(markup).not.toContain('<article');
    expect(reads.query.mock.lastCall?.[3]).toEqual(DEFAULT_MARKET_QUERY);
    expect(reads.inspect.mock.calls.every((args) => args[3] === undefined)).toBe(true);
  });
  it('keeps four compact rows inspectable with source and status while scope help lives in filters', () => {
    const families = [
      ['GK', 'GK', '골키퍼'],
      ['LWB', 'DF', '수비'],
      ['AM', 'MF', '미드필드'],
      ['ST', 'FW', '공격'],
    ] as const;
    const offers = Array.from({ length: 4 }, (_, index) => ({
      ...offer,
      player: {
        ...offer.player,
        id: `external-${index}`,
        name: `Player ${index}`,
        position: families[index][0],
      },
      target: { ...offer.target, playerId: `external-${index}` },
      own: index === 1,
      recommended: index === 2,
      // The last a free agent of the world's pool: no club, no fee (→CLUB-49).
      ...(index === 3 ? { freeAgent: true, source: undefined, fee: '0', loanFee: '0' } : {}),
    }));
    reads.page = { ...reads.page!, items: offers };
    w.bids = [
      { direction: 'out', playerId: offers[3].player.id, status: 'pending' },
    ] as typeof w.bids;
    const markup = render();
    expect(ids(markup)).toEqual(offers.map(({ player }) => player.id));
    expect(markup).not.toContain('전 세계 현역 선수·자유계약 선수');
    expect(markup).toContain('우리 선수');
    expect(markup).toContain('스카우트 추천');
    expect(markup).toContain('협상 중');
    const lines = sources(markup);
    expect(lines).toHaveLength(4);
    for (const line of lines.slice(0, 3)) expect(line).toContain('<span>foreign</span></button>');
    expect(lines[3]).toContain('data-source="free"');
    expect(lines[3]).toContain('자유계약 · 이적료 없음');
    expect(lines[3]).not.toContain('<button');
    for (const [index, candidate] of offers.entries()) {
      const [position, line, family] = families[index];
      expect(markup).toContain(`data-candidate-id="${candidate.player.id}" data-line="${line}"`);
      // The review stays on the row's own action: the row, and for the keyboard the button its
      // shared family badge sits in (→WEB-113), which holds nothing else to press.
      const inspector = control(`${position} · ${candidate.player.name} 상세 보기`);
      expect(inspector.props['data-ui']).toBe('link');
      const badge = elements(inspector).find((node) => node.type === PositionBadge)!;
      expect(badge.props.position).toBe(position);
      const review = renderToStaticMarkup(inspector);
      expect(review).toContain(
        `data-ui="position-badge" data-line="${line}" title="${family}"><span class="`,
      );
      expect(review).toContain(`">${family} </span>${position}</span>`);
      expect(review).not.toMatch(/aria-hidden|tabindex|<a |<button[^>]*>.*<button/);
      // His name opens his player sheet, as every list names a player (→WEB-59).
      const row = elements(tree).find(
        (node) => node.props['data-candidate-id'] === candidate.player.id,
      )!;
      const link = elements(row).find((node) => node.type === PlayerLink)!;
      expect(link.props).toMatchObject({
        id: candidate.player.id,
        name: candidate.player.name,
        club: candidate.source?.club,
      });
      expect(renderToStaticMarkup(link)).toContain(
        `aria-label="${candidate.player.name} 선수 기록"`,
      );
      const metadata = elements(row).find(
        (node) => node.type === 'small' && !node.props['data-testid'],
      )!;
      // The badge carries the code, so the metadata line starts with the age; the source sits
      // on its own line, where his club can be a link.
      expect(renderToStaticMarkup(metadata)).toMatch(
        new RegExp(`^<small[^>]*>${w.year - candidate.player.born}세`),
      );
      expect(renderToStaticMarkup(metadata)).not.toContain('foreign');
      // A press on his name or another control is left to it; elsewhere the row opens the review.
      const press = (onControl: boolean) =>
        (row.props.onClick as (event: unknown) => void)({
          target: { closest: () => (onControl ? {} : null) },
        });
      press(true);
      expect(choices['world-market-viewing']).toBeUndefined();
      press(false);
      expect(choices['world-market-viewing']).toEqual(candidate.target);
      delete choices['world-market-viewing'];
      (inspector.props.onClick as () => void)();
      expect(choices['world-market-viewing']).toEqual(candidate.target);
      delete choices['world-market-viewing'];
      expect(control(`${candidate.player.name} 비교`)).toBeDefined();
    }
    (control('영입 필터').props.onClick as () => void)();
    expect(render()).toContain('전 세계 현역 선수·자유계약 선수');
  });
  it('opens the player sheet from a name pressed in its row, and the review elsewhere on it (→WEB-59)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(Capture)));
    const row = host.querySelector('[data-candidate-id="external"]')!;
    const name = row.querySelector<HTMLButtonElement>(
      'button[aria-label="External Player 선수 기록"]',
    )!;
    await act(async () => name.click());
    expect(usePlayerDetail.getState()).toMatchObject({ id: 'external', club: 'foreign' });
    // The press reached the row too, which leaves a control's press to the control.
    expect(choices['world-market-viewing']).toBeUndefined();
    usePlayerDetail.getState().close();
    await act(async () => row.querySelectorAll('td')[1]!.click());
    expect(choices['world-market-viewing']).toEqual(offer.target);
    expect(usePlayerDetail.getState().id).toBeUndefined();
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  it('displays accepted rows after multiple running-clock revisions without another request', async () => {
    reads.page = undefined;
    client.state.clockRunning = true;
    const current = { ...state.view!.world };
    client.state.view = { ...state.view!, world: current };
    let resolve!: (value: WorldMarketPage) => void;
    const pending = new Promise<WorldMarketPage>((yes) => (resolve = yes));
    const load = vi.fn(() => pending);
    const reader = createMarketReader<WorldMarketPage>(
      () => ({ world: current.id, revision: current.revision }),
      (result) => {
        reads.page = result.value;
        reads.error = result.error;
      },
    );
    const update = () =>
      reader.update({
        world: current.id,
        revision: current.revision,
        key: 'current-query',
        snapshot: true,
        attempt: 0,
        load,
      });
    update();
    expect(render()).toContain('세계 선수 목록을 불러오고 있어요.');
    for (let revision = w.revision + 1; revision < w.revision + 10; revision++) {
      current.revision = revision;
      update();
    }
    resolve({
      world: w.id,
      revision: w.revision + 2,
      page: 0,
      pageSize: 50,
      total: 1,
      items: [offer],
    });
    await pending;
    await Promise.resolve();
    expect(ids(render())).toEqual(['external']);
    expect(render()).not.toContain('세계 선수 목록을 불러오고 있어요.');
    expect(load).toHaveBeenCalledOnce();
    expect(client.state.clockRunning).toBe(true);
    reader.cancel();
  });
  it('passes filters to the worker, always by OVR, and resets pages on search', () => {
    choices['world-market-query'] = {
      ...DEFAULT_MARKET_QUERY,
      page: 2,
      line: 'DF',
      recommendedOnly: true,
      fit: 'improves',
      team: 'foreign',
      league: { country: 'ESP', tier: 0, group: 0 },
      sort: 'wage',
      direction: 'asc',
    };
    render();
    // A saved order or fit filter never reaches the worker: the list is by OVR, highest first.
    expect(reads.query.mock.lastCall?.[3]).toEqual({
      ...(choices['world-market-query'] as MarketQuery),
      sort: 'ovr',
      direction: 'desc',
      fit: undefined,
    });
    const input = elements(tree).find((node) => node.type === 'input')!;
    (input.props.onChange as (event: unknown) => void)({ target: { value: 'Ada' } });
    expect(choices['world-market-query']).toMatchObject({ page: 0, name: 'Ada' });
    choices['market-panel'] = 'filters';
    render();
    expect(elements(tree).some((node) => node.props['aria-label'] === '영입 후보 정렬')).toBe(
      false,
    );
    expect(control('영입 리그')).toBeDefined();
    expect(control('영입 구단')).toBeDefined();
    // One position choice: every line, then each outfield position under its line.
    const positions = elements(control('영입 포지션').props.children as ReactNode)
      .filter((node) => node.type === 'option')
      .map((node) => node.props.value);
    expect(positions).toHaveLength(1 + LINES.length + POSITIONS.length - 1);
    expect(positions).toEqual(expect.arrayContaining(['all', 'line:GK', 'line:DF', 'CB']));
    expect(positions).not.toContain('GK');
  });
  it('uses server-clamped pages and retains comparison targets across pages', () => {
    choices['world-market-query'] = { ...DEFAULT_MARKET_QUERY, page: 8 };
    choices['world-market-comparison'] = [offer.target, { ...offer.target, playerId: 'off-page' }];
    reads.page = { ...reads.page!, page: 1, total: 51, items: [] };
    const markup = render();
    expect(markup).toContain('2 / 2 페이지');
    expect(markup).toContain('aria-label="선택한 2명 비교"');
    // The pager's label sits beside its chevron icon.
    const previous = elements(tree).find(
      (node) =>
        Array.isArray(node.props.children) &&
        (node.props.children as ReactNode[]).includes(' 이전 페이지'),
    )!;
    (previous.props.onClick as () => void)();
    expect(choices['world-market-query']).toMatchObject({ page: 0 });
    expect(choices['world-market-comparison']).toHaveLength(2);
  });
  it.each([
    ['position', '영입 포지션', '모든 포지션'],
    ['league', '영입 리그', '모든 리그'],
    ['team', '영입 구단', '모든 구단·자유계약'],
  ] as const)(
    'clears only the %s restriction using its selectable all option',
    (field, label, allLabel) => {
      const query: MarketQuery = {
        ...DEFAULT_MARKET_QUERY,
        page: 3,
        name: 'Ada',
        recommendedOnly: true,
        fit: 'improves',
        position: 'GK',
        league: { country: 'ESP', tier: 0, group: 0 },
        team: 'foreign',
        sort: 'wage',
        direction: 'asc',
      };
      choices['world-market-query'] = query;
      choices['market-panel'] = 'filters';
      render();
      const select = control(label);
      const all = elements(select.props.children as ReactNode).find(
        (node) => node.props.children === allLabel,
      )!;
      // Shared Select removes empty option values from its actual selectable list.
      expect(all.props.value).toBeTruthy();
      (select.props.onValueChange as (value: string) => void)(all.props.value as string);
      const next = choices['world-market-query'] as MarketQuery;
      expect(next).toEqual({ ...query, page: 0, [field]: undefined });
      render();
      expect(reads.query.mock.lastCall?.[3]).toEqual({
        ...next,
        sort: 'ovr',
        direction: 'desc',
        fit: undefined,
      });
      expect(control(label).props.value).toBe(all.props.value);
    },
  );
  it('distinguishes loading, retryable failures and empty filters with a clear action', () => {
    reads.page = undefined;
    expect(render()).toContain('세계 선수 목록을 불러오고 있어요.');
    reads.error = 'retry query';
    expect(render()).toContain('목록 다시 조회');
    reads.page = { world: w.id, revision: w.revision, page: 0, pageSize: 50, total: 0, items: [] };
    reads.error = undefined;
    choices['world-market-query'] = { ...DEFAULT_MARKET_QUERY, name: 'No such player' };
    expect(render()).toContain('이 조건에 맞는 선수가 없어요.');
    const clear = elements(tree).find((node) => node.props.children === '필터 지우기')!;
    (clear.props.onClick as () => void)();
    expect(choices['world-market-query']).toEqual(DEFAULT_MARKET_QUERY);
  });
  it('approaches a non-scout target with authoritative terms and no row index', async () => {
    choices['world-market-bidding'] = { target: offer.target, asking: offer.fee };
    reads.detail = detail();
    const markup = render();
    // The bid sheet repeats only the head and the verdict above its own fee steps (→WEB-109).
    expect(markup).toContain('직접 발굴');
    // The head names the selling club as a link, its division and its fee (→CLUB-50).
    const head = markup.match(/data-testid="candidate-source">(.*?)<\/small>/)![1];
    expect(head).toContain('aria-label="foreign 팀 정보"');
    expect(head).toMatch(/· 스페인 1부 · 이적료 <span[^>]*>/);
    expect(markup).toContain('aria-label="스카우트 판정"');
    expect(markup).not.toContain('<dt>연봉</dt>');
    expect(markup).not.toContain('<span>우리 팀에서</span>');
    expect(markup).not.toContain('aria-label="선수 프로필"');
    expect(submit().props.disabled).toBe(false);
    await (submit().props.onClick as () => Promise<void>)();
    expect(client.command).toHaveBeenCalledWith(
      { type: 'bid', target: offer.target, fee: '1000' },
      { background: true },
    );
  });
  it('reads as a scout report: head, verdict, then sections whose headings carry their answer', () => {
    choices['world-market-viewing'] = offer.target;
    reads.detail = detail();
    const markup = render();
    const at = (text: string) => {
      const index = markup.indexOf(text);
      expect(index, text).toBeGreaterThan(-1);
      return index;
    };
    const order = [
      '<h3>External Player</h3>',
      'aria-label="스카우트 판정"',
      '<span>우리 팀에서</span>',
      '<span>비용</span>',
      '<span>능력·성향</span>',
      '>이적 제안</button>',
    ].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(markup).toContain('GK 자리 40 · 주전 Starting Keeper 34');
    expect(markup).toContain('적응 전 32 · 적응 후 40');
    // Our team and costs open, the full profile closed; each heading carries its answer.
    expect(markup).toMatch(
      /<details[^>]*open=""[^>]*><summary><span>우리 팀에서<\/span><b>GK 자리 · 선발 전력 /,
    );
    expect(markup).toMatch(
      /<details[^>]*open=""[^>]*><summary><span>비용<\/span><b>이적료 [^<]+ · 연봉 /,
    );
    expect(markup).toMatch(/<details(?![^>]*open)[^>]*><summary><span>능력·성향<\/span>/);
    // One rating chip, one personality read, and no second close button.
    const card = markup.slice(markup.indexOf('<article'), markup.indexOf('</article>'));
    expect(card.match(/data-tier=/g)).toHaveLength(1);
    expect(card.match(/프로의식/g)).toHaveLength(1);
    const personality = card.match(/data-testid="profile-personality">(.*?)<\/dl>/)![1];
    expect(personality.match(/<dt/g)).toHaveLength(4);
    expect(personality).toContain('>충성심</dt>');
    expect(markup).not.toContain('>닫기<');
    // Money runway in weeks or months, never rounds; neutral notes are not warnings.
    expect(markup).toContain('자금 여력 1년 이상');
    expect(markup).not.toContain('라운드');
    expect(markup).not.toContain('data-tone="block"');
  });
  it("shows our own player's head, profile and completed bar without a verdict or terms", () => {
    choices['world-market-viewing'] = offer.target;
    reads.detail = detail();
    reads.detail.offer = { ...offer, own: true, available: false };
    reads.detail.buy = { ...preview, eligible: false, reason: '이미 계약한 선수입니다.' };
    reads.detail.loan = { ...preview, eligible: false, reason: '이미 계약한 선수입니다.' };
    reads.detail.verdict = undefined;
    const markup = render();
    expect(markup).toContain('우리 선수 · 재영입할 수 없어요');
    expect(markup).toContain('<span>능력·성향</span>');
    expect(markup).not.toContain('aria-label="스카우트 판정"');
    expect(markup).not.toContain('<span>비용</span>');
    expect(markup).not.toContain('<span>우리 팀에서</span>');
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>계약 완료<\/button>/);
    expect(markup).toContain('<small data-tone="block">이미 계약한 선수입니다.</small>');
  });
  it('compares one of our players picked from the market without market terms', () => {
    // A taken-over strong club's keepers rank among the market's best, so the comparison can
    // hold one of ours: he reads as ours, with no fee, loan or cash after a signing (T687).
    const candidate = detail();
    expect(candidateSide(candidate, '후보 A')).toMatchObject({
      own: false,
      terms: { fee: offer.fee, loanFee: offer.loanFee, cashAfter: preview.cashAfter },
    });
    const ours = { ...candidate, offer: { ...offer, own: true, available: false } };
    const side = candidateSide(ours, '후보 B');
    expect(side.own).toBe(true);
    expect(side.terms).toBeUndefined();
    expect(side.player).toBe(ours.offer.player);
  });
  it('selects a player by identity and signs a selected free agent through the existing command', () => {
    render();
    (control(review).props.onClick as () => void)();
    expect(choices['world-market-viewing']).toEqual(offer.target);
    reads.detail = detail();
    reads.detail.offer = {
      ...offer,
      freeAgent: true,
      fee: '0',
      source: undefined,
      target: { world: w.id, kind: 'offer', playerId: offer.player.id },
    };
    const head = render().match(/data-testid="candidate-source">(.*?)<\/small>/)![1];
    expect(head).toContain('자유계약 · 이적료 없음');
    expect(head).not.toContain('<button');
    const card = elements(tree).find((node) => node.props.candidate)!;
    (card.props.onRecruit as (loan: boolean) => void)(false);
    expect(client.command).toHaveBeenCalledWith(
      { type: 'recruit', target: reads.detail.offer.target, loan: false },
      { background: true },
    );
  });
  it('sends the wage step picked in the detail with a free agent’s signing and a loan', () => {
    choices['world-market-viewing'] = offer.target;
    choices['market-wage-step'] = 3;
    reads.detail = detail();
    reads.detail.bid = { ...reads.detail.bid, terms: wageTerms };
    const markup = render();
    expect(markup).toContain('data-testid="detail-wage"');
    expect(markup).toContain('수락 가능성 90%');
    const card = () => elements(tree).find((node) => node.props.candidate)!;
    // The card's money reads the picked step's wage (→CLUB-15).
    expect(card().props.offered).toBe('200');
    (card().props.onRecruit as (loan: boolean) => void)(true);
    expect(client.command).toHaveBeenLastCalledWith(
      { type: 'bid', target: offer.target, fee: offer.loanFee, loan: true, wage: 2 },
      { background: true },
    );
    reads.detail.offer = {
      ...offer,
      freeAgent: true,
      fee: '0',
      source: undefined,
      target: { world: w.id, kind: 'offer', playerId: offer.player.id },
    };
    render();
    (card().props.onRecruit as (loan: boolean) => void)(false);
    expect(client.command).toHaveBeenLastCalledWith(
      { type: 'recruit', target: reads.detail.offer.target, loan: false, wage: 2 },
      { background: true },
    );
  });
  it('prices a preview at the offered wage: his wage, the year’s costs and the runway (→CLUB-15)', () => {
    const preview = {
      ...detail().buy,
      wage: '100',
      annualAfter: '1000',
      cashAfter: '500',
      runwayRounds: 23,
    };
    expect(atWage(preview)).toBe(preview);
    expect(atWage(preview, '100')).toBe(preview);
    expect(atWage(preview, '200')).toMatchObject({
      wage: '200',
      annualAfter: '1100',
      cashAfter: '500',
      runwayRounds: 20,
    });
  });
  it.each([true, false])(
    'offers only a permanent signing for a free agent with window open=%s',
    (open) => {
      const day = w.calendar!.day;
      w.calendar!.day = open ? 3 : 60;
      try {
        choices['world-market-viewing'] = offer.target;
        reads.detail = detail();
        reads.detail.offer = {
          ...offer,
          freeAgent: true,
          fee: '0',
          source: undefined,
          target: { world: w.id, kind: 'offer', playerId: offer.player.id },
        };
        // The preview permits the prepared player financially and for registration. The UI must
        // additionally honor the stable-target command's unsupported free-agent loan contract.
        reads.detail.buy.fee = '0';
        const markup = render();
        expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>1시즌 임대<\/button>/);
        expect(markup).toContain(
          '자유계약 선수는 임대할 수 없어요. 자유계약 영입을 이용해 주세요.',
        );
        expect(markup).toMatch(/<button(?![^>]*disabled)[^>]*>자유계약 영입<\/button>/);
        const card = elements(tree).find((node) => node.props.candidate)!;
        (card.props.onRecruit as (loan: boolean) => void)(true);
        expect(client.command).not.toHaveBeenCalled();
        (card.props.onRecruit as (loan: boolean) => void)(false);
        expect(client.command).toHaveBeenCalledExactlyOnceWith(
          { type: 'recruit', target: reads.detail.offer.target, loan: false },
          { background: true },
        );
      } finally {
        w.calendar!.day = day;
      }
    },
  );
  it('keeps inspection enabled during automatic play and rejects a late command from another game', async () => {
    reads.blocked = true;
    render();
    expect(control(review).props.disabled).toBeUndefined();
    reads.blocked = false;
    choices['world-market-bidding'] = { target: offer.target, asking: offer.fee };
    reads.detail = detail();
    render();
    client.state.view = { ...state.view!, world: { ...state.view!.world, id: 'another-world' } };
    await (submit().props.onClick as () => Promise<void>)();
    expect(client.command).not.toHaveBeenCalled();
  });
  it.each(['own', 'locked', 'stale', 'pending'] as const)(
    'guards %s approaches while preserving inspection',
    async (guard) => {
      choices['world-market-bidding'] = { target: offer.target, asking: offer.fee };
      reads.detail = detail();
      if (guard === 'own') {
        reads.detail.offer = { ...offer, own: true, available: false };
        reads.detail.buy.eligible = false;
      }
      if (guard === 'locked') reads.blocked = true;
      if (guard === 'stale') reads.detail.revision--;
      if (guard === 'pending')
        w.bids = [
          { direction: 'out', playerId: offer.player.id, status: 'pending' },
        ] as typeof w.bids;
      const markup = render();
      expect(submit().props.disabled).toBe(true);
      expect(markup).toContain('External Player');
      await (submit().props.onClick as () => Promise<void>)();
      expect(client.command).not.toHaveBeenCalled();
    },
  );
  it('keeps a running read snapshot inspectable after stop until refreshed conditions permit a bid', async () => {
    choices['world-market-bidding'] = { target: offer.target, asking: offer.fee };
    reads.detail = detail();
    reads.current = false;
    expect(render()).toContain('External Player');
    expect(submit().props.disabled).toBe(true);
    await (submit().props.onClick as () => Promise<void>)();
    expect(client.command).not.toHaveBeenCalled();
    reads.current = true;
    reads.detail = detail();
    reads.detail.buy.eligible = false;
    render();
    await (submit().props.onClick as () => Promise<void>)();
    expect(client.command).not.toHaveBeenCalled();
    reads.detail = detail();
    render();
    expect(submit().props.disabled).toBe(false);
    await (submit().props.onClick as () => Promise<void>)();
    expect(client.command).toHaveBeenCalledOnce();
  });
  it('cannot sign a free agent from a retained same-revision snapshot while stopped checks are pending', () => {
    choices['world-market-viewing'] = offer.target;
    reads.detail = { ...detail(), offer: { ...offer, freeAgent: true } };
    reads.current = false;
    const markup = render();
    expect(markup).toContain('External Player');
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>자유계약 영입<\/button>/);
    const card = elements(tree).find((node) => node.props.candidate)!;
    (card.props.onRecruit as (loan: boolean) => void)(false);
    expect(client.command).not.toHaveBeenCalled();
    reads.current = true;
    render();
    const refreshed = elements(tree).find((node) => node.props.candidate)!;
    (refreshed.props.onRecruit as (loan: boolean) => void)(false);
    expect(client.command).toHaveBeenCalledOnce();
  });
  it.each(['clockRunning', 'processing', 'error', 'critical', 'revision'] as const)(
    'rechecks live %s protection for bids and contracts after rendering an eligible preview',
    async (guard) => {
      choices['world-market-bidding'] = { target: offer.target, asking: offer.fee };
      reads.detail = detail();
      render();
      const bid = submit();
      choices['world-market-bidding'] = undefined;
      choices['world-market-viewing'] = offer.target;
      reads.detail = { ...detail(), offer: { ...offer, freeAgent: true } };
      render();
      const card = elements(tree).find((node) => node.props.candidate)!;
      if (guard === 'critical' || guard === 'revision') {
        client.state.view = {
          ...state.view!,
          world: {
            ...state.view!.world,
            ...(guard === 'critical'
              ? { critical: 'blocking-alert' }
              : { revision: w.revision + 1 }),
          },
        };
      } else if (guard === 'error') client.state.error = 'worker failed';
      else client.state[guard] = true;
      await (bid.props.onClick as () => Promise<void>)();
      (card.props.onRecruit as (loan: boolean) => void)(false);
      expect(client.command).not.toHaveBeenCalled();
    },
  );
});

let mountedRoot: Root | undefined;
afterEach(async () => {
  if (mountedRoot) await act(async () => mountedRoot?.unmount());
  mountedRoot = undefined;
  document.body.replaceChildren();
  useTaskMemory.setState({ world: undefined, values: {} });
  reads.mounted = false;
  reads.mountedPage = false;
  vi.unstubAllGlobals();
});

function MountedDesk(props: Parameters<typeof RecruitmentDesk>[0]) {
  tree = RecruitmentDesk(props);
  return tree;
}

/** Real detail hooks and task memory, controlled promises, synthetic data; no worker or progression. */
async function mountedBid(initial = structuredClone(w), start: 'bid' | 'detail' = 'bid') {
  reads.mounted = true;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let world = initial;
  const target = { ...offer.target, world: world.id };
  useTaskMemory.setState({
    world: world.id,
    values: {
      'market-step': 3,
      ...(start === 'detail'
        ? { 'world-market-viewing': target }
        : { 'world-market-bidding': { target, asking: '1000' } }),
    },
  });
  const requests: {
    target: typeof target;
    fee?: string;
    revision: number;
    resolve: (value: MarketDetail) => void;
    promise: Promise<MarketDetail>;
  }[] = [];
  const command = vi.fn(async () => ({ ok: true }));
  const mountedClient = {
    state: {
      ...initialClientState,
      busy: false,
      processing: false,
      clockRunning: false,
      view: { world, transfers: [] },
    },
    command,
    worldMarketDetail: vi.fn((readTarget: typeof target, fee?: string) => {
      let resolve!: (value: MarketDetail) => void;
      const promise = new Promise<MarketDetail>((done) => (resolve = done));
      requests.push({ target: readTarget, fee, revision: world.revision, resolve, promise });
      return promise;
    }),
  } as unknown as GameClient;
  const container = document.createElement('div');
  document.body.append(container);
  mountedRoot = createRoot(container);
  const draw = () =>
    mountedRoot!.render(
      createElement(MountedDesk, {
        state: mountedClient.state,
        client: mountedClient,
      }),
    );
  await act(async () => draw());
  const send = () =>
    [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('제안 보내기'),
    );
  const radios = () => [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  return {
    container,
    requests,
    command,
    target,
    send,
    radios,
    client: mountedClient,
    get world() {
      return world;
    },
    async resolve(
      index: number,
      asking: string,
      chance = 0.73,
      terms?: MarketDetail['bid']['terms'],
    ) {
      const request = requests[index]!;
      await act(async () => {
        request.resolve({
          ...detail(),
          world: request.target.world,
          revision: request.revision,
          offer: {
            ...offer,
            player: { ...offer.player, id: request.target.playerId },
            target: request.target,
            fee: asking,
          },
          buy: { ...preview, fee: asking },
          bid: { asking, chance, counter: 0.1, lines: [], ...(terms ? { terms } : {}) },
        });
        await request.promise;
        await Promise.resolve();
      });
    },
    async update(patch: Partial<World>) {
      world = { ...world, ...patch };
      mountedClient.state.view = {
        ...mountedClient.state.view!,
        world: projectWorldFacts(world),
      };
      await act(async () => draw());
    },
    async choose(index: number) {
      await act(async () => radios()[index]!.click());
    },
  };
}

describe('verified bid quote lifecycle', () => {
  it.each([
    { wage: 1, chance: '수락 가능성 40%' },
    { wage: 2, chance: '수락 가능성 90%' },
  ])(
    'keeps the detail wage of $wage times demand and resets the fee to asking',
    async ({ wage, chance }) => {
      const f = await mountedBid(w, 'detail');
      await f.resolve(0, offer.fee, 0.73, wageTerms);
      if (wage === 2) await f.choose(3);
      expect(f.container.textContent).toContain(chance);
      const bid = [...f.container.querySelectorAll('button')].find(
        (button) => button.textContent === '이적 제안',
      )!;
      await act(async () => bid.click());
      expect(f.requests[1]).toMatchObject({ target: f.target, fee: offer.fee });
      expect(f.send()?.disabled).toBe(true);
      await f.resolve(1, offer.fee, 0.73, wageTerms);
      expect(f.radios()[1]?.getAttribute('aria-checked')).toBe('true');
      const selected = f.container.querySelector(
        '[aria-label="연봉 제안"] [aria-checked="true"] b',
      );
      expect.soft(selected?.textContent).toBe(`요구의 ${wage * 100}%`);
      expect.soft(f.container.textContent).toContain(chance);
      await act(async () => f.send()!.click());
      expect(f.command).toHaveBeenCalledExactlyOnceWith(
        { type: 'bid', target: f.target, fee: offer.fee, wage },
        { background: true },
      );
    },
  );

  it.each(['player', 'game'])('starts a new %s at the default wage', async (change) => {
    const f = await mountedBid();
    await f.resolve(0, offer.fee, 0.73, wageTerms);
    await f.choose(7);
    expect(f.container.textContent).toContain('수락 가능성 90%');
    const cancel = [...f.container.querySelectorAll('button')].find(
      (button) => button.textContent === '취소',
    )!;
    await act(async () => cancel.click());
    const world = change === 'game' ? 'another-world' : f.world.id;
    const playerId = change === 'player' ? 'another-player' : f.target.playerId;
    const target = { ...f.target, world, playerId };
    reads.page = {
      ...reads.page!,
      world,
      items: [{ ...offer, target, player: { ...offer.player, id: playerId } }],
    };
    await f.update({ id: world });
    await act(async () => f.container.querySelector<HTMLElement>('[data-candidate-id]')!.click());
    expect(f.requests[1]?.target).toEqual(target);
    await f.resolve(1, offer.fee, 0.73, wageTerms);
    expect(f.radios()[0]?.getAttribute('aria-checked')).toBe('true');
    expect(f.container.textContent).toContain('수락 가능성 40%');
  });

  it.each(['2000', '500'])(
    'reprices a refreshed asking of %s at the same revision and preserves 130 percent',
    async (asking) => {
      const f = await mountedBid();
      expect(f.requests[0]?.fee).toBe('1300');
      expect(f.send()?.disabled).toBe(true);
      const revision = f.world.revision;
      await f.resolve(0, asking, 0.22);
      expect(f.send()?.disabled).toBe(true);
      const fee = ((BigInt(asking) * 130n) / 100n).toString();
      expect(f.requests[1]?.fee).toBe(fee);
      await f.resolve(1, asking);
      expect(f.world.revision).toBe(revision);
      expect(f.radios()[3]?.getAttribute('aria-checked')).toBe('true');
      expect(f.send()?.disabled).toBe(false);
      expect(f.send()?.querySelector('[data-money]')?.getAttribute('title')).toBe(
        money(fee, 'ENG', f.world.year),
      );
      expect(f.container.textContent).toContain('수락 73%');
      await act(async () => f.send()!.click());
      expect(f.command).toHaveBeenCalledExactlyOnceWith(
        { type: 'bid', target: f.target, fee },
        { background: true },
      );
      expect(f.requests).toHaveLength(2);
    },
  );

  it('keeps an unchanged quote current without a fee-refresh loop', async () => {
    const f = await mountedBid();
    await f.resolve(0, '1000');
    expect(f.send()?.disabled).toBe(false);
    await f.update({ revision: f.world.revision });
    expect(f.requests).toHaveLength(1);
    expect(f.send()?.querySelector('[data-money]')?.getAttribute('title')).toBe(
      money('1300', 'ENG', f.world.year),
    );
  });

  it('ignores an old fee reply and blocks submission until the latest percentage has odds', async () => {
    const f = await mountedBid();
    await f.resolve(0, '1000');
    const oldSend = submit().props.onClick as () => Promise<void>;
    await f.choose(0);
    expect(f.requests[1]?.fee).toBe('800');
    await f.choose(2);
    expect(f.send()?.disabled).toBe(true);
    await act(async () => oldSend());
    expect(f.command).not.toHaveBeenCalled();
    await f.resolve(1, '1000', 0.11);
    expect(f.requests[2]?.fee).toBe('1150');
    expect(f.send()?.disabled).toBe(true);
    expect(f.container.textContent).not.toContain('수락 11%');
    await f.resolve(2, '1000', 0.77);
    expect(f.send()?.disabled).toBe(false);
    expect(f.container.textContent).toContain('수락 77%');
    await act(async () => f.send()!.click());
    expect(f.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'bid', target: f.target, fee: '1150' },
      { background: true },
    );
  });

  it('rejects the old revision before accepting a refreshed asking and its exact-fee odds', async () => {
    const f = await mountedBid();
    await f.update({ revision: f.world.revision + 1 });
    await f.resolve(0, '500');
    expect(f.requests[1]?.revision).toBe(f.world.revision);
    expect(f.send()?.disabled).toBe(true);
    await f.resolve(1, '2000');
    expect(f.requests[2]?.fee).toBe('2600');
    await f.resolve(2, '2000', 0.66);
    expect(f.send()?.disabled).toBe(false);
    expect(f.container.textContent).toContain('수락 66%');
  });

  it('refreshes currency-era amounts without reinterpreting an old asking as the new fee', async () => {
    const initial = structuredClone(w);
    initial.year = 1990;
    initial.currency = 'ESP';
    initial.clubs.find((club) => club.id === initial.playerClub)!.country = 'ESP';
    const f = await mountedBid(initial);
    await f.resolve(0, '1000');
    expect(f.send()?.disabled).toBe(false);
    await f.update({ year: 2002, revision: f.world.revision + 1, currency: 'EUR', cash: '50000' });
    expect(f.send()?.disabled).toBe(true);
    expect(f.send()?.querySelector('[data-money]')).toBeNull();
    expect(f.container.textContent).toContain('External Player');
    expect(f.container.querySelector('[data-testid="candidate-source"] [data-money]')).toBeNull();
    await f.resolve(1, '600');
    expect(f.requests[2]?.fee).toBe('780');
    expect(f.send()?.disabled).toBe(true);
    const snapshot = structuredClone(f.world);
    await f.resolve(2, '600', 0.62);
    expect(f.send()?.querySelector('[data-money]')?.getAttribute('title')).toBe(
      money('780', 'ESP', 2002),
    );
    expect(
      f.container
        .querySelector('[data-testid="candidate-source"] [data-money]')
        ?.getAttribute('title'),
    ).toBe(money('600', 'ESP', 2002));
    expect(f.container.textContent).toContain('수락 62%');
    expect(f.world).toEqual(snapshot);
    await act(async () => f.send()!.click());
    expect(f.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'bid', target: f.target, fee: '780' },
      { background: true },
    );
  });

  it('offers the wage steps with each answer’s chance and factors and sends the picked step', async () => {
    const f = await mountedBid();
    const wouldStart = {
      factor: 'playingTime',
      delta: 0.4,
      message: 'market.terms.wouldStart' as const,
      params: {},
    };
    await f.resolve(0, '1000', 0.73, {
      demand: '100',
      steps: [
        { step: 1, wage: '100', chance: 0.55, lines: [wouldStart] },
        { step: 1.25, wage: '125', chance: 0.7, lines: [wouldStart] },
        { step: 1.5, wage: '150', chance: 0.8, lines: [wouldStart] },
        { step: 2, wage: '200', chance: 0.9, lines: [wouldStart] },
      ],
    });
    const wages = () => f.radios().slice(4);
    expect(wages()).toHaveLength(4);
    expect(wages()[0]?.getAttribute('aria-checked')).toBe('true');
    expect(f.container.textContent).toContain('수락 73% · 역제안 10%');
    expect(f.container.textContent).toContain('수락 가능성 55%');
    expect(f.container.querySelector('[data-testid="bid-player-factors"]')?.textContent).toBe(
      '우리 팀에서 주전으로 뛸 수 있음 — 유리',
    );
    expect(f.container.querySelector('[data-testid="bid-club-factors"]')?.textContent).toBe(
      '움직인 요인 없음',
    );
    await act(async () => wages()[2]!.click());
    expect(wages()[2]?.getAttribute('aria-checked')).toBe('true');
    expect(f.container.textContent).toContain('수락 가능성 80%');
    // The terms come with the quote: a wage step reads no new odds.
    expect(f.requests).toHaveLength(1);
    await act(async () => f.send()!.click());
    expect(f.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'bid', target: f.target, fee: '1300', wage: 1.5 },
      { background: true },
    );
  });

  it('keeps a closed bid closed when its old quote arrives', async () => {
    const f = await mountedBid();
    const cancel = [...f.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '취소',
    )!;
    await act(async () => cancel.click());
    await f.resolve(0, '2000');
    expect(f.send()).toBeUndefined();
    expect(f.command).not.toHaveBeenCalled();
    expect(f.requests).toHaveLength(1);
  });
});

/** Both real read hooks, retained inspection state and controlled replies across a currency boundary. */
async function mountedSnapshot(values: Record<string, unknown> = {}) {
  reads.mounted = true;
  reads.mountedPage = true;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let world = structuredClone(w);
  Object.assign(world, { year: 1998, revision: 10, currency: 'ESP' });
  world.clubs.find((c) => c.id === world.playerClub)!.country = 'ESP';
  const target = { ...offer.target, world: world.id };
  useTaskMemory.setState({
    world: world.id,
    values: { 'world-market-viewing': target, ...values },
  });
  const pages: { revision: number; resolve: (value: WorldMarketPage) => void }[] = [];
  const details: {
    target: typeof target;
    revision: number;
    resolve: (value: MarketDetail) => void;
  }[] = [];
  const mountedClient = {
    state: {
      ...initialClientState,
      busy: false,
      processing: false,
      clockRunning: true,
      view: { world, transfers: [] },
    },
    command: vi.fn(async () => ({ ok: true })),
    worldMarket: vi.fn(
      () =>
        new Promise<WorldMarketPage>((resolve) =>
          pages.push({ revision: world.revision, resolve }),
        ),
    ),
    worldMarketDetail: vi.fn(
      (target: typeof offer.target) =>
        new Promise<MarketDetail>((resolve) =>
          details.push({ target, revision: world.revision, resolve }),
        ),
    ),
  } as unknown as GameClient;
  const container = document.createElement('div');
  document.body.append(container);
  mountedRoot = createRoot(container);
  const draw = () =>
    mountedRoot!.render(
      createElement(MountedDesk, { state: mountedClient.state, client: mountedClient }),
    );
  await act(async () => draw());
  return {
    container,
    client: mountedClient,
    pages,
    details,
    target,
    get world() {
      return world;
    },
    async page(index = 0, revision = pages[index]!.revision) {
      await act(async () => {
        pages[index]!.resolve({
          world: world.id,
          revision,
          page: 0,
          pageSize: 50,
          total: 1,
          items: [{ ...offer, source: { ...offer.source!, country: 'ENG' }, target }],
        });
        await Promise.resolve();
      });
    },
    async detail(index = 0, revision = details[index]!.revision) {
      const request = details[index]!;
      await act(async () => {
        request.resolve({
          ...detail(),
          world: request.target.world,
          revision,
          offer: { ...offer, source: { ...offer.source!, country: 'ENG' }, target: request.target },
        });
        await Promise.resolve();
      });
    },
    async update(patch: Partial<World>, running = true) {
      world = { ...world, ...patch };
      mountedClient.state.view = {
        ...mountedClient.state.view!,
        world: projectWorldFacts(world),
      };
      mountedClient.state.clockRunning = running;
      await act(async () => draw());
    },
  };
}

describe('market snapshot denominations', () => {
  it('retains the captured fee denomination across the euro boundary without another running read', async () => {
    const f = await mountedSnapshot();
    await f.page();
    await f.detail();
    const row = () => f.container.querySelector('[data-candidate-id="external"]')!;
    expect(row().querySelector('[data-money]')!.getAttribute('title')).toBe(
      money('1000', 'ESP', 1998),
    );
    await f.update({ year: 1999, revision: 11, currency: 'EUR' });
    expect(row().querySelector('[data-money]')!.getAttribute('title')).toBe(
      money('1000', 'ESP', 1998),
    );
    expect(f.client.worldMarket).toHaveBeenCalledOnce();
    expect(f.client.worldMarketDetail).toHaveBeenCalledOnce();
  });
});

describe('market denomination presentation boundaries', () => {
  const candidate = (f: Awaited<ReturnType<typeof mountedSnapshot>>) =>
    f.container.querySelector('[data-testid="candidate-external"]')!;
  const titles = (node: Element) =>
    [...node.querySelectorAll('[data-money]')].map((n) => n.getAttribute('title'));
  const row = (node: Element, label: string) =>
    [...node.querySelectorAll('tr')].find(
      (tr) =>
        tr.querySelector('[data-side]') &&
        [...tr.querySelectorAll('th')].some((th) => th.textContent === label),
    )!;
  it('keeps retained source/card fee and wage in the captured unit and withholds stale financial projections', async () => {
    const f = await mountedSnapshot();
    await f.page();
    await f.detail();
    expect(titles(candidate(f))).toContain(money('1000', 'ESP', 1998));
    expect(candidate(f).querySelector('[data-testid="scout-verdict"]')).not.toBeNull();
    await f.update({ year: 1999, revision: 11, currency: 'EUR' });
    const card = candidate(f);
    expect(titles(card)).toEqual([
      money('1000', 'ESP', 1998),
      money('1000', 'ESP', 1998),
      money('100', 'ESP', 1998),
      money('200', 'ESP', 1998),
    ]);
    expect(card.textContent).toContain('확인 중');
    expect(card.querySelector('[data-testid="scout-verdict"]')).toBeNull();
    expect(titles(card)).not.toContain(money(preview.cashAfter, 'ESP', 1998));
    expect(f.client.worldMarket).toHaveBeenCalledOnce();
    expect(f.client.worldMarketDetail).toHaveBeenCalledOnce();
  });
  it('withholds an intermediate-revision reply without losing inspection identity or adding a running request', async () => {
    const f = await mountedSnapshot();
    await f.update({ year: 1999, revision: 12, currency: 'EUR' });
    await f.page(0, 11);
    await f.detail(0, 11);
    expect(f.container.textContent).toContain('External Player');
    expect(candidate(f).textContent).toContain('확인 중');
    expect(titles(candidate(f))).toEqual([]);
    const marketRow = f.container.querySelector('tr[data-candidate-id="external"]')!;
    expect(titles(marketRow)).toEqual([]);
    expect(useTaskMemory.getState().values['world-market-viewing']).toEqual(f.target);
    expect(f.client.worldMarket).toHaveBeenCalledOnce();
    expect(f.client.worldMarketDetail).toHaveBeenCalledOnce();
  });
  it('uses an identifiable current endpoint reply immediately with its actual current denomination', async () => {
    const f = await mountedSnapshot();
    await f.update({ year: 1999, revision: 12, currency: 'EUR' });
    await f.page(0, 12);
    await f.detail(0, 12);
    expect(titles(candidate(f))).toContain(money('1000', 'ESP', 1999));
    expect(titles(candidate(f))).not.toContain(money('1000', 'ESP', 1998));
    expect(f.client.worldMarket).toHaveBeenCalledOnce();
    expect(f.client.worldMarketDetail).toHaveBeenCalledOnce();
  });
  it('retains old money during stopped refresh and replaces it only with the accepted current read', async () => {
    const f = await mountedSnapshot();
    await f.page();
    await f.detail();
    await f.update({ year: 1999, revision: 11, currency: 'EUR' }, false);
    expect(titles(candidate(f))).toContain(money('200', 'ESP', 1998));
    expect(f.client.worldMarket).toHaveBeenCalledTimes(2);
    expect(f.client.worldMarketDetail).toHaveBeenCalledTimes(2);
    await f.page(1);
    await f.detail(1);
    expect(titles(candidate(f))).toContain(money('200', 'ESP', 1999));
    expect(titles(candidate(f))).not.toContain(money('200', 'ESP', 1998));
    expect(f.client.command).not.toHaveBeenCalled();
  });
  it('keeps current own-player wage separate and disables money winners across different known units', async () => {
    const f = await mountedSnapshot({
      'world-market-viewing': undefined,
      'market-own-compare': { target: offer.target },
    });
    await f.page();
    await f.detail();
    const players = f.world.players.map((p) => ({ ...p, wage: '300' }));
    await f.update({ year: 1999, revision: 11, currency: 'EUR', players });
    const wage = row(f.container, korean.messages['team.column.wage']);
    const left = wage.querySelector('[data-side="left"]')!,
      right = wage.querySelector('[data-side="right"]')!;
    expect(titles(left)).toEqual([money('200', 'ESP', 1998)]);
    expect(titles(right)).toEqual([money('300', 'ESP', 1999)]);
    expect(wage.querySelector('[data-better="true"]')).toBeNull();
    const after = row(f.container, korean.messages['copy.PlayerCompare.8933209ede']);
    expect(after.querySelector('[data-side="left"]')!.textContent).toContain('확인 중');
    const age = row(f.container, korean.messages['team.column.age']);
    expect(age.querySelector('[data-side="left"]')!.textContent).toContain(
      String(1999 - offer.player.born),
    );
  });
});

describe('retained comparison money and first-frame safety', () => {
  const moneyRow = (container: Element, label: string) =>
    [...container.querySelectorAll('tr')].find(
      (tr) =>
        tr.querySelector('[data-side]') &&
        [...tr.querySelectorAll('th')].some((th) => th.textContent === label),
    )!;
  it.each([11, 12])(
    'keeps independently captured comparison contexts for reply revision %s',
    async (revision) => {
      const f = await mountedSnapshot({
        'world-market-viewing': undefined,
        'world-market-comparison': [offer.target, { ...offer.target, playerId: 'second' }],
        'market-comparing': true,
      });
      await f.page();
      await f.detail(0);
      await f.update({ year: 1999, revision: 12, currency: 'EUR' });
      await f.detail(1, revision);
      const wage = moneyRow(f.container, korean.messages['team.column.wage']);
      expect(wage.querySelector('[data-side="left"] [data-money]')!.getAttribute('title')).toBe(
        money('200', 'ESP', 1998),
      );
      const right = wage.querySelector('[data-side="right"]')!;
      if (revision === 11) {
        expect(right.querySelector('[data-money]')).toBeNull();
        expect(right.textContent).toContain('확인 중');
      } else
        expect(right.querySelector('[data-money]')!.getAttribute('title')).toBe(
          money('200', 'ESP', 1999),
        );
      expect(wage.querySelector('[data-better="true"]')).toBeNull();
      const after = moneyRow(f.container, korean.messages['copy.PlayerCompare.8933209ede']);
      expect(after.querySelector('[data-side="left"] [data-money]')).toBeNull();
      expect(f.client.worldMarketDetail).toHaveBeenCalledTimes(2);
      expect(f.client.worldMarket).toHaveBeenCalledOnce();
    },
  );
  it('never installs a current-currency title for a retained old amount during render/effects', async () => {
    const f = await mountedSnapshot();
    await f.page();
    await f.detail();
    const observed: string[] = [];
    const collect = (records: MutationRecord[]) => {
      for (const record of records)
        if (record.attributeName === 'title' && record.oldValue) observed.push(record.oldValue);
      observed.push(
        ...[...f.container.querySelectorAll('[data-money]')].map(
          (node) => node.getAttribute('title') ?? '',
        ),
      );
    };
    const observer = new MutationObserver(collect);
    observer.observe(f.container, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['title'],
      childList: true,
    });
    await f.update({ year: 1999, revision: 11, currency: 'EUR' });
    await Promise.resolve();
    collect(observer.takeRecords());
    observer.disconnect();
    expect(observed).toContain(money('1000', 'ESP', 1998));
    expect(observed).not.toContain(money('1000', 'ESP', 1999));
    expect(observed).not.toContain(money('200', 'ESP', 1999));
  });
});

/** Two different players named the same. No stored target survives a move. */
async function openWatchlist() {
  const f = await mountedSnapshot({
    'world-market-viewing': undefined,
    'owner-watchlist': [
      { id: 'first', name: 'Same Name' },
      { id: 'second', name: 'Same Name' },
    ],
  });
  const moved = { ...f.world.clubs[1], id: 'new-club' };
  await f.update({ clubs: [...f.world.clubs, moved] }, false);
  const profile = vi.fn<GameClient['playerProfile']>();
  f.client.playerProfile = profile;
  const buttons = (title: string) =>
    [...f.container.querySelectorAll('button')].filter((button) => button.textContent === title);
  const trigger = buttons('관심 선수 (2)')[0];
  expect(trigger?.getAttribute('aria-haspopup')).toBe('dialog');
  await act(async () => trigger.click());
  const review = (index: number) => buttons('검토하기')[index];
  const remove = (index: number) => buttons('관심 해제')[index];
  const name = (index: number) =>
    f.container.querySelectorAll<HTMLButtonElement>('[aria-label="Same Name 선수 기록"]')[index];
  return { ...f, profile, review, remove, name };
}

describe('owner watchlist', () => {
  it('looks up only the chosen identity and opens a review with the current employer', async () => {
    const f = await openWatchlist();
    expect(f.profile).not.toHaveBeenCalled();
    expect(f.details).toHaveLength(0);
    expect(f.container.querySelectorAll('[aria-label="Same Name 선수 기록"]')).toHaveLength(2);
    f.profile.mockResolvedValueOnce({
      kind: 'retired',
      player: { ...offer.player, name: 'Same Name', id: 'first' },
      lines: [],
    });
    await act(async () => f.review(0).click());
    expect(f.container.textContent).toContain('은퇴');
    expect(f.details).toHaveLength(0);
    f.profile.mockResolvedValue({
      kind: 'squad',
      player: { ...offer.player, name: 'Same Name', id: 'second' },
      club: 'new-club',
      lines: [],
    });
    await act(async () => f.review(1).click());
    expect(f.profile.mock.calls).toEqual([['first'], ['second']]);
    expect(f.details.map(({ target }) => target)).toEqual([
      { kind: 'club', world: w.id, clubId: 'new-club', playerId: 'second' },
    ]);
    expect(f.client.command).not.toHaveBeenCalled();
  });
});

describe('reviewing a changing watchlist', () => {
  const free = (id: string): PlayerProfileRead => ({
    player: { ...offer.player, id },
    kind: 'free',
    lines: [],
  });
  const delayed = (f: Awaited<ReturnType<typeof openWatchlist>>) => {
    let resolve!: (profile: PlayerProfileRead) => void;
    f.profile.mockReturnValueOnce(
      new Promise((answer) => {
        resolve = answer;
      }),
    );
    return resolve;
  };
  it('keeps an unretained player inline after season close and opens a retained namesake', async () => {
    const f = await openWatchlist();
    const before = usePlayerDetail.getState().opened;
    f.profile
      .mockRejectedValueOnce(new Error('no retained record'))
      .mockResolvedValueOnce(free('second'))
      .mockResolvedValueOnce({ ...free('second'), kind: 'retired', club: 'new-club' });
    for (let attempt = 0; attempt < 2; attempt++) {
      await act(async () => f.name(0).click());
      expect(usePlayerDetail.getState().opened).toBe(before);
      expect(f.name(0).closest('li')?.querySelector('[role="status"]')?.textContent).toBe(
        '선수 정보 없음',
      );
      expect(f.remove(0).disabled).toBe(false);
    }
    await act(async () => f.remove(0).click());
    expect(f.profile.mock.calls).toEqual([['first'], ['first']]);
    await act(async () => f.name(0).click());
    expect(f.profile.mock.calls).toEqual([['first'], ['first'], ['second']]);
    expect(usePlayerDetail.getState()).toMatchObject({
      id: 'second',
      club: 'new-club',
      opened: before + 1,
    });
    await act(async () => usePlayerDetail.getState().close());
    expect(f.name(0)).toBeDefined();
    expect(f.details).toHaveLength(0);
    expect(f.client.command).not.toHaveBeenCalled();
  });

  it('inspects only the last chosen name during automatic play while recruitment stays locked', async () => {
    const f = await openWatchlist();
    const before = usePlayerDetail.getState().opened;
    reads.blocked = true;
    await f.update({}, true);
    const earlier = delayed(f);
    await act(async () => f.name(0).click());
    f.profile.mockResolvedValueOnce(free('second'));
    await act(async () => f.name(1).click());
    expect(usePlayerDetail.getState()).toMatchObject({ id: 'second', opened: before + 1 });
    await act(async () => usePlayerDetail.getState().close());
    await act(async () => earlier(free('first')));
    expect(usePlayerDetail.getState().opened).toBe(before + 1);
    expect(usePlayerDetail.getState().id).toBeUndefined();
    expect(f.review(0).disabled).toBe(true);
    expect(f.details).toHaveLength(0);
    expect(f.client.command).not.toHaveBeenCalled();
  });

  it('supersedes an earlier review and routes a free agent to the normal offer detail', async () => {
    const f = await openWatchlist();
    const resolve = delayed(f);
    await act(async () => f.review(0).click());
    expect(f.review(0).disabled).toBe(true);
    f.profile.mockResolvedValue(free('second'));
    await act(async () => f.review(1).click());
    await act(async () => resolve(free('first')));
    expect(f.details.map(({ target }) => target)).toEqual([
      { world: w.id, kind: 'offer', playerId: 'second' },
    ]);
    expect(f.client.command).not.toHaveBeenCalled();
  });

  it('retains removal when the player joined us, retired, cannot be resolved or the read failed', async () => {
    const f = await openWatchlist();
    f.profile
      .mockResolvedValueOnce({ ...free('first'), kind: 'own', club: w.playerClub })
      .mockResolvedValueOnce({ ...free('first'), kind: 'retired' })
      .mockResolvedValueOnce(free('other'))
      .mockRejectedValueOnce(new Error('offline'));
    for (const reason of [
      '재영입할 수 없어요',
      '은퇴',
      '영입 정보를 확인할 수 없어요',
      '영입 정보를 확인할 수 없어요',
    ]) {
      await act(async () => f.review(0).click());
      expect(f.container.textContent).toContain(reason);
      expect(f.remove(0).disabled).toBe(false);
      expect(f.details).toHaveLength(0);
    }
    await act(async () => f.remove(0).click());
    expect(useTaskMemory.getState().values['owner-watchlist']).toEqual([
      { id: 'second', name: 'Same Name' },
    ]);
    await act(async () => f.remove(0).click());
    expect(f.container.textContent).toContain('선수 이름을 누르고');
    expect(f.container.textContent).toContain('관심 선수 (0)');
    expect(f.client.command).not.toHaveBeenCalled();
  });

  it('keeps the list in the senior market, independent of the two-player comparison', () => {
    choices['world-market-comparison'] = [offer.target, { ...offer.target, playerId: 'other' }];
    expect(render()).toContain('관심 선수 (0)');
    expect(control('선택한 2명 비교').props.disabled).toBe(false);
    expect(
      renderToStaticMarkup(createElement(RecruitmentDesk, { state, client, youth: true })),
    ).not.toContain('관심 선수');
  });

  describe.each(['review', 'name'] as const)('%s lookup', (action) => {
    it.each(['removal', 'revision', 'world', 'play', 'player sheet'] as const)(
      'discards a profile returned after %s',
      async (change) => {
        const f = await openWatchlist();
        const resolve = delayed(f);
        await act(async () => f[action](0).click());
        if (change === 'removal') await act(async () => f.remove(0).click());
        if (change === 'revision') await f.update({ revision: f.world.revision + 1 }, false);
        if (change === 'world') await f.update({ id: 'other-world' }, false);
        if (change === 'play') {
          reads.blocked = true;
          await f.update({}, true);
          expect(f.review(1).disabled).toBe(true);
          await act(async () => f.review(1).click());
          expect(f.profile).toHaveBeenCalledTimes(1);
        }
        if (change === 'player sheet') {
          f.profile.mockResolvedValueOnce(free('first'));
          await act(async () => f.name(0).click());
          expect(usePlayerDetail.getState().id).toBe('first');
          await act(async () => usePlayerDetail.getState().close());
        }
        await act(async () => resolve(free('first')));
        expect(usePlayerDetail.getState().id).toBeUndefined();
        expect(f.details).toHaveLength(0);
        expect(f.client.command).not.toHaveBeenCalled();
      },
    );
  });
});
