// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setLocaleFormatters } from '../../../presentation/format';
import { setTextLocale } from '../../../presentation/text';
import registryData from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import german from '../../../../public/presentation/locales/de-DE.json';
import arabic from '../../../../public/presentation/locales/ar-SA.json';
import { CareerRecordBook } from './CareerRecordBook';
import { SeasonReview } from './SeasonReview';

const registry = validateRegistry(registryData, 'locale');
const packs = { 'ko-KR': korean, 'en-GB': english, 'de-DE': german, 'ar-SA': arabic };
function select(id: keyof typeof packs) {
  const locale = createLoadedLocale(registry, packs[id] as LocalePack, korean as LocalePack);
  setLocaleFormatters(locale.formatters);
  setTextLocale(locale);
}

// Synthetic archived season: 29 goals and 29 points in 20 games.
const world = {
  id: 'record-decimals',
  year: 2001,
  playerClub: 'own',
  clubs: [{ id: 'own', name: 'Synthetic Club', country: 'ENG', tier: 0, group: 0 }],
  players: [],
  history: [
    {
      year: 2000,
      tier: 0,
      group: 0,
      rank: 3,
      points: 29,
      played: 20,
      won: 8,
      drawn: 5,
      lost: 7,
      gf: 29,
      ga: 25,
      fans: 1000,
      manager: 'Manager',
      cash: '0',
      income: '0',
      expense: '0',
      currency: 'GBP',
    },
  ],
} as unknown as World;
let root: Root | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  setTextLocale();
  setLocaleFormatters();
  vi.unstubAllGlobals();
});

describe('mounted record decimals', () => {
  it.each(['book', 'review'] as const)(
    'formats the %s figure on locale changes',
    async (screen) => {
      vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
      select('ko-KR');
      const container = document.createElement('div');
      document.body.append(container);
      root = createRoot(container);
      await act(async () =>
        root!.render(
          screen === 'book'
            ? createElement(CareerRecordBook, { w: world })
            : createElement(SeasonReview, { w: world, year: 2000 }),
        ),
      );
      const figure = () =>
        screen === 'book'
          ? container.querySelectorAll('article[data-surface="panel"]')[2]?.querySelector('b')
              ?.textContent
          : container.querySelector('[data-testid="season-review"] ul li small')?.textContent;
      expect(figure()).toContain('1.45');
      for (const [id, expected] of [
        ['en-GB', '1.45'],
        ['de-DE', '1,45'],
        ['ar-SA', '١٫٤٥'],
      ] as const) {
        await act(async () => select(id));
        expect(figure()).toContain(expected);
      }
    },
  );
});
