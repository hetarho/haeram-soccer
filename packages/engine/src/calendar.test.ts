import { describe, expect, it } from 'vitest';
import { advanceToNextMatch } from './testing';
import { canonical, validateWorld } from '../../contracts/src/index';
import type { Fixture, World } from '../../contracts/src/index';
import {
  advanceDays,
  advanceRound,
  clubOf,
  currentDay,
  daysUntilNextMatch,
  fixtureDay,
  nextOwnFixture,
  prepareSeason,
  seasonDate,
  SEASON_END_DAY,
  seasonLength,
  SEASON_ROUNDS,
} from './index';
import { cachedWorld } from '../../../tests/fixtures/cached-world';
import { world as calendarClub } from './calendar.testkit';
import { CAREER_YEAR } from './career.testkit';
import { FAN_MOOD } from './owner-config';

/** The calendar club on the released model: the calendar's mechanics are the subject. */
const world = () => calendarClub('ENG');

describe('persistent season calendar', () => {
  it('advances off days without playing fixtures or charging weekly costs', () => {
    const w = world();
    const cash = w.cash;
    const players = structuredClone(w.players);
    advanceDays(w, 3);
    advanceDays(w, 3);
    expect(currentDay(w)).toBe(6);
    expect(w.round).toBe(0);
    expect(w.ownMatches).toEqual([]);
    expect(w.cash).toBe(cash);
    expect(w.players).toEqual(players);
    expect(seasonDate(w)).toBe(`${CAREER_YEAR}년 8월 7일`);
    expect(daysUntilNextMatch(w)).toBe(1);
    const playback = advanceDays(w, 1);
    expect(w.round).toBe(1);
    expect(playback?.record.id).toBe(w.ownMatches[0].id);
    expect(w.rankHistory?.map((s) => s.round)).toEqual([0, 1]);
    validateWorld(w);
  });

  it('keeps daily, three-day and next-own-match outcomes identical across empty rounds', () => {
    const a = world();
    // The own club changes places with a top-flight club, whose 20-club league plays 38 games.
    const own = clubOf(a),
      top = a.clubs.find((c) => c.country === own.country && c.tier === 0 && !c.representative)!;
    [own.tier, own.group, top.tier, top.group] = [top.tier, top.group, own.tier, own.group];
    prepareSeason(a);
    const b = structuredClone(a);
    const c = structuredClone(a);
    for (let n = 0; n < 5; n++) advanceToNextMatch(c);
    // 38 games in 46 rounds leave an empty round before the sixth match.
    const sixth = nextOwnFixture(c)!;
    advanceToNextMatch(c);
    expect(currentDay(c)).toBe(fixtureDay(sixth));
    expect(c.round).toBeGreaterThan(6);
    while (currentDay(a) < currentDay(c)) advanceDays(a, 1);
    while (currentDay(b) < currentDay(c))
      advanceDays(b, Math.min(3, currentDay(c) - currentDay(b)));
    expect(canonical(a)).toBe(canonical(b));
    expect(canonical(a)).toBe(canonical(c));
    expect(c.ownMatches).toHaveLength(6);
    expect(c.rankHistory?.at(-1)?.rows).toHaveLength(20);
  });

  it('migrates older saves at the completed round without inventing earlier rank history', () => {
    const w = world();
    advanceRound(w);
    delete w.calendar;
    delete w.rankHistory;
    expect(currentDay(w)).toBe(7);
    advanceDays(w, 1);
    expect(currentDay(w)).toBe(8);
    expect(validateWorld(w).rankHistory?.map((s) => [s.round, s.day])).toEqual([[1, 7]]);
    expect(w.ownMatches).toHaveLength(1);
    validateWorld(w);
  });

  it('plays European fixtures midweek and stops at that own match', () => {
    const w = world();
    const nextLeague = nextOwnFixture(w)!;
    const opponent = w.clubs.find((c) => c.id !== w.playerClub)!;
    w.europe = [
      {
        key: 'calendar-cup',
        name: 'Calendar Cup',
        field: 2,
        format: 'groups',
        games: 1,
        stage: '리그/조별 단계',
        clubs: [w.playerClub, opponent.id],
        fixtures: [
          { ...nextLeague, id: 'midweek', kind: 'europe', home: w.playerClub, away: opponent.id },
        ],
        standings: {
          [w.playerClub]: { ...w.tables[w.playerClub] },
          [opponent.id]: { ...w.tables[opponent.id] },
        },
      },
    ];
    expect(daysUntilNextMatch(w)).toBe(4);
    const fast = structuredClone(w);
    const p = advanceToNextMatch(w);
    const fastPlayback = advanceToNextMatch(fast, undefined, false);
    expect(fastPlayback?.script).toBeUndefined();
    const { material: _material, ...record } = p!.record;
    void _material;
    expect(fastPlayback?.record).toEqual(record);
    const comparable = structuredClone(w);
    for (const match of comparable.ownMatches) delete match.material;
    expect(canonical(fast)).toBe(canonical(comparable));
    expect(p?.record.id).toBe('midweek');
    // Watching adds the script the staging plays, never frames (→MATCH-38/39).
    expect(p?.script?.beats.length).toBeGreaterThan(0);
    expect(w.round).toBe(0);
    expect(currentDay(w)).toBe(4);
    expect(w.tables[w.playerClub].played).toBe(0);
    expect(w.europe[0].standings[w.playerClub].played).toBe(1);
    advanceDays(w, 3);
    expect(w.ownMatches).toHaveLength(2);
    expect(w.tables[w.playerClub].played).toBe(1);
    validateWorld(w);
  });

  it('closes the season the day after its final round and keeps previous league memberships frozen', () => {
    // The rounds only lead to the final one; the day after it, the close, is the subject.
    const w = cachedWorld('final-round', () => {
      const w = world();
      for (let n = 0; n < 46; n++) advanceRound(w);
      return w;
    });
    expect(currentDay(w)).toBe(SEASON_END_DAY);
    const snapshots = structuredClone(w.rankHistory);
    advanceDays(w, 1);
    expect(w.year).toBe(CAREER_YEAR + 1);
    expect(currentDay(w)).toBe(0);
    // The club taken over plays its first season in the 24-club fourth tier.
    expect(w.history.at(-1)).toMatchObject({ year: CAREER_YEAR, played: 46 });
    expect(w.rankHistory?.filter((s) => s.year === CAREER_YEAR)).toEqual(snapshots);
    expect(w.rankHistory?.at(-1)?.round).toBe(0);
    validateWorld(w);
  });

  it('stops a multi-day advance on the round when the fans force the owner out', () => {
    const w = world();
    w.owner!.fanMood = 0;
    w.owner!.fanCrisis = { rounds: FAN_MOOD.rounds - 1 };
    advanceDays(w, 10);
    expect(currentDay(w)).toBe(7);
    expect(w.round).toBe(1);
    expect(w.ended).toBe('fans');
    expect(w.events.filter((event) => event.kind === 'owner-ousted')).toHaveLength(1);
    const snapshot = canonical(w);
    advanceToNextMatch(w);
    expect(canonical(w)).toBe(snapshot);
  });

  it('uses the correct leap-year season length and rejects a corrupted calendar', () => {
    const w = world();
    w.year = 1951;
    prepareSeason(w);
    expect(seasonLength(w)).toBe(366);
    expect(seasonLength({ ...w, year: 1952 })).toBe(365);
    w.calendar = { day: 8 };
    expect(() => validateWorld(w)).toThrow('시즌 날짜');
  });
});

/** The function as it was before the single pass: copy, filter and sort every fixture. */
function nextOwnFixtureCopySort(w: World) {
  return [
    ...w.fixtures,
    ...w.europe.flatMap((t) => t.fixtures),
    ...(w.cups || []).flatMap((cup) => cup.fixtures),
  ]
    .filter(
      (f) =>
        !f.score &&
        f.year === w.year &&
        f.round <= SEASON_ROUNDS &&
        (f.home === w.playerClub || f.away === w.playerClub),
    )
    .sort((a, b) => fixtureDay(a) - fixtureDay(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
}

describe('nextOwnFixture', () => {
  it('returns the same fixture object as the copy-filter-sort reading, ties and gaps included', () => {
    // mulberry32: a small deterministic generator with full-width mixing.
    let state = 12345;
    const rnd = (n: number) => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
    };
    const clubs = ['own', 'a', 'b', 'c'];
    const kinds: Fixture['kind'][] = ['league', 'cup', 'europe', 'playoff'];
    let seen = 0;
    let ties = 0;
    let cupWins = 0;
    for (let trial = 0; trial < 300; trial++) {
      let n = 0;
      const make = (): Fixture => {
        const home = clubs[rnd(4)];
        const away = clubs[(clubs.indexOf(home) + 1 + rnd(3)) % 4];
        const f: Fixture = {
          id: `f${rnd(40)}:${n++ % 7}`,
          year: rnd(5) === 0 ? 1950 : 1951,
          round: 1 + rnd(8),
          kind: kinds[rnd(4)],
          home,
          away,
          country: 'ENG',
          groupKey: 'g',
        };
        if (rnd(4) === 0) f.score = { home: 1, away: 0 } as Fixture['score'];
        if (rnd(12) === 0) delete (f as Partial<Fixture>).round;
        if (rnd(12) === 0) f.round = SEASON_ROUNDS + 1;
        return f;
      };
      const list = (max: number) => Array.from({ length: rnd(max) }, make);
      const w = {
        year: 1951,
        playerClub: 'own',
        fixtures: list(12),
        europe: Array.from({ length: rnd(3) }, () => ({ fixtures: list(5) })),
        cups:
          rnd(3) === 0 ? undefined : Array.from({ length: rnd(3) }, () => ({ fixtures: list(5) })),
      } as unknown as World;
      for (const f of [
        ...w.fixtures,
        ...w.europe.flatMap((t) => t.fixtures),
        ...(w.cups || []).flatMap((c) => c.fixtures),
      ]) {
        if (f.round !== undefined) expect(Number.isFinite(fixtureDay(f))).toBe(true);
      }
      const expected = nextOwnFixtureCopySort(w);
      expect(nextOwnFixture(w)).toBe(expected);
      if (expected) {
        seen++;
        const mine = [
          ...w.fixtures,
          ...w.europe.flatMap((t) => t.fixtures),
          ...(w.cups || []).flatMap((c) => c.fixtures),
        ].filter(
          (f) =>
            !f.score &&
            f.year === w.year &&
            f.round <= SEASON_ROUNDS &&
            (f.home === 'own' || f.away === 'own'),
        );
        if (mine.filter((f) => fixtureDay(f) === fixtureDay(expected)).length > 1) ties++;
        if ((w.cups || []).some((c) => c.fixtures.includes(expected))) cupWins++;
      }
    }
    // the generated worlds must really contain same-day ties and cup winners
    expect(seen).toBeGreaterThan(100);
    expect(ties).toBeGreaterThan(20);
    expect(cupWins).toBeGreaterThan(10);
  });
  describe('fixed cases', () => {
    const fx = (id: string, round: number, kind: Fixture['kind'], home = 'own'): Fixture => ({
      id,
      year: 1951,
      round,
      kind,
      home,
      away: home === 'own' ? 'a' : 'own',
      country: 'ENG',
      groupKey: 'g',
    });
    const build = (fixtures: Fixture[], europe: Fixture[][] = [], cups?: Fixture[][]): World =>
      ({
        year: 1951,
        playerClub: 'own',
        fixtures,
        europe: europe.map((f) => ({ fixtures: f })),
        cups: cups?.map((f) => ({ fixtures: f })),
      }) as unknown as World;
    /** Every eligible fixture on the earliest day, to prove the case is a real tie. */
    const tied = (w: World) => {
      const all = [
        ...w.fixtures,
        ...w.europe.flatMap((t) => t.fixtures),
        ...(w.cups || []).flatMap((c) => c.fixtures),
      ].filter((f) => !f.score && f.year === w.year && f.round <= SEASON_ROUNDS);
      const first = Math.min(...all.map(fixtureDay));
      return all.filter((f) => fixtureDay(f) === first).length;
    };

    it('breaks a same-day tie by id whatever the list order, within and across collections', () => {
      const late = fx('b', 3, 'league');
      const early = fx('a', 3, 'league');
      const w1 = build([late, early]);
      expect(tied(w1)).toBe(2);
      expect(nextOwnFixture(w1)).toBe(early);
      expect(nextOwnFixture(w1)).toBe(nextOwnFixtureCopySort(w1));

      // europe and cup ties share the midweek offset, so round 3 puts both on day 18.
      const euro = fx('z-euro', 3, 'europe');
      const cup = fx('c-cup', 3, 'cup');
      const w2 = build([fx('m', 9, 'league')], [[euro]], [[cup]]);
      expect(tied(w2)).toBe(2);
      expect(nextOwnFixture(w2)).toBe(cup);
      expect(nextOwnFixture(w2)).toBe(nextOwnFixtureCopySort(w2));

      const w3 = build(
        [fx('m', 9, 'league')],
        [[fx('c-euro', 3, 'europe')]],
        [[fx('z-cup', 3, 'cup')]],
      );
      expect(nextOwnFixture(w3)).toBe(w3.europe[0].fixtures[0]);
      expect(nextOwnFixture(w3)).toBe(nextOwnFixtureCopySort(w3));
    });

    it('finds an eligible fixture that sits only in a cup collection, and the earliest one across cups', () => {
      const onlyCup = fx('cup-1', 5, 'cup');
      const w1 = build(
        [fx('done', 1, 'league')].map((f) => ({
          ...f,
          score: { home: 1, away: 0 } as Fixture['score'],
        })),
        [],
        [[onlyCup]],
      );
      expect(nextOwnFixture(w1)).toBe(onlyCup);
      expect(nextOwnFixture(w1)).toBe(nextOwnFixtureCopySort(w1));

      // a cup tie on the midweek day before round 5 beats the round 5 league match
      const w2 = build([fx('l', 5, 'league')], [], [[fx('c2', 5, 'cup')], [fx('c1', 4, 'cup')]]);
      expect(nextOwnFixture(w2)).toBe(w2.cups![1].fixtures[0]);
      expect(nextOwnFixture(w2)).toBe(nextOwnFixtureCopySort(w2));

      const w3 = build([], [], [[fx('d', 6, 'cup')], [fx('c', 6, 'cup')]]);
      expect(tied(w3)).toBe(2);
      expect(nextOwnFixture(w3)).toBe(w3.cups![1].fixtures[0]);
      expect(nextOwnFixture(w3)).toBe(nextOwnFixtureCopySort(w3));
    });
  });
});
