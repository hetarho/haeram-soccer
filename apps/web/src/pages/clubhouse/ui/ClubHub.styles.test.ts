import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./ClubHub.module.css', import.meta.url), 'utf8');
const link = readFileSync(
  new URL('../../../shared/ui/TextLink.module.css', import.meta.url),
  'utf8',
);
// The line's one-row arrangement, chosen from its own inline size.
const wide = css.indexOf('@container owner-line (min-width: 600px) {');
const row = css.slice(wide, css.indexOf('\n}\n', wide));
/** The declarations of `selector`'s first rule in `source`. */
const rule = (source: string, selector: string) => {
  const escaped = selector.replace(/[.>]/g, (c) => `\\${c}`);
  const start = source.search(new RegExp(`(^|\\n)\\s*${escaped} \\{`));
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf('}', start));
};
const px = (declarations: string, property: string) =>
  Number(declarations.match(new RegExp(`\\b${property}: (\\d+)px;`))?.[1]);

describe("home's first line keeps one height for its own width (→WEB-11)", () => {
  it('chooses its arrangement from a container query on the line, not the viewport', () => {
    expect(rule(css, '.agenda')).toMatch(/\bcontainer: owner-line \/ inline-size;/);
    expect(wide).toBeGreaterThan(0);
    // No viewport query restyles any part of the line.
    for (const query of css.split('@media').slice(1))
      expect(query.slice(0, query.indexOf('\n}\n'))).not.toMatch(/\.agenda/);
  });

  it('declares one block size per arrangement, each the sum of its rows', () => {
    const body = rule(css, '.agendaBody');
    expect(body).toMatch(/grid-template-rows: 20px 44px 44px;/);
    expect(body).toMatch(/grid-template-areas: 'lead' 'text' 'actions';/);
    expect(px(body, 'block-size')).toBe(20 + 44 + 44 + 2 * px(body, 'row-gap'));
    const one = rule(row, '.agendaBody');
    expect(one).toMatch(/grid-template-rows: 56px;/);
    expect(px(one, 'block-size')).toBe(56);
    // Nothing else sizes the line, so no case can change its height.
    expect(css.match(/\bblock-size: (56|116)px;/g)).toHaveLength(2);
    expect(rule(css, '.agenda')).not.toMatch(/\b(block-size|height):/);
  });

  it('fits lead, sentence and two actions by construction in one row', () => {
    const one = rule(row, '.agendaBody');
    const columns = one.match(
      /grid-template-columns: minmax\(0, max-content\) minmax\((\d+)rem, 1fr\) minmax\((\d+)px, max-content\);/,
    );
    expect(columns).not.toBeNull();
    const text = Number(columns![1]) * 16,
      actions = Number(columns![2]);
    // Two pressable actions, and a sentence row with room for the 44px link and prose.
    expect(actions).toBeGreaterThanOrEqual(2 * 44 + 8);
    expect(text).toBeGreaterThanOrEqual(3 * 44);
    expect(text + actions + 2 * px(one, 'column-gap')).toBeLessThan(600);
  });

  it('never lets a part overflow: the line clips, every part shrinks and its text clips', () => {
    expect(rule(css, '.agenda')).toMatch(/\boverflow: hidden;/);
    for (const part of ['.agendaBody', '.agendaLead', '.agendaText', '.agendaActions'])
      expect(rule(css, part), part).toMatch(/\bmin-width: 0;/);
    for (const part of ['.agendaLead', '.agendaProse', '.agendaNote', '.agendaLabel']) {
      expect(rule(css, part), part).toMatch(/\boverflow: hidden;/);
      expect(rule(css, part), part).toMatch(/\btext-overflow: ellipsis;/);
      expect(rule(css, part), part).toMatch(/\bmin-width: 0;/);
    }
    expect(rule(css, '.agendaText')).toMatch(/\bwhite-space: nowrap;/);
    const line = css.slice(css.indexOf('.agenda {'), css.indexOf('.agendaEvent {'));
    expect(line).not.toMatch(/line-clamp|white-space: normal/);
  });

  it('shares the action row: each button shrinks to a clipped label but stays a 44px target', () => {
    expect(rule(css, '.agendaActions')).toMatch(/\bdisplay: flex;/);
    const button = rule(css, '.hub .agendaActions > button');
    expect(button).toMatch(/\bflex: 0 1 auto;/);
    expect(button).toMatch(/\bmin-width: 44px;/);
    expect(button).toMatch(/\bmax-width: 100%;/);
    expect(button).toMatch(/\bblock-size: 44px;/);
  });

  it('gives the club link a full, unclipped 44px row; the prose gives way instead (→WEB-58)', () => {
    const text = rule(css, '.agendaText');
    expect(text).toMatch(/\bblock-size: 44px;/);
    expect(text).toMatch(/\balign-items: center;/);
    expect(text).toMatch(/\boverflow-x: clip;/);
    expect(text).not.toMatch(/\boverflow(-y)?: (hidden|clip|auto|scroll);/);
    // The large link is a 44px box whose hit area is that box.
    expect(link).toMatch(/\.link\.link\.link\.large \{\s*min-height: 44px;/);
    expect(link).toMatch(/\.large::after \{\s*inset: 0;/);
    // It never shrinks below a usable box; only its own name ellipsizes, inside it.
    const club = rule(css, '.agendaStatement > .agendaClub');
    expect(club).toMatch(/\bflex: none;/);
    expect(club).toMatch(/\bmin-width: 44px;/);
    expect(club).toMatch(/\bmax-width: 100%;/);
    expect(rule(css, '.agendaClub > span')).toMatch(/\btext-overflow: ellipsis;/);
    // Prose and the note shrink; the note first.
    expect(rule(css, '.agendaProse')).toMatch(/\bflex: 0 1 auto;/);
    expect(rule(css, '.agendaNote')).toMatch(/\bflex: 0 1000 auto;/);
  });
});
