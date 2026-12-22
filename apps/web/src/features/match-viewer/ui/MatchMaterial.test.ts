// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
import { MATERIAL_LAYOUT, REPORT_SLOTS } from '../../../../../../packages/engine/src/material';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { setLocaleFormatters } from '../../../presentation/format';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import german from '../../../../public/presentation/locales/de-DE.json';
import { MatchMaterial } from './MatchMaterial';

const ko = createLoadedLocale(
  validateRegistry(registry, 'locale'),
  korean as LocalePack,
  korean as LocalePack,
);
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setTextLocale(ko);
  setLocaleFormatters(ko.formatters);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  setTextLocale();
  setLocaleFormatters();
  vi.unstubAllGlobals();
});
describe('tactical report (→WEB-84/90)', () => {
  // Synthetic saved away match. The opposition did not enter the final third.
  const w = { year: 1950, playerClub: 'A', players: [] } as unknown as World;
  const report = new Array<number>(2 * MATERIAL_LAYOUT.report).fill(0);
  const own = MATERIAL_LAYOUT.report;
  report[own + REPORT_SLOTS.finalThirdEntries + 3] = 12;
  report[own + REPORT_SLOTS.finalThirdEntries + 2] = 4;
  report[own + REPORT_SLOTS.boxEntries + 3] = 5;
  report[own + REPORT_SLOTS.aerialsWon] = 3;
  report[own + REPORT_SLOTS.aerials] = 7;
  report[own + REPORT_SLOTS.tacklesWon] = 4;
  report[own + REPORT_SLOTS.tackles] = 6;
  const record = {
    year: 1950,
    home: 'H',
    away: 'A',
    players: [],
    material: { shots: [0, 3, 800, 200, 5, 3, 0], report },
  } as unknown as MatchRecord;
  const select = (pack: LocalePack) =>
    act(async () => {
      const locale = createLoadedLocale(
        validateRegistry(registry, 'locale'),
        pack,
        korean as LocalePack,
      );
      setLocaleFormatters(locale.formatters);
      setTextLocale(locale);
    });
  const tap = (node: Element) =>
    act(async () => {
      node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  const render = () => act(async () => root.render(createElement(MatchMaterial, { record, w })));
  const open = () => tap(container.querySelectorAll('[role="tab"]')[1]);
  const lines = () =>
    [...container.querySelectorAll('[role="tabpanel"] > ul li')].map((line) => line.textContent);
  const pitch = () => container.querySelector('[data-testid="material-pitch"]')!;
  const lane = () => pitch().querySelectorAll('g[data-label]')[3];
  const selection = () => container.querySelector('figcaption')!.textContent;
  const teams = () => container.querySelectorAll('button[aria-pressed]');

  it('names all five lanes and keeps the most used one, counts and duel ratios in sentence order', async () => {
    const before = structuredClone(record);
    await select(english as LocalePack);
    await render();
    await open();
    expect(lines()).toEqual([
      'Right half-space was the most common route into the final third (12)',
      'There were 16 final-third entries in all',
      'Right half-space was the most common route into the box (5 of 5)',
      'No shots came from set pieces',
      'Duels won · Aerial duel 3/7 · Tackles 4/6',
    ]);
    expect(pitch().getAttribute('aria-label')).toBe(
      'Final-third entries by lane: Left flank 0, Left half-space 0, Centre 4, Right half-space 12, Right flank 0',
    );
    expect(record).toEqual(before);
  });

  it('keeps the selected lane current across languages and both teams', async () => {
    await render();
    await open();
    await tap(lane().querySelector('rect')!);
    expect(selection()).toBe('오른쪽 하프스페이스 · 파이널 서드 진입 12번 · 박스 진입 5번');
    expect(lines()[0]).toBe('오른쪽 하프스페이스로 12번 진입했어요');
    expect(pitch().getAttribute('aria-label')).toBe(
      '레인별 파이널 서드 진입: 왼쪽 측면 0, 왼쪽 하프스페이스 0, 중앙 4, 오른쪽 하프스페이스 12, 오른쪽 측면 0',
    );
    const dimensions = () =>
      ['x', 'y', 'width', 'height'].map((attr) => lane().querySelector('rect')!.getAttribute(attr));
    const original = dimensions();
    await select(german as LocalePack);
    expect(lines()).toEqual([
      'Die meisten Vorstöße ins letzte Drittel kamen aus der Zone „Rechter Halbraum“ (12)',
      '16 Einläufe ins letzte Drittel insgesamt',
      'Der häufigste Weg in den Strafraum führte über die Zone „Rechter Halbraum“ (5 von 5)',
      'Aus Standardsituationen gab es keine Schüsse',
      'Gewonnene Zweikämpfe · Luftduell 3/7 · Tacklings 4/6',
    ]);
    expect(pitch().getAttribute('aria-label')).toBe(
      'Einläufe ins letzte Drittel nach Bahn: Linke Außenbahn 0, Linker Halbraum 0, Mitte 4, Rechter Halbraum 12, Rechte Außenbahn 0',
    );
    expect(selection()).toBe('Rechter Halbraum · 12× ins letzte Drittel · 5× in den Strafraum');
    expect(dimensions()).toEqual(original);
    await tap(teams()[1]);
    expect(selection()).toBe('Rechter Halbraum · 0× ins letzte Drittel · 0× in den Strafraum');
    expect(lines()).toEqual([
      'Es gab keine Szenen im letzten Drittel.',
      'Aus Standardsituationen gab es keine Schüsse',
    ]);
    await select(english as LocalePack);
    expect(teams()[1].getAttribute('aria-pressed')).toBe('true');
    expect(lines()).toEqual([
      'There were no entries into the final third',
      'No shots came from set pieces',
    ]);
    expect(selection()).toBe('Right half-space · 0 final-third entries · 0 box entries');
    expect(pitch().getAttribute('aria-label')).toContain('Centre 0, Right half-space 0');
    await tap(teams()[0]);
    expect(selection()).toBe('Right half-space · 12 final-third entries · 5 box entries');
    expect(lane().querySelector('title')!.textContent).toBe(selection());
    expect(dimensions()).toEqual(original);
  });

  it('still describes an unindexed shot on tap', async () => {
    await render();
    const shot = pitch().querySelector('[data-testid="shot-dot"]')!;
    await tap(shot);
    expect(selection()).toBe('상대 선수 · 왼쪽 하프스페이스 박스 앞 · xG 0.05 · 빗나감');
  });
});

describe('missing post-match material', () => {
  it('shows why current-season and earlier-season maps are unavailable without a false touch caption', async () => {
    const currentWorld = { year: 1950 } as World;
    const unwatched = { year: 1950 } as MatchRecord;
    await act(async () =>
      root.render(createElement(MatchMaterial, { record: unwatched, w: currentWorld })),
    );
    expect(container.textContent).toContain('이 경기는 관전하지 않아 지도가 없어요.');
    expect(container.textContent).not.toContain('최다 터치');

    const older = { ...unwatched, year: 1949 };
    await act(async () =>
      root.render(createElement(MatchMaterial, { record: older, w: currentWorld })),
    );
    expect(container.textContent).toContain('경기 지도는 시즌이 끝나면 보관하지 않아요.');
  });
});

describe('watched match shot map (→WEB-84/90)', () => {
  // Synthetic saved away match. Only our player line remains, with a name identical to a label.
  const w = { year: 1950, playerClub: 'A', players: [{ id: 'p1', name: '리그' }] } as World;
  const record = {
    id: 'm',
    year: 1950,
    home: 'H',
    away: 'A',
    players: [{ id: 'p1', metrics: [] }],
    lineCounts: [0, 1],
    material: {
      shots: [1, 0, 950, 340, 45, 0, 1, 0, 3, 800, 200, 5, 3, 0],
      report: new Array<number>(60).fill(0),
    },
  } as unknown as MatchRecord;
  const en = createLoadedLocale(
    validateRegistry(registry, 'locale'),
    english as LocalePack,
    korean as LocalePack,
  );
  const de = createLoadedLocale(
    validateRegistry(registry, 'locale'),
    german as LocalePack,
    korean as LocalePack,
  );
  const select = (locale: typeof ko) =>
    act(async () => {
      setLocaleFormatters(locale.formatters);
      setTextLocale(locale);
    });
  const show = () => act(async () => root.render(createElement(MatchMaterial, { w, record })));
  const tap = (element: Element) =>
    act(async () => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 95, clientY: 50 }));
    });
  const note = () => container.querySelector('figcaption')!.textContent;
  const pitch = () => container.querySelector<SVGSVGElement>('[data-testid="material-pitch"]')!;
  const marks = () => pitch().querySelectorAll('[data-testid="shot-dot"]');
  const englishGoal = '리그 · Near the penalty spot · xG 0.45 · Goal · Header';
  const germanGoal = '리그 · In Höhe des Elfmeterpunkts · xG 0,45 · Tore · Kopfball';

  it('updates the selected header and its tooltip on a locale switch without moving either shot', async () => {
    await show();
    const [miss, goal] = marks();
    expect(miss.tagName).toBe('circle');
    expect(goal.tagName).toBe('path');
    const path = goal.getAttribute('d');
    const coordinates = ['cx', 'cy', 'r'].map((name) => miss.getAttribute(name));
    await tap(goal.querySelector('title')!);
    expect(note()).toBe('리그 · 페널티 스폿 부근 · xG 0.45 · 골 · 헤더');
    await select(en);
    expect(goal.querySelector('title')!.textContent).toBe(englishGoal);
    expect(note()).toBe(englishGoal);
    await select(de);
    expect(goal.querySelector('title')!.textContent).toBe(germanGoal);
    expect(note()).toBe(germanGoal);
    expect(marks()[1].getAttribute('d')).toBe(path);
    expect(['cx', 'cy', 'r'].map((name) => marks()[0].getAttribute(name))).toEqual(coordinates);
    await tap(miss);
    expect(note()).toBe('Gegner · Linker Halbraum · Vor dem Strafraum · xG 0,05 · Verfehlt');
    await select(en);
    expect(note()).toBe('Opponent · Left half-space · Edge of the box · xG 0.05 · Off target');
    expect(miss.querySelector('title')!.textContent).toBe(note());
  });

  it('uses the same two decimal places for shot titles, the legend and the pitch label', async () => {
    await select(de);
    await show();
    expect(marks()[1].querySelector('title')!.textContent).toBe(germanGoal);
    for (const total of ['Schüsse 1 · Tore 1 · xG 0,45', 'Schüsse 1 · Tore 0 · xG 0,05']) {
      expect(pitch().getAttribute('aria-label')).toContain(total);
      expect(container.querySelector('figure ul')!.textContent).toContain(total);
    }
  });

  it('keeps trailing zeroes and a localized fallback when the shooter is no longer known', async () => {
    await select(de);
    const blocked = {
      ...record,
      material: { ...record.material!, shots: [1, 0, 950, 340, 50, 2, 0] },
    };
    await act(async () =>
      root.render(createElement(MatchMaterial, { record: blocked, w: { ...w, players: [] } })),
    );
    await tap(marks()[0]);
    expect(note()).toBe('unser Spieler · In Höhe des Elfmeterpunkts · xG 0,50 · Geblockt');
    expect(pitch().getAttribute('aria-label')).toContain('Schüsse 1 · Tore 0 · xG 0,50');
    expect(container.querySelector('figure ul')!.textContent).toContain(
      'Schüsse 0 · Tore 0 · xG 0,00',
    );
  });

  it('retains the pitch cell and tactical bar interactions', async () => {
    await show();
    await tap(marks()[1]);
    vi.spyOn(pitch(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 190, 100));
    await tap(pitch());
    expect(note()).toBe('중앙 상대 진영 중원');
    await tap(container.querySelectorAll('[role="tab"]')[1]);
    const bar = pitch().querySelector('g[data-label]')!;
    await tap(bar.querySelector('rect')!);
    expect(note()).toBe('왼쪽 측면 · 파이널 서드 진입 0번 · 박스 진입 0번');
  });
});

describe('shot quiz (→SHOT)', () => {
  const w = { id: 'career', year: 1961, playerClub: 'A', players: [] } as unknown as World;
  // Synthetic watched game. The header went wide, the more difficult shot went in.
  const miss = [1, 0, 973, 340, 73, 3, 1];
  const goal = [0, 2, 790, 190, 8, 0, 0];
  const match = (shots: number[], id = 'cup') =>
    ({
      id,
      year: w.year,
      home: 'H',
      away: 'A',
      players: [],
      material: { shots, report: new Array<number>(MATERIAL_LAYOUT.report * 2).fill(0) },
    }) as unknown as MatchRecord;
  const render = (record: MatchRecord) =>
    act(async () => root.render(createElement(MatchMaterial, { w, record })));
  const click = (element: Element) =>
    act(async () => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  const tabs = () => [...container.querySelectorAll('[role="tab"]')];
  const answers = () => [
    ...container.querySelectorAll<HTMLButtonElement>('[role="tabpanel"] button[aria-pressed]'),
  ];
  const more = () =>
    container.querySelector<HTMLButtonElement>('[role="tabpanel"] button:not([aria-pressed])')!;
  const panel = () => container.querySelector('[role="tabpanel"]')!;
  const chooseLocale = async (pack: LocalePack) => {
    const locale = createLoadedLocale(
      validateRegistry(registry, 'locale'),
      pack,
      korean as LocalePack,
    );
    await act(async () => {
      setLocaleFormatters(locale.formatters);
      setTextLocale(locale);
    });
  };

  it('offers a neutral question, then rewards the high-xG miss over the low-xG goal', async () => {
    const record = match([...miss, ...goal]);
    const before = structuredClone(record);
    await render(record);
    expect(tabs().map((tab) => tab.textContent)).toEqual(['슛 지도', '전술 해설', '슛 퀴즈']);
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    await click(tabs()[2]);
    expect(answers()).toHaveLength(2);
    expect(panel().querySelector('[role="group"]')!.getAttribute('aria-labelledby')).toBe(
      panel().querySelector('h4')!.id,
    );
    expect(panel().querySelector('h4')!.textContent).toContain('기대 득점');
    const header = answers().find((button) => button.textContent!.includes('헤더'))!;
    const foot = answers().find((button) => button !== header)!;
    expect(header.textContent).toContain('7.7m');
    expect(foot.textContent).toContain('발 슛');
    const markers = [...panel().querySelectorAll('g[data-mark]')];
    expect(markers).toHaveLength(2);
    expect(markers[0].querySelector('circle')!.getAttribute('r')).toEqual(
      markers[1].querySelector('circle')!.getAttribute('r'),
    );
    const title = markers[0].querySelector('title')!;
    await click(title);
    expect(panel().querySelector('figcaption')!.textContent).toBe(title.textContent);
    expect(panel().innerHTML).not.toMatch(/0\.73|0\.08|빗나감|골!|· 골(?!문)/);
    await chooseLocale(english as LocalePack);
    expect(title.textContent).toContain(answers()[0] === header ? 'Header' : 'Foot');
    expect(panel().querySelector('figcaption')!.textContent).toBe(title.textContent);
    expect(panel().innerHTML).not.toMatch(/0\.73|0\.08|Off target|Goal/);
    await click(header);
    expect(panel().textContent).toContain('Correct!');
    expect(panel().textContent).toContain('Correct 1/1');
    expect(header.textContent).toContain('xG 0.73 · Off target');
    expect(foot.textContent).toContain('xG 0.08 · Goal');
    expect(header.getAttribute('aria-pressed')).toBe('true');
    await click(foot);
    expect(header.getAttribute('aria-pressed')).toBe('true');
    await chooseLocale(german as LocalePack);
    expect(header.textContent).toContain('xG 0,73 · Verfehlt');
    expect(more().textContent).toBe('Noch einmal');
    await click(tabs()[1]);
    expect(panel().textContent).toContain('Aus Standardsituationen gab es keine Schüsse');
    await click(tabs()[2]);
    expect(answers().some((button) => button.textContent!.includes('0,73'))).toBe(true);
    await click(more());
    expect(answers().every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(panel().innerHTML).not.toContain('0,73');
    expect(record).toEqual(before);
  });

  it('hides the game for empty, tied and overlapping shots while retaining the usual panels', async () => {
    for (const shots of [
      [],
      miss,
      [...miss, 0, 2, 790, 190, 73, 0, 0],
      [...miss, 0, 2, 970, 340, 8, 0, 0],
    ]) {
      await render(match(shots));
      expect(tabs().map((tab) => tab.textContent)).toEqual(['슛 지도', '전술 해설']);
      expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
      expect(panel().querySelectorAll('[data-testid="shot-dot"]')).toHaveLength(
        shots.length / MATERIAL_LAYOUT.shot,
      );
      await click(tabs()[1]);
      expect(panel().querySelector('table')).toBeTruthy();
    }
  });

  it('counts one answer, advances, keeps the tally across tabs and resets on replay or a new match', async () => {
    const shots = [...miss, ...goal, 1, 0, 970, 350, 61, 2, 1, 0, 2, 800, 194, 15, 1, 0];
    await chooseLocale(english as LocalePack);
    await render(match(shots));
    await click(tabs()[2]);
    expect(panel().textContent).toContain('Question 1/2');
    expect(panel().querySelector('svg')!.getAttribute('aria-label')).toContain('goal on the right');
    const method = (name: string) =>
      answers().find((button) => button.textContent!.includes(name))!;
    const low = method('Foot');
    const high = method('Header');
    const winner = answers().indexOf(high) + 1;
    expect(high.textContent).toContain('Centre');
    expect(low.textContent).toContain('Left half-space');
    await act(async () => {
      low.click();
      high.click();
    });
    expect(low.getAttribute('aria-pressed')).toBe('true');
    expect(answers().every((button) => button.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(panel().querySelector('[role="status"]')!.textContent).toContain(
      `Unlucky. Shot ${winner} was the better chance.`,
    );
    expect(panel().textContent).toContain('Correct 0/1');
    expect(more().textContent).toBe('Next');
    await click(more());
    expect(document.activeElement).toBe(answers()[0]);
    expect(panel().textContent).toContain('Question 2/2');
    expect(panel().textContent).toContain('Correct 0/1');
    expect(panel().querySelector('[role="status"]')!.textContent).toBe('');
    expect(more()).toBeNull();
    await click(tabs()[0]);
    expect(panel().querySelectorAll('[data-testid="shot-dot"]')).toHaveLength(4);
    await click(tabs()[2]);
    expect(panel().textContent).toContain('Question 2/2');
    await click(method('Header'));
    expect(panel().textContent).toContain('Correct 1/2');
    expect(more().textContent).toBe('Play again');
    await click(more());
    expect(document.activeElement).toBe(answers()[0]);
    expect(panel().textContent).toContain('Question 1/2');
    expect(panel().textContent).not.toContain('Correct');
    await click(method('Header'));
    await render(match(shots, 'final'));
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    await click(tabs()[2]);
    expect(panel().textContent).not.toContain('Correct');
    expect(more()).toBeNull();
    await render(match([], 'final'));
    expect(tabs()).toHaveLength(2);
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
  });
});
