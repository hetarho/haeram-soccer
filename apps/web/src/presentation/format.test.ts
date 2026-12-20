import { afterEach, describe, expect, it } from 'vitest';
import type { Fixture, World } from '../../../../packages/contracts/src/types';
import registryData from '../../public/presentation/locales/index.json';
import korean from '../../public/presentation/locales/ko-KR.json';
import english from '../../public/presentation/locales/en-GB.json';
import german from '../../public/presentation/locales/de-DE.json';
import { competitionLabel as sourceLabel } from './competitionLabels';
import type { LocalePack } from './contracts';
import { validateRegistry } from './registry';
import { localizeValue, setTextLocale } from './text';
import {
  compactMoney,
  competitionLabel,
  contractLine,
  money,
  number,
  percent,
  setLocaleFormatters,
  signed,
} from './format';
import { createLoadedLocale, createLocaleFormatters } from './locale';

afterEach(() => setLocaleFormatters());

/** The euro period: 100 minor units, so an amount is written in euros and cents. */
const eur = (euros: number, cents = 0) =>
  compactMoney(String(BigInt(euros) * 100n + BigInt(cents)), 'ESP', 2000);
/** Pounds, shillings and pence: 240 minor units to the pound. */
const lsd = (pounds: number) => compactMoney(String(BigInt(pounds) * 240n), 'ENG', 1901);

/**
 * The one money notation (→WEB-67). These are the cases the engine's `moneyLabel` answers the same
 * way, so both sides of the app write an amount identically without importing each other.
 */
describe('the money notation', () => {
  it('consumes the shared locale without changing exact arithmetic or truncation', () => {
    setLocaleFormatters(createLocaleFormatters('ko-KR'));
    expect(number(1234.5)).toBe('1,235');
    expect(number(-1.5)).toBe('-1');
    expect(eur(1_234_567)).toBe('€1.23M');
    expect(signed(1.005, 2)).toBe('+1.00');
    setLocaleFormatters(createLocaleFormatters('de'));
    expect(number(1234.5)).toBe('1.235');
    expect(eur(1_234_567)).toBe('€1,23M');
    expect(money('123456', 'ESP', 2000)).toBe('€1.234,56');
    expect(money('360000', 'ENG', 1901)).toBe('£1.500 0s 0d');
    expect(eur(-1_500_000)).toBe('−€1,50M');
    setLocaleFormatters(createLocaleFormatters('ar-EG'));
    expect(percent(1, 3)).toBe('٣٣%');
    expect(percent(30, 1)).toBe('٣٠٠٠%');
    expect(percent(1, 0)).toBe('—');
  });
  it('keeps whole units below 100,000 and drops shillings, pence and cents', () => {
    // 9,999,999 minor units: a cent short of €100,000.
    expect(eur(99_999, 99)).toBe('€99,999');
    expect(lsd(12_345)).toBe('£12,345');
    expect(compactMoney(String(99_999 * 240 + 239), 'ENG', 1901)).toBe('£99,999');
    // The exact amount, which `<Money>` opens on tap or hover, keeps the minor units.
    expect(money('360000', 'ENG', 1901)).toBe('£1,500 0s 0d');
    expect(compactMoney('360000', 'ENG', 1901)).toBe('£1,500');
  });

  it('abbreviates larger sums at three significant figures, never rounding up', () => {
    expect(eur(100_000)).toBe('€100K');
    expect(eur(123_456, 78)).toBe('€123K');
    expect(eur(1_234_567)).toBe('€1.23M');
    expect(eur(12_345_678)).toBe('€12.3M');
    expect(eur(999_999_999)).toBe('€999M');
    expect(eur(1_500_000_000)).toBe('€1.50B');
    expect(lsd(1_234_567)).toBe('£1.23M');
  });

  it('writes a loss or a debt with its sign', () => {
    expect(eur(-1_500_000)).toBe('−€1.50M');
    expect(compactMoney('-12345', 'ENG', 1990)).toBe('−£123');
  });
});

describe('contract lines', () => {
  it('names the season whose close ends a contract', () => {
    expect(contractLine(1951, 1950)).toBe('계약 이번 시즌(1950/51) 끝까지');
    expect(contractLine(1953, 1950)).toBe('계약 1952/53 시즌 끝까지');
    expect(contractLine(2000, 1998)).toBe('계약 1999/00 시즌 끝까지');
  });
});

describe('fixture labels (→WEB-11/26/90)', () => {
  const registry = validateRegistry(registryData, 'locale');
  const select = (pack: LocalePack) =>
    setTextLocale(createLoadedLocale(registry, pack, korean as LocalePack));
  afterEach(() => setTextLocale());

  // Synthetic draw. Tie number 2 ends in the same digits as the extra return-leg suffix.
  const first: Fixture = {
    id: '2024:ucl:k0:2',
    year: 2024,
    kind: 'europe',
    groupKey: 'ucl',
    country: 'UEFA',
    round: 34,
    home: 'a',
    away: 'b',
  };
  const second: Fixture = { ...first, id: '2024:ucl:k0:2:2', round: 35, home: 'b', away: 'a' };
  const cup: Fixture = {
    ...first,
    id: '2024:cup:ENG:k0:2',
    kind: 'cup',
    country: 'ENG',
    groupKey: 'cup:ENG',
  };
  const quarter = { label: '8강', round: 34, ties: [] };
  const draw: Pick<World, 'cups' | 'europe'> = {
    cups: [
      {
        country: 'ENG',
        name: '잉글랜드 컵',
        clubs: [],
        fixtures: [cup],
        rounds: [{ ...quarter, legs: 1 }],
      },
    ],
    europe: [
      {
        key: 'ucl',
        name: 'Champions League',
        format: 'league',
        stage: '결승',
        field: 36,
        games: 8,
        clubs: [],
        standings: {},
        fixtures: [first, second],
        rounds: [
          { ...quarter, legs: 2 },
          { label: '결승', round: 44, legs: 1, ties: [] },
        ],
      },
    ],
  };
  const fixtures: Fixture[] = [
    cup,
    first,
    second,
    { ...first, id: '2024:ucl:k1:0', round: 44 },
    { ...first, id: '2024:ucl:phase:2' },
  ];

  it('translates each part before the surrounding next-match and fixture-list lookups', () => {
    const before = structuredClone(draw);
    const labels = () => fixtures.map((fixture) => localizeValue(competitionLabel(draw, fixture)));
    const source = [
      '잉글랜드 컵 8강',
      'Champions League 8강 1차전',
      'Champions League 8강 2차전',
      'Champions League 결승',
      'Champions League 리그 페이즈',
    ];
    select(english as LocalePack);
    expect(labels()).toEqual([
      'England Cup Quarter-finals',
      'Champions League Quarter-finals · First leg',
      'Champions League Quarter-finals · Second leg',
      'Champions League Final',
      'Champions League League phase',
    ]);
    expect(fixtures.map((fixture) => sourceLabel(draw, fixture))).toEqual(source);
    select(german as LocalePack);
    expect(labels()).toEqual([
      'England-Pokal Viertelfinale',
      'Champions League Viertelfinale Spiel 1',
      'Champions League Viertelfinale Spiel 2',
      'Champions League Finale',
      'Champions League Ligaphase',
    ]);
    select(korean as LocalePack);
    expect(labels()).toEqual(source);
    expect(draw).toEqual(before);
  });

  it('uses only available stage facts and localizes the default competition kinds', () => {
    select(english as LocalePack);
    const groups = {
      europe: [{ ...draw.europe[0], format: 'groups' as const, rounds: undefined }],
    };
    expect(competitionLabel(groups, { ...first, id: '2023:ucl:phase:2' })).toBe(
      'Champions League Group stage',
    );
    expect(competitionLabel(groups, second)).toBe('Champions League');
    expect(competitionLabel(draw, { ...cup, id: '2024:cup:ENG:k7:0' })).toBe('England Cup');
    const empty = { europe: [] };
    expect(competitionLabel(empty, first)).toBe('Club competition');
    expect(competitionLabel(empty, cup)).toBe('Domestic cup');
    expect(competitionLabel(empty, { ...first, kind: 'league' })).toBe('League');
    expect(competitionLabel(empty, { ...first, kind: 'playoff' })).toBe('Promotion play-offs');
  });
});
