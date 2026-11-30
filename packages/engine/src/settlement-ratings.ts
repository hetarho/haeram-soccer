/** Settlement ratings, slot places and the per-settlement club facts (→WORLD-16). */
import type { Club, Player, World } from '../../contracts/src/types';
import { npcWageBill, npcWageLimit } from './books';
import { freshSlotOvr } from './player-state';
import { FORMATIONS, mainOvr, type Slot } from './player';
import { clubRegistration } from './registration';

export type ClubFacts = {
  registration: ReturnType<typeof clubRegistration>;
  limit: bigint | undefined;
  bill: bigint;
};
export type Settlement = {
  clubs: Map<string, ClubFacts>;
  returns: Map<string, number>;
  ratings: SettlementRatings;
};

/** Each formation slot object's place in a rating row, by identity; main OVR takes the last place. */
const SLOT_PLACES = new Map<Slot, number>();
for (const formation of Object.values(FORMATIONS))
  for (const slot of formation.slots)
    if (!SLOT_PLACES.has(slot)) SLOT_PLACES.set(slot, SLOT_PLACES.size);
const MAIN_PLACE = SLOT_PLACES.size,
  ROW = MAIN_PLACE + 1;

/**
 * One atomic settlement's ratings; none outlive it. Each player has a row of one place per formation
 * slot object and one for main OVR (NaN until read); a slot outside the formations keeps a map.
 */
export class SettlementRatings {
  private rows = new Map<Player, number>();
  private values: Float64Array;
  private used = 0;
  private others = new Map<Player, Map<Slot, number>>();
  private lastSlot: Slot | undefined;
  private lastPlace = MAIN_PLACE;
  /** The last player read and his row, so a run of reads for one player skips the row map. */
  private lastPlayer: Player | undefined;
  private lastRow = 0;

  constructor(players = 64) {
    this.values = new Float64Array(ROW * Math.max(1, players)).fill(NaN);
  }

  /** A missing slot means main-position OVR. */
  of(p: Player, slot?: Slot): number {
    let place = MAIN_PLACE;
    if (slot) {
      if (slot === this.lastSlot) place = this.lastPlace;
      else {
        const known = SLOT_PLACES.get(slot);
        if (known === undefined) return this.other(p, slot);
        this.lastSlot = slot;
        this.lastPlace = place = known;
      }
    }
    const row = this.rowOf(p);
    const cached = this.values[row + place]!;
    // NaN marks an unread place; a NaN rating is simply read again.
    if (cached === cached) return cached;
    const value = slot ? freshSlotOvr(p, slot) : mainOvr(p);
    this.values[row + place] = value;
    return value;
  }

  /**
   * Each slot's best rating over `players`, exactly `Math.max(0, ...players.map((p) => of(p, slot)))`:
   * each player's row is read once and each slot's place resolved once; the running maximum starts at
   * +0, so a -0 rating leaves +0 and a NaN rating makes the slot's best NaN, as `Math.max` does.
   */
  bests(players: readonly Player[], slots: readonly Slot[]): number[] {
    const places: number[] = [];
    for (const slot of slots) {
      const place = SLOT_PLACES.get(slot);
      if (place === undefined)
        return slots.map((s) => Math.max(0, ...players.map((p) => this.of(p, s))));
      places.push(place);
    }
    const best = slots.map(() => 0);
    for (const p of players) {
      const row = this.rowOf(p);
      for (let s = 0; s < places.length; s++) {
        const at = row + places[s]!;
        let value = this.values[at]!;
        if (value !== value) this.values[at] = value = freshSlotOvr(p, slots[s]!);
        const current = best[s]!;
        if (current !== current) continue;
        if (value > current || value !== value) best[s] = value;
      }
    }
    return best;
  }

  /** A moved player's ratings are read afresh. */
  forget(p: Player) {
    if (p === this.lastPlayer) this.lastPlayer = undefined;
    this.rows.delete(p);
    this.others.delete(p);
  }

  private rowOf(p: Player) {
    if (p === this.lastPlayer) return this.lastRow;
    let row = this.rows.get(p);
    if (row === undefined) {
      if (this.used === this.values.length) {
        const values = new Float64Array(this.values.length * 2).fill(NaN);
        values.set(this.values);
        this.values = values;
      }
      this.rows.set(p, (row = this.used));
      this.used += ROW;
    }
    this.lastPlayer = p;
    this.lastRow = row;
    return row;
  }

  private other(p: Player, slot: Slot) {
    let scores = this.others.get(p);
    const cached = scores?.get(slot);
    if (cached !== undefined) return cached;
    const value = freshSlotOvr(p, slot);
    if (!scores) this.others.set(p, (scores = new Map()));
    scores.set(slot, value);
    return value;
  }
}

/** A missing slot means main-position OVR. No ratings outlive this atomic settlement. */
export const rating = (p: Player, settlement?: Settlement, slot?: Slot) =>
  settlement ? settlement.ratings.of(p, slot) : slot ? freshSlotOvr(p, slot) : mainOvr(p);

export function clubFacts(w: World, club: Club, settlement?: Settlement): ClubFacts {
  const cached = settlement?.clubs.get(club.id);
  if (cached) return cached;
  const facts = {
    registration: clubRegistration(club, w.year, w.squads?.[club.id] ?? []),
    limit: npcWageLimit(w, club),
    bill: npcWageBill(w, club),
  };
  settlement?.clubs.set(club.id, facts);
  return facts;
}

export function reservedReturns(w: World, club: string, settlement?: Settlement) {
  if (settlement) return settlement.returns.get(club) ?? 0;
  let count = 0;
  // Memory holds every record with a loan (`isColdPlayerRecord`, →SAVE-32).
  for (const record of Object.values(w.playerRecords ?? {}))
    if (record.loan?.club === club) count++;
  return count;
}
