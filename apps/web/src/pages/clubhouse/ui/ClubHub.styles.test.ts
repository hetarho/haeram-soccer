import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./ClubHub.module.css', import.meta.url), 'utf8');
const link = readFileSync(
  new URL('../../../shared/ui/TextLink.module.css', import.meta.url),
  'utf8',
);
// The phone range's block for the line: the first narrow query, which holds only the line's rule.
const narrow = css.indexOf('@media (max-width: 760px) {\n  .agenda {');
const phone = css.slice(narrow, css.indexOf('\n}\n', narrow));
/** The declarations of `selector`'s rule in `source`, read as `ClubHub` declares it. */
const rule = (source: string, selector: string) => {
  const start = source.search(new RegExp(`\\n\\s*${selector.replace('.', '\\.')} \\{`));
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf('}', start));
};

describe("home's first line keeps one height per viewport (→WEB-11)", () => {
  it('declares one block size for each viewport range', () => {
    expect(narrow).toBeGreaterThan(0);
    const wide = rule(css, '.agenda');
    expect(wide).toMatch(/\bblock-size: 56px;/);
    expect(wide).toMatch(/\boverflow: hidden;/);
    expect(rule(phone, '.agenda')).toMatch(/\bblock-size: 92px;/);
    expect(rule(phone, '.agenda')).toMatch(/grid-template-rows: 44px 44px;/);
    // No later rule lets a case resize the line.
    expect(
      css.match(/\n\s*\.agenda(?![A-Za-z])[^{]*\{[^}]*\b(min-|max-)?(block-size|height):/g),
    ).toHaveLength(2);
  });

  it('clips long prose on one line instead of wrapping it, at every width', () => {
    const text = rule(css, '.agendaText');
    expect(text).toMatch(/\bwhite-space: nowrap;/);
    expect(text).toMatch(/\boverflow-x: clip;/);
    for (const part of ['.agendaProse', '.agendaNote']) {
      expect(rule(css, part), part).toMatch(/\boverflow: hidden;/);
      expect(rule(css, part), part).toMatch(/\btext-overflow: ellipsis;/);
      expect(rule(css, part), part).toMatch(/\bmin-width: 0;/);
    }
    expect(rule(css, '.agendaLead')).toMatch(/\bwhite-space: nowrap;/);
    expect(phone).not.toMatch(/\.agendaText|\.agendaLead|white-space: normal|line-clamp/);
    // No other rule, in any range, restyles the line's text.
    expect(css.match(/\s\.agendaText \{/g)).toHaveLength(1);
    expect(css.match(/\n\s*\.agendaLead \{/g)).toHaveLength(1);
  });

  it('gives the club link a full, unclipped 44px row; the prose gives way instead (→WEB-58)', () => {
    const text = rule(css, '.agendaText');
    // The row is the link's 44px, clipped only sideways, so its box is never cut vertically.
    expect(text).toMatch(/\bblock-size: 44px;/);
    expect(text).toMatch(/\balign-items: center;/);
    expect(text).not.toMatch(/\boverflow(-y)?: (hidden|clip|auto|scroll);/);
    // The large link is a 44px box whose hit area is that box.
    expect(link).toMatch(/\.link\.link\.link\.large \{\s*min-height: 44px;/);
    expect(link).toMatch(/\.large::after \{\s*inset: 0;/);
    // It never shrinks or clips away in the sentence: only its own name ellipsizes, inside it.
    const club = rule(css, '.agendaStatement > .agendaClub');
    expect(club).toMatch(/\bflex: none;/);
    expect(club).toMatch(/\bmax-width: 100%;/);
    expect(rule(css, '.agendaClub > span')).toMatch(/\btext-overflow: ellipsis;/);
    // Prose and the note shrink; the note first.
    expect(rule(css, '.agendaProse')).toMatch(/\bflex: 0 1 auto;/);
    expect(rule(css, '.agendaNote')).toMatch(/\bflex: 0 1000 auto;/);
    // The row keeps room for both lines on phones.
    expect(rule(phone, '.agenda')).toMatch(/grid-template-rows: 44px 44px;/);
  });

  it('keeps its actions at the 44px target height in both ranges', () => {
    expect(rule(css, '.hub .agendaActions > button')).toMatch(/\bblock-size: 44px;/);
  });
});
