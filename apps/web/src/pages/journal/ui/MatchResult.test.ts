import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { facts, result } from '../../../../../../tests/fixtures/read-facts';
import { MatchReport } from '../../../features/match-viewer';
import { MatchResult } from './MatchResult';

function secondLeg() {
  const w = facts();
  const record = result(w, 2);
  record.kind = 'cup';
  record.leg = 2;
  record.tactics = ['balanced', 'counter'];
  record.shootout = { home: 5, away: 6 };
  return { w, record };
}

const text = (html: string) => html.replace(/<[^>]+>/g, '');

describe('a return leg settled on penalties', () => {
  it('keeps both decisions in the owner’s order in live feedback', () => {
    const { record } = secondLeg();
    const strip = (playerClub: string) =>
      text(renderToStaticMarkup(createElement(MatchResult, { record, playerClub })));
    expect(strip(record.home)).toContain('승리 1–0승부차기 5–6 패배');
    expect(strip(record.away)).toContain('패배 0–1승부차기 6–5 승리');
    delete record.shootout;
    expect(strip(record.home)).not.toContain('승부차기');
    expect(strip(record.home)).toContain('승리 1–0');
  });

  it('names the winning club in the full report, with the leg score in home–away order', () => {
    const { w, record } = secondLeg();
    const report = text(renderToStaticMarkup(createElement(MatchReport, { record, w })));
    expect(report).toContain('1–0');
    expect(report).toContain('승부차기 5–6 · City 승리');
  });
});
