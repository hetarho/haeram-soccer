/** Listings: the players a club offers before anyone asks, and the sell-down order (→WORLD-16). */
import type { Club, Line, Player, World } from '../../contracts/src/types';
import { distressSalePlan, forcedSales } from './distress';
import { npcDebt, npcFixedCosts } from './books';
import { marketValueAt } from './market-prices';
import { compareMoney, NPC_MARKET, sellableLines } from './npc-market';
import { LINE_MINIMUM, lineOf } from './player';
import { compareIds } from './primitives';
import { SQUAD_MINIMUM } from './squad-size';
import { clubFacts, rating, type Settlement } from './settlement-ratings';
import { NPC_SQUAD } from './world';
import { SALE_FACTOR_VALUES } from './transfer-policy';

/** Why a club offers a player before anyone asks (→WORLD-16); a listed player comes first on ties. */
export type ListingReason = 'forced-sale' | 'sell-down' | 'surplus' | 'blocked' | 'final-season';
export type Listing = {
  club: Club;
  player: Player;
  loan: boolean;
  reason: ListingReason;
};

/** A sell-down candidate's facts, in the seller's money (→WORLD-16). */
export interface SellDownRow {
  id: string;
  value: bigint;
  wage: bigint;
  age: number;
  finalSeason: boolean;
}
/**
 * Whom a club over its funded envelope can best spare first (→WORLD-16): the lowest value for his
 * wage, then aged 30 or over, then in his final contract season, then the highest-paid.
 */
export function compareSellDown(a: SellDownRow, b: SellDownRow) {
  // Value per wage ascending, compared exactly; an unpaid player costs nothing to keep and goes last.
  if (a.wage === 0n || b.wage === 0n) {
    if (a.wage !== b.wage) return a.wage === 0n ? 1 : -1;
  } else {
    const left = a.value * b.wage,
      right = b.value * a.wage;
    if (left !== right) return left < right ? -1 : 1;
  }
  const veteran = SALE_FACTOR_VALUES.veteranAge;
  return (
    Number(b.age >= veteran) - Number(a.age >= veteran) ||
    Number(b.finalSeason) - Number(a.finalSeason) ||
    compareMoney(a.wage, b.wage) ||
    compareIds(a.id, b.id)
  );
}

/** Players a club offers before anyone asks, by id: its sell-down, surplus, blocked and expiring. */
export function listings(
  w: World,
  clubs: Club[],
  settlement: Settlement,
  signed: ReadonlyMap<string, string>,
) {
  const listed = new Map<string, Listing>();
  for (const c of clubs) {
    const players = w.squads![c.id]!;
    const { limit, bill: wages } = clubFacts(w, c, settlement);
    let bill = wages;
    const sellDown = limit !== undefined && bill > limit;
    const row = (p: Player): SellDownRow => ({
      id: p.id,
      value: BigInt(marketValueAt(c.country, w.year, c.tier, p)),
      wage: BigInt(p.wage),
      age: w.year - p.born,
      finalSeason: p.until <= w.year,
    });
    // Each player's main OVR and line, read once; the squad stays as it is while listings are read.
    const count = players.length,
      ovrs = new Float64Array(count),
      playerLines: Line[] = [];
    for (let i = 0; i < count; i++) {
      ovrs[i] = rating(players[i]!, settlement);
      playerLines.push(lineOf(players[i]!.position));
    }
    const sellable = sellableLines(players);
    // `npcCanSell` read from the squad's line counts.
    const canSell = (p: Player) =>
      !p.loanUntil && p.retiring === undefined && sellable[lineOf(p.position)];
    const forced = forcedSales(c.books?.distress)
      ? distressSalePlan(
          players,
          npcDebt(w, c),
          npcFixedCosts(w, c),
          (p) => row(p).value,
          (remaining, p) =>
            canSell(p) &&
            remaining.length > Math.max(SQUAD_MINIMUM, NPC_MARKET.minimum) &&
            remaining.filter((q) => lineOf(q.position) === lineOf(p.position)).length >
              LINE_MINIMUM[lineOf(p.position)],
        )
      : [];
    const forcedIds = new Set(forced.map((p) => p.id));
    // The same comparisons over the same starting order, so the same ranking; forced sales first.
    const ordered = players.map((_, i) => i);
    if (sellDown) {
      const rows = players.map(row);
      ordered.sort((a, b) => compareSellDown(rows[a]!, rows[b]!));
    } else
      ordered.sort((a, b) => ovrs[a]! - ovrs[b]! || compareIds(players[a]!.id, players[b]!.id));
    const ranked = forced.length
      ? [
          ...forced.map((p) => players.indexOf(p)),
          ...ordered.filter((i) => !forcedIds.has(players[i]!.id)),
        ]
      : ordered;
    const remaining = [...players];
    let surplus = Math.max(0, players.length - NPC_SQUAD.size);
    for (const i of ranked) {
      const p = players[i]!,
        line = playerLines[i]!,
        isForced = forcedIds.has(p.id);
      if (!canSell(p)) continue;
      if (
        sellDown &&
        (remaining.length <= Math.max(SQUAD_MINIMUM, NPC_MARKET.minimum) ||
          remaining.filter((q) => lineOf(q.position) === line).length <= LINE_MINIMUM[line])
      )
        continue;
      const bar = ovrs[i]! + NPC_MARKET.blocked;
      let above = 0;
      for (let j = 0; j < count; j++) if (playerLines[j] === line && ovrs[j]! >= bar) above++;
      const blocked = above >= LINE_MINIMUM[line];
      if (!isForced && (sellDown ? bill <= limit! : !(surplus > 0 || blocked || p.until <= w.year)))
        continue;
      const loan =
        !isForced && !sellDown && (blocked || surplus > 0) && w.year - p.born <= NPC_MARKET.loanAge;
      if (signed.get(p.id) === c.id && !loan && !sellDown && !isForced) continue;
      listed.set(p.id, {
        club: c,
        player: p,
        loan,
        reason: isForced
          ? 'forced-sale'
          : sellDown
            ? 'sell-down'
            : blocked
              ? 'blocked'
              : surplus > 0
                ? 'surplus'
                : 'final-season',
      });
      if (sellDown || isForced) {
        remaining.splice(remaining.indexOf(p), 1);
        bill -= BigInt(p.wage);
      } else if (surplus > 0) surplus--;
    }
  }
  return listed;
}
