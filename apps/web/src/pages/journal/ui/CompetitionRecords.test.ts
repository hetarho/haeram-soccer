// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import { CompetitionRecords, type CompetitionRow } from './CompetitionRecords';

describe('team record metric navigation', () => {
  it('exposes four keyboard tabs controlling the record panel, initially sorted by points', () => {
    const html = renderToStaticMarkup(
      createElement(CompetitionRecords, {
        w: { clubs: [] } as unknown as World,
        rows: [
          { id: 'first', points: 3, gf: 10, ga: 4 },
          { id: 'second', points: 6, gf: 2, ga: 1 },
        ],
      }),
    );
    expect(html).toContain('role="tablist" aria-label="팀 기록 정렬"');
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html).toContain('role="tabpanel"');
    expect(html).not.toContain('aria-pressed');
    expect(html.indexOf('<td>6</td>')).toBeLessThan(html.indexOf('<td>3</td>'));
  });

  it('orders and displays net live points without deducting again from archived rows', () => {
    const rows = [
      { id: 'penalised', points: 12, deducted: 10, gf: 9, ga: 4 },
      { id: 'leader', points: 7, gf: 5, ga: 3 },
      { id: 'negative', points: 3, deducted: 10, gf: 1, ga: 6 },
      { id: 'equal', points: 2, gf: 3, ga: 5 },
    ];
    const w = {
      seed: 1,
      clubs: rows.map(({ id }) => ({ id, name: id })),
      tables: Object.fromEntries(rows.map((row) => [row.id, row])),
    } as unknown as World;
    const before = structuredClone(w);
    const panel = document.createElement('div');
    const render = (records: CompetitionRow[]) => {
      panel.innerHTML = renderToStaticMarkup(
        createElement(CompetitionRecords, { w, rows: records }),
      );
      return [...panel.querySelectorAll('tbody tr')].map((row) =>
        [...row.querySelectorAll('td')].map((cell) => cell.textContent),
      );
    };
    expect(render(rows)).toEqual([
      ['leader', '7', '5', '3', '2'],
      ['equal', '2', '3', '5', '-2'],
      ['penalised', '2', '9', '4', '5'],
      ['negative', '-7', '1', '6', '-5'],
    ]);
    expect(panel.querySelectorAll('tbody [data-ui="link"]')).toHaveLength(4);
    expect(
      render([
        { id: 'penalised', points: 2, gf: 9, ga: 4 },
        { id: 'missing-1', points: 0, gf: 1, ga: 3 },
      ]),
    ).toEqual([
      ['penalised', '2', '9', '4', '5'],
      ['—', '0', '1', '3', '-2'],
    ]);
    expect(w).toEqual(before);
  });
});
