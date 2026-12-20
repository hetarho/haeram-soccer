// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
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
