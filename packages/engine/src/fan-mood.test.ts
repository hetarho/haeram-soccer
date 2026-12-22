import { message as sourceMessage } from '../../contracts/src/messages';
import { describe, expect, it } from 'vitest';
import type { MatchRecord, OwnerTrait, SeasonArchive, World } from '../../contracts/src/types';
import { operate } from './operations';
import {
  fanMoodAfterLeagueMatch,
  fanMoodClose,
  fanMoodIdentity,
  fanMoodInjection,
  fanMoodDividend,
  fanMoodMovers,
  fanMoodRound,
  fanMoodTransfer,
} from './fan-mood';
import { ownerClose } from './owner';
import { FAN_MOOD } from './owner-config';
import { transferWindowDays } from './transfer-window';
import { SEASON_END_DAY } from './calendar';
import { activePlayers, clubOf, overall } from './player-state';
import { recordTransfer } from './transfer-records';
import { withOwner } from './testing';
import { careerWorld } from './career.testkit';

/** A taken-over career at 팬 민심 `mood`, holding `traits`. */
function world(mood: number = FAN_MOOD.start, traits: OwnerTrait[] = []) {
  const w = careerWorld({ seed: 'fan-mood' });
  withOwner(w, { fanMood: mood, traits, fortune: '100000000000' });
  w.income = '0';
  w.expense = '0';
  return w;
}
/** An own league result, `own`–`other`, at home or away. */
function result(w: World, own: number, other: number, home = true, kind = 'league') {
  const opponent = w.clubs.find((c) => c.id !== w.playerClub)!.id;
  return {
    id: `league:${own}:${other}`,
    kind,
    home: home ? w.playerClub : opponent,
    away: home ? opponent : w.playerClub,
    score: home ? { home: own, away: other } : { home: other, away: own },
  } as MatchRecord;
}
const mood = (w: World) => w.owner!.fanMood;

describe('팬 민심 by league results and the ticket price (→OWNER-12)', () => {
  it('moves +1, 0 and −1 by result, and only for league games', () => {
    const w = world();
    fanMoodAfterLeagueMatch(w, result(w, 2, 0));
    expect(mood(w)).toBe(61);
    fanMoodAfterLeagueMatch(w, result(w, 1, 1, false));
    expect(mood(w)).toBe(61);
    fanMoodAfterLeagueMatch(w, result(w, 0, 3, false));
    expect(mood(w)).toBe(60);
    fanMoodAfterLeagueMatch(w, result(w, 0, 3, true, 'cup'));
    expect(mood(w)).toBe(60);
    // Results move it silently; only named drivers leave a mover.
    expect(fanMoodMovers(w)).toEqual([]);
  });
  it('costs 0.2 a home league match per preset step above the default price', () => {
    const prepared = world();
    for (const [ticket, change] of [
      [0.05, 0],
      [0.035, 0],
      [0.08, -0.2],
      [0.1, -0.2],
      [0.12, -0.4],
    ] as const) {
      const w = structuredClone(prepared);
      w.ticket = ticket;
      fanMoodAfterLeagueMatch(w, result(w, 1, 1));
      expect(mood(w)).toBeCloseTo(60 + change, 5);
      fanMoodAfterLeagueMatch(w, result(w, 1, 1, false));
      expect(mood(w)).toBeCloseTo(60 + change, 5);
    }
  });
  it('scales every drop by 0.7 for 팬들의 친구, never a rise', () => {
    const w = world(FAN_MOOD.start, ['fansFriend']);
    w.ticket = 0.12;
    fanMoodAfterLeagueMatch(w, result(w, 0, 1));
    expect(mood(w)).toBeCloseTo(60 - 0.7 - 0.4 * 0.7, 5);
    const rise = world(FAN_MOOD.start, ['fansFriend']);
    fanMoodAfterLeagueMatch(rise, result(rise, 1, 0, false));
    expect(mood(rise)).toBe(61);
  });
});

describe('the drift and 퇴진 압박 (→OWNER-12/13)', () => {
  it('drifts 2% of the gap toward the start each settled round', () => {
    const high = world(80),
      low = world(40);
    fanMoodRound(high);
    fanMoodRound(low);
    expect(mood(high)).toBe(79.6);
    expect(mood(low)).toBe(40.4);
  });
  it('counts rounds below the floor, resets at the floor and forces the owner out at 8', () => {
    const w = world(5);
    for (let round = 1; round < FAN_MOOD.rounds; round++) fanMoodRound(w);
    expect(w.owner!.fanCrisis).toEqual({ rounds: FAN_MOOD.rounds - 1 });
    expect(w.ended).toBeUndefined();
    expect(w.inbox!.filter((item) => item.title.startsWith('퇴진 압박'))).toHaveLength(1);
    fanMoodRound(w);
    expect(w.ended).toBe('fans');
    expect(w.events.at(-1)!.kind).toBe('owner-ousted');
    // An ended career counts nothing more.
    const after = structuredClone(w.owner);
    fanMoodRound(w);
    expect(w.owner).toEqual(after);
    const back = world(5);
    for (let round = 1; round <= 3; round++) fanMoodRound(back);
    back.owner!.fanMood = FAN_MOOD.floor;
    fanMoodRound(back);
    expect(back.owner!.fanCrisis).toBeUndefined();
    back.owner!.fanMood = 5;
    fanMoodRound(back);
    expect(back.owner!.fanCrisis).toEqual({ rounds: 1 });
  });
});

describe('the season close and its record (→OWNER-12, OWNER-17)', () => {
  /** The archive the close just wrote, with what the test names. */
  const archive = (w: World, season: Partial<SeasonArchive>) => {
    const own = clubOf(w);
    w.history.push({
      year: w.year,
      tier: own.tier,
      group: own.group,
      rank: 5,
      champions: [],
      europe: [],
      standings: [],
      ...season,
    } as SeasonArchive);
  };
  it('adds 15 a title, 10 a promotion and takes 15 for a relegation', () => {
    const champion = world(40),
      own = clubOf(champion);
    own.tier = 1;
    archive(champion, {
      tier: 2,
      rank: 1,
      champions: [{ country: own.country, club: 'other', cup: champion.playerClub }],
      europe: [
        { kind: 'cwc', name: '컵위너스컵', winner: champion.playerClub, field: 32 },
      ] as SeasonArchive['europe'],
    });
    fanMoodClose(champion);
    expect(mood(champion)).toBe(40 + 3 * FAN_MOOD.title + FAN_MOOD.promotion);
    expect(fanMoodMovers(champion).map((e) => e.title)).toEqual([
      '승격',
      '컵위너스컵 우승',
      '컵 우승',
      '리그 우승',
    ]);
    const relegated = world();
    clubOf(relegated).tier = 2;
    archive(relegated, { tier: 1 });
    fanMoodClose(relegated);
    expect(mood(relegated)).toBe(60 + FAN_MOOD.relegation);
  });
  it('takes 10 for last place in the lowest professional division only', () => {
    const last = (tier: number) => {
      const w = world(),
        own = clubOf(w);
      own.tier = tier;
      archive(w, {
        tier,
        group: 0,
        rank: 3,
        standings: [
          [0, tier, 0, 50, 0, 0],
          [1, tier, 0, 40, 0, 0],
          [2, tier, 0, 30, 0, 0],
          [3, tier + 1, 0, 90, 0, 0],
        ],
      });
      fanMoodClose(w);
      return mood(w);
    };
    // England's professional pyramid has four divisions, the last at tier 3.
    expect(last(3)).toBe(60 + FAN_MOOD.lastInLowest);
    expect(last(2)).toBe(60);
  });
  it('takes the last-place amount for third of three in the domestic archived division', () => {
    // Synthetic clubs in Germany's lowest tier and Italy's corresponding group.
    const tier = 2;
    const clubs = ['GER', 'GER', 'GER', 'ITA', 'ITA', 'ITA'].map((country, index) => ({
      id: `${country}-${index}`,
      country,
      tier,
      group: 0,
    }));
    const w = {
      year: 1950,
      round: 46,
      currency: 'DEM',
      playerClub: clubs[2].id,
      clubs,
      history: [],
      events: [],
    } as unknown as World;
    withOwner(w);
    archive(w, {
      rank: 3,
      standings: [50, 40, 30, 55, 45, 35].map((points, index) => [index, tier, 0, points, 0, 0]),
    });
    fanMoodClose(w);
    expect(mood(w)).toBe(FAN_MOOD.start + FAN_MOOD.lastInLowest);
  });
  it('records the owner’s season at each close, the season that ended the career too', () => {
    const w = world();
    w.owner!.dividendShare = 50;
    w.income = '1000000';
    w.expense = '600000';
    operate(w, { type: 'owner-inject', amount: '300000' });
    w.calendar = { day: SEASON_END_DAY + 1 };
    ownerClose(w);
    archive(w, {});
    fanMoodClose(w);
    const sum = (kind: string) =>
      w.events
        .filter((e) => e.kind === kind)
        .reduce((total, e) => total + BigInt(e.amount!), 0n)
        .toString();
    expect(w.owner!.seasonRecords).toEqual([
      {
        year: w.year,
        currency: w.currency,
        fortune: w.owner!.fortune,
        business: '0',
        living: sum('owner-living'),
        injected: '300000',
        dividend: '200000',
        fanMood: mood(w),
      },
    ]);
    w.ended = 'owner';
    const excluded = { kind: 'owner-living', title: '', detail: '', round: 1, amount: 'invalid' };
    w.events.push(
      { ...excluded, year: w.year - 1, currency: w.currency },
      { ...excluded, year: w.year, currency: 'other' },
    );
    const before = mood(w);
    archive(w, { rank: 1 });
    fanMoodClose(w);
    expect(w.owner!.seasonRecords).toHaveLength(2);
    expect(w.owner!.seasonRecords[1]).toEqual(w.owner!.seasonRecords[0]);
    expect(mood(w)).toBe(before);
  });
});

describe('the owner’s money and 팬 민심 (→OWNER-9/11/12)', () => {
  it('adds 1 per 1% of last season’s turnover an injection, at most 10', () => {
    const w = world();
    // In the takeover season the turnover is the bought club's last income (→ECON-36).
    w.owner!.takeover.lastIncome = '1000000';
    operate(w, { type: 'owner-inject', amount: '30000' });
    expect(mood(w)).toBe(63);
    operate(w, { type: 'owner-inject', amount: '500000' });
    expect(mood(w)).toBe(73);
    expect(fanMoodMovers(w, 1)[0]!.title).toBe('구단주 자금 투입');
    // With no turnover known yet, an injection counts the most; the takeover's last income
    // counts only in the takeover season.
    const fresh = world();
    operate(fresh, { type: 'owner-inject', amount: '1' });
    expect(mood(fresh)).toBe(60 + FAN_MOOD.injection.max);
    const later = world();
    later.owner!.takeover = { ...later.owner!.takeover, year: later.year - 1, lastIncome: '1' };
    operate(later, { type: 'owner-inject', amount: '1' });
    expect(mood(later)).toBe(60 + FAN_MOOD.injection.max);
  });
  it('takes 0.5 per 1% of the season’s turnover a dividend, 0.7 for 팬들의 친구', () => {
    for (const [traits, expected] of [
      [[], 60 + 20 * FAN_MOOD.dividend.perPercent],
      [['fansFriend'], 60 + 20 * FAN_MOOD.dividend.perPercent * FAN_MOOD.friendly],
    ] as const) {
      const w = world(FAN_MOOD.start, [...traits]);
      w.owner!.dividendShare = 50;
      w.income = '1000000';
      w.expense = '600000';
      w.calendar = { day: SEASON_END_DAY + 1 };
      ownerClose(w);
      expect(mood(w)).toBeCloseTo(expected, 5);
    }
  });
});

describe('transfers and identity (→OWNER-12, KIT-9)', () => {
  it('adds 5 for a fee above the club’s previous record, never for the first or a loan', () => {
    const w = world(),
      [a, b, c, d] = activePlayers(w);
    const sign = (player: typeof a, fee: string, loan = false) =>
      fanMoodTransfer(w, recordTransfer(w, { direction: 'in', loan, player: player!, fee })!);
    sign(a, '1000000');
    expect(mood(w)).toBe(60);
    sign(b, '3000000', true);
    expect(mood(w)).toBe(60);
    sign(c, '2000000');
    expect(mood(w)).toBe(60);
    sign(d, '3000001');
    expect(mood(w)).toBe(60 + FAN_MOOD.recordSigning);
  });
  it('takes 4 for selling one of the three highest-OVR players, ties counting against it', () => {
    const sell = (place: number, lift = true) => {
      const w = world(),
        squad = [...activePlayers(w)].sort((x, y) => overall(y) - overall(x));
      // Three clear leaders above a squad of near equals.
      if (lift)
        squad.slice(0, 3).forEach((p, i) => {
          for (const key of Object.keys(p.attrs) as (keyof typeof p.attrs)[])
            p.attrs[key] += 30 - 10 * i;
        });
      const player = squad[place]!;
      player.status = 'sold';
      fanMoodTransfer(
        w,
        recordTransfer(w, { direction: 'out', loan: false, player, fee: '1000' })!,
      );
      return mood(w);
    };
    expect(sell(2)).toBe(60 + FAN_MOOD.starSale.change);
    expect(sell(3)).toBe(60);
    // Without clear leaders the third place is shared by equals: none of them is a star.
    expect(sell(5, false)).toBe(60);
  });
  it('drops at most once a window, retaining the last window across save/reload and years', () => {
    let w = world();
    // Four prepared stars suffice: this unit exercises the transfer hook, never world progression.
    w.players = [...activePlayers(w)].slice(0, 4);
    w.players.forEach((p, i) => {
      for (const key of Object.keys(p.attrs) as (keyof typeof p.attrs)[])
        p.attrs[key] = 90 - i * 10;
    });
    const sell = (index: number) => {
      const player = w.players[index]!;
      player.status = 'sold';
      fanMoodTransfer(
        w,
        recordTransfer(w, { direction: 'out', loan: false, player, fee: '1000' })!,
      );
    };
    sell(0);
    expect(mood(w)).toBe(FAN_MOOD.start + FAN_MOOD.starSale.change);
    expect(w.owner!.starSaleWindow).toEqual({ year: w.year, kind: 'summer' });
    w = JSON.parse(JSON.stringify(w)) as World;
    sell(1);
    expect(mood(w)).toBe(FAN_MOOD.start + FAN_MOOD.starSale.change);
    expect(fanMoodMovers(w)).toHaveLength(1);
    w.calendar = { day: transferWindowDays(w.year).winterOpen };
    sell(2);
    expect(mood(w)).toBe(FAN_MOOD.start + 2 * FAN_MOOD.starSale.change);
    expect(w.owner!.starSaleWindow).toEqual({ year: w.year, kind: 'winter' });
    w.year++;
    w.calendar = { day: transferWindowDays(w.year).winterOpen };
    sell(3);
    expect(mood(w)).toBe(FAN_MOOD.start + 3 * FAN_MOOD.starSale.change);
  });
  it('takes 20 for adopting a designer draft', () => {
    const w = world();
    fanMoodIdentity(w);
    expect(mood(w)).toBe(60 + FAN_MOOD.identity);
    expect(fanMoodMovers(w)[0]!.title).toBe('구단 정체성 변경');
  });
});

// Frozen pre-extraction arithmetic from a16e6d81; exact values/events must not be recalibrated.
function legacyMood(before: number, change: number, friendly: boolean) {
  const scaled = change < 0 && friendly ? change * FAN_MOOD.friendly : change;
  return Math.round(Math.max(FAN_MOOD.min, Math.min(FAN_MOOD.max, before + scaled)) * 100) / 100;
}
function legacyPercent(amount: bigint, turnover: bigint | undefined) {
  if (turnover === undefined || turnover <= 0n) return undefined;
  return Number((amount * 10000n) / turnover) / 100;
}
function capitalState(before: number, friendly: boolean, turnover?: string): World {
  return {
    year: 1970,
    round: 3,
    currency: 'GBP-LSD',
    playerClub: 'synthetic',
    income: turnover ?? '0',
    expense: '0',
    cash: '12345',
    history: [],
    events: [],
    owner: {
      fanMood: before,
      fortune: '54321',
      traits: friendly ? ['fansFriend'] : [],
      takeover: { year: 1970, lastIncome: turnover },
    },
  } as unknown as World;
}
it('preserves pre-extraction capital-hook stored values, complete events and all other state at boundaries', () => {
  let cases = 0;
  for (const before of [0, 0.005, 1, 59.995, 60, 99, 99.995, 100])
    for (const friendly of [false, true])
      for (const turnover of [undefined, '0', '100000', '3330000'])
        for (const amount of [0n, 1n, 9999n, 10000n, 3330000n])
          for (const kind of ['injection', 'dividend'] as const) {
            const w = capitalState(before, friendly, turnover),
              expected = structuredClone(w);
            if (kind === 'dividend' && amount === 0n) {
              fanMoodDividend(w, amount);
              expect(w).toEqual(expected);
              cases++;
              continue;
            }
            const percent = legacyPercent(
              amount,
              turnover === undefined ? undefined : BigInt(turnover),
            );
            const change =
              kind === 'injection'
                ? percent === undefined
                  ? FAN_MOOD.injection.max
                  : Math.min(FAN_MOOD.injection.max, percent * FAN_MOOD.injection.perPercent)
                : (percent ?? 100) * FAN_MOOD.dividend.perPercent;
            const after = legacyMood(before, change, friendly),
              moved = after - before;
            expected.owner!.fanMood = after;
            const detail =
              kind === 'injection'
                ? percent === undefined
                  ? sourceMessage('copy.fan_mood.c084fa3596')
                  : sourceMessage('copy.fan_mood.f85507dce3', { p0: percent.toFixed(1) })
                : sourceMessage('copy.fan_mood.65d2c22e42', { p0: (percent ?? 100).toFixed(1) });
            expected.events.push({
              year: w.year,
              round: w.round,
              kind: 'fan-mood',
              title: sourceMessage(
                kind === 'injection' ? 'copy.fan_mood.3881f2a2d6' : 'copy.fan_mood.eb9f33a674',
              ),
              detail: sourceMessage('copy.fan_mood.8447102cff', {
                p0: detail,
                p1: moved >= 0 ? '+' : '−',
                p2: Math.abs(moved).toFixed(1),
                p3: after.toFixed(1),
              }),
            });
            if (kind === 'injection') fanMoodInjection(w, amount);
            else fanMoodDividend(w, amount);
            expect(w).toEqual(expected);
            cases++;
          }
  expect(cases).toBe(640);
});
it('keeps actual capital-hook live-owner guards and zero/negative dividend guards unchanged', () => {
  const noOwner = capitalState(60, false);
  delete noOwner.owner;
  const ended = capitalState(60, false);
  ended.ended = 'owner';
  const bankrupt = capitalState(60, false);
  bankrupt.bankrupt = { year: 1970, round: 0 } as World['bankrupt'];
  for (const w of [noOwner, ended, bankrupt]) {
    const before = structuredClone(w);
    fanMoodInjection(w, 10n);
    fanMoodDividend(w, 10n);
    expect(w).toEqual(before);
  }
  const zero = capitalState(60, false),
    before = structuredClone(zero);
  fanMoodDividend(zero, 0n);
  fanMoodDividend(zero, -1n);
  expect(zero).toEqual(before);
});
it('preserves exact boundary projection for a non-capital named driver too', () => {
  for (const before of [0, 0.005, 59.995, 60, 99.995, 100])
    for (const friendly of [false, true]) {
      const w = capitalState(before, friendly);
      fanMoodIdentity(w);
      expect(w.owner!.fanMood).toBe(legacyMood(before, FAN_MOOD.identity, friendly));
    }
});
