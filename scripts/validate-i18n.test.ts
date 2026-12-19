import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { sourceMessages } from '../packages/contracts/src/source-messages';
import { validateI18n } from './validate-i18n';

it('reports missing parameters and unknown IDs at the opening lines of calls and JSX', async () => {
  const root = mkdtempSync(join(tmpdir(), 'haeram-i18n-'));
  try {
    for (const base of ['apps/web', 'packages/engine', 'packages/contracts', 'packages/catalogs'])
      mkdirSync(join(root, base, 'src'), { recursive: true });
    const locales = join(root, 'apps/web/public/presentation/locales');
    mkdirSync(locales, { recursive: true });
    const entry = { id: 'ko', label: 'Test', resource: 'test.json', direction: 'ltr' };
    writeFileSync(
      join(locales, 'index.json'),
      JSON.stringify({ schemaVersion: 1, defaultId: entry.id, entries: [entry] }),
    );
    const messages = { ...sourceMessages, 'fixture.score': '{team} {points}' };
    writeFileSync(
      join(locales, entry.resource),
      JSON.stringify({ schemaVersion: 1, id: entry.id, messages }),
    );
    writeFileSync(
      join(root, 'apps/web/src/score.tsx'),
      `const team = '東京', points = 3;
message('fixture.score', {team, points});
message('fixture.score', {...values});
displayMessage(
  'fixture.unknown'
);
const score = <LocalizedMessage
  id="fixture.score"
  values={{team}}
/>;`,
    );
    await expect(validateI18n(root)).rejects.toEqual(
      new Error(
        'apps/web/src/score.tsx:4: unknown message fixture.unknown\n' +
          'apps/web/src/score.tsx:7: fixture.score misses parameter points (rich)',
      ),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
