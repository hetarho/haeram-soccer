import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./ClubHub.module.css', import.meta.url), 'utf8');
const link = readFileSync(
  new URL('../../../shared/ui/TextLink.module.css', import.meta.url),
  'utf8',
);
// The line's rules, and its one-row arrangement chosen from its own inline size.
const line = css.slice(css.indexOf('\n.agenda {'), css.indexOf('\n.agendaEvent {'));
const query = line.match(/@container owner-line \(min-width: ([\d.]+)rem\) \{/);
const row = query ? line.slice(query.index!, line.indexOf('\n}\n', query.index!)) : '';
/** The declarations of `selector`'s first rule in `source`. */
const rule = (source: string, selector: string) => {
  const escaped = selector.replace(/[.>]/g, (c) => `\\${c}`);
  const start = source.search(new RegExp(`(^|\\n)\\s*${escaped} \\{`));
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf('}', start));
};
const px = (declarations: string, property: string) =>
  Number(declarations.match(new RegExp(`\\b${property}: (\\d+)px;`))?.[1]);
const rows = (declarations: string) =>
  declarations
    .match(/grid-template-rows: ([^;]+);/)![1]
    .split(' ')
    .map((size) => Number(size.replace('px', '')));

describe("home's first line keeps one height for its own width (→WEB-11)", () => {
  it('chooses its arrangement from a container query on the line, in rem, not the viewport', () => {
    expect(rule(line, '.agenda')).toMatch(/\bcontainer: owner-line \/ inline-size;/);
    expect(query).not.toBeNull();
    // No viewport query restyles any part of the line, and the query comes after the rules it
    // replaces.
    expect(line).not.toMatch(/@media/);
    expect(line.indexOf('@container')).toBeGreaterThan(line.indexOf('\n.agendaLabel {'));
  });

  it('declares one block size per arrangement, each the sum of its rows', () => {
    const stacked = rule(line, '.agendaBody');
    expect(stacked).toMatch(/grid-template-areas: 'lead actions' 'text text' 'note note';/);
    expect(rows(stacked)).toEqual([44, 44, 32]);
    expect(px(stacked, 'block-size')).toBe(44 + 44 + 32);
    const one = rule(row, '.agendaBody');
    expect(one).toMatch(/grid-template-areas: 'lead text actions' 'note note note';/);
    expect(rows(one)).toEqual([44, 16]);
    expect(px(one, 'block-size')).toBe(44 + 16 + px(one, 'row-gap'));
    // Nothing else sizes the line, so no case changes its height.
    expect(line.match(/\bblock-size: (120|64)px;/g)).toHaveLength(2);
    expect(rule(line, '.agenda')).not.toMatch(/\b(block-size|height):/);
  });

  it('switches to one row only when its minimums fit, in the same unit as the condition', () => {
    const threshold = Number(query![1]);
    const one = rule(row, '.agendaBody');
    const columns = one.match(
      /grid-template-columns: minmax\(0, max-content\) minmax\(([\d.]+)rem, 1fr\) fit-content\(100%\);/,
    );
    expect(columns).not.toBeNull();
    const gap = Number(one.match(/column-gap: ([\d.]+)rem;/)![1]);
    const text = Number(columns![1]);
    // What the sentence's minimum and the gaps leave is shared by lead and controls; each half
    // still holds two 44px buttons and their 8px gap at any root size of 8px or more.
    const left = threshold - text - 2 * gap;
    expect(left).toBeGreaterThan(0);
    expect((left / 2) * 8).toBeGreaterThanOrEqual(2 * 44 + 8);
    // The sentence keeps room for the 44px link and some prose at that root size too.
    expect(text * 8).toBeGreaterThanOrEqual(2 * 44);
  });

  it('keeps the stacked controls to a share of their row, so the lead keeps the rest', () => {
    const stacked = rule(line, '.agendaBody');
    const share = Number(
      stacked.match(/grid-template-columns: minmax\(0, 1fr\) fit-content\((\d+)%\);/)![1],
    );
    expect(share).toBeLessThan(100);
    // From a 148px line on, that share still holds two 44px buttons and their gap.
    expect((148 * share) / 100).toBeGreaterThanOrEqual(2 * 44 + 8);
  });

  it('never lets a part overflow: the line clips, every part shrinks and its text clips', () => {
    expect(rule(line, '.agenda')).toMatch(/\boverflow: hidden;/);
    for (const part of ['.agendaBody', '.agendaLead', '.agendaText', '.agendaActions'])
      expect(rule(line, part), part).toMatch(/\bmin-width: 0;/);
    for (const part of ['.agendaLead', '.agendaProse', '.agendaNote', '.agendaLabel']) {
      expect(rule(line, part), part).toMatch(/\boverflow: hidden;/);
      expect(rule(line, part), part).toMatch(/\btext-overflow: ellipsis;/);
      expect(rule(line, part), part).toMatch(/\bmin-width: 0;/);
    }
    for (const part of ['.agendaLead', '.agendaText'])
      expect(rule(line, part), part).toMatch(/\bwhite-space: nowrap;/);
  });

  it('gives the mode note its own legible row, clamped to the lines it reserves', () => {
    const note = rule(line, '.agendaNote');
    expect(note).toMatch(/\bgrid-area: note;/);
    expect(note).toMatch(/\bfont-size: var\(--label-size, 12px\);/);
    expect(note).toMatch(/\bline-height: 16px;/);
    expect(note).toMatch(/-webkit-line-clamp: 2;/);
    // Two 16px lines stacked, one in the single row.
    expect(rows(rule(line, '.agendaBody'))[2]).toBe(2 * 16);
    expect(rows(rule(row, '.agendaBody'))[1]).toBe(16);
    expect(rule(row, '.agendaNote')).toMatch(/\bwhite-space: nowrap;/);
  });

  it('shares the controls row: each button shrinks to a clipped label but stays a 44px target', () => {
    expect(rule(line, '.agendaActions')).toMatch(/\bdisplay: flex;/);
    const button = rule(line, '.hub .agendaActions > button');
    expect(button).toMatch(/\bflex: 0 1 auto;/);
    expect(button).toMatch(/\bmin-width: 44px;/);
    expect(button).toMatch(/\bmax-width: 100%;/);
    expect(button).toMatch(/\bblock-size: 44px;/);
  });

  it('gives the club link a full, unclipped 44px row; the prose gives way instead (→WEB-58)', () => {
    const text = rule(line, '.agendaText');
    expect(text).toMatch(/\bblock-size: 44px;/);
    expect(text).toMatch(/\balign-items: center;/);
    expect(text).toMatch(/\boverflow-x: clip;/);
    expect(text).not.toMatch(/\boverflow(-y)?: (hidden|clip|auto|scroll);/);
    // The large link is a 44px box whose hit area is that box.
    expect(link).toMatch(/\.link\.link\.link\.large \{\s*min-height: 44px;/);
    expect(link).toMatch(/\.large::after \{\s*inset: 0;/);
    // It never shrinks below a usable box; only its own name ellipsizes, inside it.
    const club = rule(line, '.agendaStatement > .agendaClub');
    expect(club).toMatch(/\bflex: none;/);
    expect(club).toMatch(/\bmin-width: 44px;/);
    expect(club).toMatch(/\bmax-width: 100%;/);
    expect(rule(line, '.agendaClub > span')).toMatch(/\btext-overflow: ellipsis;/);
    expect(rule(line, '.agendaProse')).toMatch(/\bflex: 0 1 auto;/);
  });
});
