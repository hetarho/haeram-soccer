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
