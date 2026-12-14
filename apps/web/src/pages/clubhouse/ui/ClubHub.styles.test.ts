import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./ClubHub.module.css', import.meta.url), 'utf8');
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
    expect(rule(phone, '.agenda')).toMatch(/\bblock-size: 80px;/);
    expect(rule(phone, '.agenda')).toMatch(/grid-template-rows: 44px 32px;/);
    // No later rule lets a case resize the line.
    expect(
      css.match(/\n\s*\.agenda(?![A-Za-z])[^{]*\{[^}]*\b(min-|max-)?(block-size|height):/g),
    ).toHaveLength(2);
  });

  it('clips long text on one line instead of wrapping it, at every width', () => {
    const text = rule(css, '.agendaText');
    expect(text).toMatch(/\bblock-size: 32px;/);
    expect(text).toMatch(/\boverflow: hidden;/);
    expect(text).toMatch(/\bwhite-space: nowrap;/);
    expect(text).toMatch(/\btext-overflow: ellipsis;/);
    expect(rule(css, '.agendaLead')).toMatch(/\bwhite-space: nowrap;/);
    expect(phone).not.toMatch(/\.agendaText|\.agendaLead|white-space: normal|line-clamp/);
    // No other rule, in any range, restyles the line's text.
    expect(css.match(/\s\.agendaText \{/g)).toHaveLength(1);
    expect(css.match(/\n\s*\.agendaLead \{/g)).toHaveLength(1);
  });

  it('keeps its actions at the 44px target height in both ranges', () => {
    expect(rule(css, '.hub .agendaActions > button')).toMatch(/\bblock-size: 44px;/);
  });
});
