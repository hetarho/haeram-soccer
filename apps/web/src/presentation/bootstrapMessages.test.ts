import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceMessages } from '../../../../packages/contracts/src/source-messages';
import { BOOTSTRAP_MESSAGE_IDS } from './bootstrapMessages';
import { installSourceMessages, localizeText, setTextLocale } from './text';
import { createLoadedLocale } from './locale';

/** Modules a built page evaluates and renders before its default locale pack is installed. */
const BEFORE_PACK = [
  '../main.tsx',
  '../lab/main.tsx',
  '../constants/main.tsx',
  './startPresentation.tsx',
  './react.tsx',
];
const table: Record<string, string> = sourceMessages;

describe('source text before the default pack', () => {
  it('compiles in every message a page shows before its pack arrives', () => {
    const used = BEFORE_PACK.flatMap((path) =>
      Array.from(
        readFileSync(new URL(path, import.meta.url), 'utf8').matchAll(
          /(?:[mM]essage\(\s*|\bid=)['"]([\w.-]+)['"]/g,
        ),
        (match) => match[1],
      ),
    ).filter((id) => !id.startsWith('page.'));
    expect(used.length).toBeGreaterThan(0);
    expect([...new Set(used)].sort()).toEqual([...BOOTSTRAP_MESSAGE_IDS].sort());
  });

  it('installs the text a build left out and keeps what is compiled in', () => {
    const id = 'test.installed';
    try {
      installSourceMessages({
        [id]: 'installed {name} source',
        'presentation.retry': 'replaced',
        'test.plural': { plural: 'count', forms: { other: 'ignored' } },
      });
      expect(table[id]).toBe('installed {name} source');
      expect(table['presentation.retry']).toBe(sourceMessages['presentation.retry']);
      expect(Object.hasOwn(table, 'test.plural')).toBe(false);
    } finally {
      delete table[id];
    }
  });

  it('resolves prose of an installed message in a translated locale', () => {
    const id = 'test.installedLater';
    const registry = {
      schemaVersion: 1 as const,
      defaultId: 'aa-AA',
      entries: [
        { id: 'aa-AA', label: 'A', direction: 'ltr' as const, resource: 'a.json' },
        { id: 'bb-BB', label: 'B', direction: 'ltr' as const, resource: 'b.json' },
      ],
    };
    const baseline = {
      schemaVersion: 1 as const,
      id: 'aa-AA',
      messages: { [id]: '설치검증문장{n}끝' },
    };
    try {
      setTextLocale(
        createLoadedLocale(
          registry,
          { schemaVersion: 1, id: 'bb-BB', messages: { [id]: 'later {n}' } },
          baseline,
        ),
      );
      // The reverse index was built for the first lookup; installing must refresh it.
      expect(localizeText('설치검증문장3끝')).toBe('설치검증문장3끝');
      installSourceMessages(baseline.messages);
      expect(localizeText('설치검증문장3끝')).toBe('later 3');
    } finally {
      setTextLocale();
      delete table[id];
    }
  });
});
