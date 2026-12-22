// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type {
  Fixture,
  Score,
  TableRow,
  World,
} from '../../../../../../packages/contracts/src/types';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import { RoundResults } from './LeagueInsights';

const ids = ['a', 'b', 'c', 'd'];
const fixture = (round: number, home: string, away: string, score?: Score): Fixture =>
  Object.freeze({
    id: [round, home, away].join('-'),
    year: 1992,
    round,
    kind: 'league',
    home,
    away,
    country: 'ENG',
    groupKey: 'ENG:1:0',
    score: score && Object.freeze(score),
  });

function row(won: number, drawn: number, gf: number, ga: number, deducted?: number): TableRow {
  return Object.freeze({
    played: 6,
    won,
    drawn,
    lost: 6 - won - drawn,
    gf,
    ga,
    points: won * 3 + drawn,
    ...(deducted && { deducted, deductionReason: 'administration' as const }),
  });
}

// Four synthetic clubs contest two automatic promotion places. Our team starts third on net points.
const world = Object.freeze({
  id: 'race',
  seed: 'sample',
  year: 1992,
  playerClub: 'b',
  clubs: ids.map((id) => ({ id, name: id.toUpperCase(), country: 'ENG', tier: 1, group: 0 })),
  fixtures: Object.freeze([
    fixture(6, 'a', 'b', { home: 2, away: 1 }),
    fixture(10, 'a', 'd'),
    fixture(8, 'c', 'a'),
    fixture(8, 'b', 'd'),
  ]),
  tables: Object.freeze({
    a: row(3, 1, 6, 1),
    b: row(3, 1, 4, 2, 3),
    c: row(2, 2, 4, 3),
    d: row(1, 2, 1, 6),
  }),
}) as unknown as World;

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  setTextLocale();
  vi.unstubAllGlobals();
});
const render = (w = world, members = ids) =>
  act(async () => root.render(createElement(RoundResults, { w, ids: members })));
const action = (label: string) =>
  [...container.querySelectorAll('button')].find(
    (button) => button.getAttribute('aria-label') === label || button.textContent === label,
  );
async function choose(label: string) {
  const button = action(label);
  expect(button, label).toBeDefined();
  await act(async () => button!.click());
}
const actual = () => container.querySelector('[aria-label="리그 라운드 결과"]')!;
const summary = () => container.querySelector('[role="status"]')!.textContent;

it('tries the next unsettled round independently of the real round selector and score', async () => {
  await render();
  expect(actual().textContent).toContain('2 – 1');
  expect(container.querySelector('[role="status"]')).toBeNull();
  await choose('2라운드 경우의 수');
  expect(summary()).toContain('현재 순위');
  expect(summary()).toContain('가상 순위');
  expect(summary()).toContain('3위 · 7점');
  expect(container.querySelectorAll('button[aria-label$="가상 득점 추가"]')).toHaveLength(4);
  await choose('B 가상 득점 추가');
  expect(summary()).toContain('2위 · 10점');
  expect(summary()).toContain('자동 승격권');
  await choose('C 가상 득점 추가');
  expect(summary()).toContain('3위 · 10점');
  expect(summary()).toContain('승격 플레이오프권');
  expect(action('C 팀 정보')?.closest('li')?.textContent).toContain('1위 · 11점');
  expect(actual().textContent).toContain('2 – 1');
  await choose('다음 라운드');
  expect(actual().querySelectorAll('li')).toHaveLength(2);
  expect(actual().textContent).not.toContain('1 – 0');
  expect(summary()).toContain('3위 · 10점');
  await choose('이전 라운드');
  expect(actual().textContent).toContain('2 – 1');
});

it('keeps an explicit goalless draw distinct from an untouched game and can clear one or all', async () => {
  await render();
  await choose('2라운드 경우의 수');
  const start = summary();
  expect(action('모두 지우기')?.disabled).toBe(true);
  expect(action('B 가상 득점 차감')?.disabled).toBe(true);
  await choose('B 대 D 가상 점수를 0–0으로 설정');
  expect(summary()).toContain('2위 · 8점');
  await choose('D 가상 득점 추가');
  expect(summary()).toContain('4위 · 7점');
  await choose('D 가상 득점 차감');
  expect(summary()).toContain('2위 · 8점');
  expect(action('D 가상 득점 차감')?.disabled).toBe(true);
  await choose('C 가상 득점 추가');
  await choose('B 대 D 가상 점수 지우기');
  expect(summary()).toEqual(start);
  expect(action('C 팀 정보')?.closest('li')?.textContent).toContain('1위 · 11점');
  await choose('B 가상 득점 추가');
  await choose('모두 지우기');
  expect(summary()).toEqual(start);
  expect(action('C 팀 정보')?.closest('li')?.textContent).toContain('2위 · 8점');
  expect(action('모두 지우기')?.disabled).toBe(true);
});

it('breaks equal points by goal difference, goals scored, then ID', async () => {
  await render();
  await choose('2라운드 경우의 수');
  await choose('B 가상 득점 추가');
  // B and A have 10 points. B at +3 trails A at +5.
  expect(summary()).toContain('2위 · 10점');
  await choose('C 가상 득점 추가');
  await choose('B 가상 득점 추가');
  // C now leads. A and B both have +4 with 6 scored, so A precedes B.
  expect(summary()).toContain('3위 · 10점');
  await choose('B 가상 득점 추가');
  expect(summary()).toContain('2위 · 10점');
  await choose('D 가상 득점 추가');
  // Still +4 each, but now B has 7 goals.
  expect(summary()).toContain('2위 · 10점');
});

it('leaves settled matches and byes read-only while rivals can still overtake us', async () => {
  const bye = { ...world.clubs[0], id: 'e', name: 'E' };
  await render(
    {
      ...world,
      playerClub: bye.id,
      clubs: [...world.clubs, bye],
      tables: { ...world.tables, e: row(3, 0, 3, 2) },
      fixtures: [fixture(8, 'b', 'd', { home: 3, away: 0 }), fixture(8, 'c', 'a')],
    },
    [...ids, bye.id],
  );
  await choose('1라운드 경우의 수');
  expect(summary()).toContain('2위 · 9점');
  expect(container.textContent).toContain('실제 결과 3–0');
  expect(action('B 팀 정보')?.closest('li')?.textContent).toContain('4위 · 7점');
  expect(action('E 팀 정보')?.closest('li')?.textContent).toContain('경기 없음');
  for (const club of ['B', 'D', 'E']) expect(action(club + ' 가상 득점 추가')).toBeUndefined();
  await choose('C 가상 득점 추가');
  expect(summary()).toContain('3위 · 9점');
});

it('uses relegation places in the top flight, net negative points and unranked opening-day clubs', async () => {
  const top = { ...world, clubs: world.clubs.map((club) => ({ ...club, tier: 0 })) };
  await render({ ...top, tables: { ...world.tables, b: row(3, 1, 4, 2, 12) } });
  await choose('2라운드 경우의 수');
  expect(summary()).toContain('4위 · -2점');
  expect(summary()).toContain('강등 위험권');
  const unplayed = { ...row(0, 0, 0, 0), played: 0, lost: 0 };
  await render({
    ...top,
    fixtures: [fixture(1, 'd', 'b'), fixture(1, 'c', 'a')],
    tables: Object.fromEntries(ids.map((id) => [id, unplayed])),
  });
  expect(summary()).toContain('순위 미정 · 0점');
  expect(summary()).not.toContain('강등 위험권');
  await choose('B 가상 득점 추가');
  expect(summary()).toContain('1위 · 3점');
});

it('preserves a draft when collapsed, refreshed with equivalent facts or relocalized', async () => {
  await render();
  await choose('2라운드 경우의 수');
  await choose('B 가상 득점 추가');
  await choose('2라운드 경우의 수');
  expect(container.querySelector('[role="status"]')).toBeNull();
  await render(structuredClone(world));
  await choose('2라운드 경우의 수');
  expect(summary()).toContain('2위 · 10점');
  const en = createLoadedLocale(
    validateRegistry(registry, 'locale'),
    english as LocalePack,
    korean as LocalePack,
  );
  await act(async () => setTextLocale(en));
  expect(summary()).toContain('Projected position');
  expect(summary()).toContain('Position 2 · 10 pts');
  await choose('Clear the score for B vs D in this scenario');
  expect(summary()).not.toContain('10 pts');
});

it.each([
  ['another world', { ...world, id: 'another' }],
  [
    'a new season',
    { ...world, year: 1993, fixtures: world.fixtures.map((f) => ({ ...f, year: 1993 })) },
  ],
  ['another group', { ...world, clubs: world.clubs.map((c) => ({ ...c, group: 1 })) }],
  ['a deduction', { ...world, tables: { ...world.tables, b: row(3, 1, 4, 2, 4) } }],
  [
    'a new fixture ID',
    { ...world, fixtures: world.fixtures.map((f, i) => (i === 2 ? { ...f, id: 'new' } : f)) },
  ],
  [
    'a settled rival game',
    {
      ...world,
      fixtures: world.fixtures.map((f, i) => (i === 2 ? { ...f, score: { home: 0, away: 1 } } : f)),
    },
  ],
] as const)('discards scores on %s', async (_reason, fresh) => {
  await render();
  await choose('2라운드 경우의 수');
  await choose('B 가상 득점 추가');
  expect(action('모두 지우기')?.disabled).toBe(false);
  await render(fresh);
  expect(action('모두 지우기')?.disabled).toBe(true);
  expect(summary()).not.toContain('2위 · 10점');
});

it('withholds scenarios without a complete table, a valid pending round or our division', async () => {
  await render({ ...world, tables: { a: world.tables.a } });
  expect(container.textContent).not.toContain('경우의 수');
  await render({ ...world, fixtures: [world.fixtures[0]] });
  expect(container.textContent).not.toContain('경우의 수');
  await render({ ...world, fixtures: [fixture(8, 'b', 'c'), fixture(8, 'd', 'b')] });
  expect(container.textContent).not.toContain('경우의 수');
  await render(
    {
      ...world,
      clubs: world.clubs.map((club) => (club.id === 'b' ? { ...club, tier: 0 } : club)),
    },
    ['a', 'c', 'd'],
  );
  expect(actual().textContent).toContain('경기');
  expect(container.textContent).not.toContain('경우의 수');
});
