// The 단장's money bar, the upgrades and pending bids it caps, and the room he makes by listing surplus players.
import { message as sourceMessage } from '../../contracts/src/messages';
import type { Line, Player, TransferBid, World } from '../../contracts/src/types';
import { LINES } from '../../contracts/src/player';
import { currentDay } from './calendar';
import { compareIds, ratio } from './primitives';
import { activePlayers, clubOf, lineOfPlayer, overall, formationOf } from './player-state';
import { marketWageAt } from './market-prices';
import { ownStarters } from './world';
import { delegatePlan, planLabel, spendingStance, type SpendingStance } from './delegation';
import { actedLevel, delegateOf, requestOf } from './delegation-info';
import { bidCeiling, directorTrait } from './director-bidding';
import { distressArrivalAllowed } from './distress';
import { pushInbox } from './inbox';
import { isDelegated } from './responsibilities';
import { setTransferStance, transferStance } from './transfers';
import {
  atSlot,
  isOpen,
  joinedThisWindow,
  lineStarters,
  playsAt,
  SIGNING_CONFIG,
  UPGRADE_MEASURE,
  windowBids,
  windowOpening,
  type SigningNeed,
  type UpgradeNeed,
} from './signing-core';

/**
 * The money bar reads live spendable money at the current wage bill for two seasons. None at the steps without a bar or when nothing is left.
 */
function barMoney(w: World) {
  const plan = delegatePlan(w, 'recruitment'),
    money = BigInt(plan.left);
  return plan.stance.signing.bar && money > 0n ? { money, seasons: 2n } : undefined;
}
/**
 * The 단장's money bar (→CLUB-33, →ECON-33), at the 선수 영입 steps he acts on with one (넉넉히,
 * 아낌없이): the highest OVR whose market wage at our division for a player aged `barAge` (→CLUB-25),
 * for two seasons, fits the spendable money left at the current
 * wage bill; none at the other steps or when not even the lowest fits. As NPC clubs read the level
 * a place can carry (`affordableLevel`), on money.
 */
export function moneyBar(w: World): number | undefined {
  const read = barMoney(w),
    template = activePlayers(w)[0];
  if (read === undefined || !template) return undefined;
  const club = clubOf(w),
    regular: Player = { ...template, born: w.year - SIGNING_CONFIG.barAge, potential: 0 },
    fits = (ovr: number) =>
      BigInt(marketWageAt(club.country, w.year, club.tier, regular, ovr)) * read.seasons <=
      read.money;
  let low = 1,
    high = 99;
  if (!fits(low)) return undefined;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}
/** Whether an upgrade need's measure stands more than its margin below the money bar (→CLUB-33). */
export const belowBar = (need: SigningNeed, bar: number | undefined) =>
  bar !== undefined && need.kind === 'upgrade' && bar - need.level > need.margin;
/**
 * The squad as the window open on `day` found it: this window's arrivals taken out and the players
 * sold in it back, read from their recorded moves. Injuries, unhappiness and the tactic stay as now.
 */
function squadAtOpening(w: World, day: number): World {
  const opening = windowOpening(w, day),
    inWindow = ({ year, day: at }: { year: number; day: number }) =>
      year === w.year && at >= opening && at <= day,
    arrived = new Set(
      (w.recruitmentArrivals ?? []).filter(({ at }) => inWindow(at)).map(({ player }) => player),
    ),
    // A move this season keeps its record in memory (`isColdPlayerRecord`, →SAVE-32).
    left = (p: Player) =>
      p.status === 'sold' &&
      (w.playerRecords?.[p.id]?.moves ?? []).some(
        (move) => move.from === w.playerClub && !move.loan && inWindow(move),
      );
  return {
    ...w,
    players: w.players.map((p) =>
      arrived.has(p.id)
        ? { ...p, status: 'sold' as const }
        : left(p)
          ? { ...p, status: 'active' as const }
          : p,
    ),
  };
}
/**
 * The money bar the window open on `day` is capped by (→CLUB-33): the bar now, or the bar with this
 * window's signings undone when that is higher — the fees they actually paid (a counter's included,
 * read from the recorded transfer facts) back in the cash and out of the season's fees, their wages
 * off the bill, the 단장's open bids withdrawn. What the window's own
 * signings spent never lowers its cap; money the plan lost otherwise (a re-plan on lower income)
 * does, and money it gained raises it.
 */
export function windowBar(w: World, day = currentDay(w)): number | undefined {
  const now = moneyBar(w),
    opening = windowOpening(w, day),
    inWindow = (bid: TransferBid) =>
      bid.direction === 'out' && bid.year === w.year && bid.day >= opening && bid.day <= day,
    bids = w.bids ?? [],
    arrived = new Set(joinedThisWindow(w, day).map((p) => p.id));
  if (!arrived.size && !bids.some((bid) => inWindow(bid) && isOpen(bid))) return now;
  // The fee a signing paid is its recorded fact's: an accepted counter pays `counterFee`, not the bid.
  const refunded = (w.transfers?.facts ?? []).reduce(
    (total, fact) =>
      fact.direction === 'in' &&
      fact.year === w.year &&
      fact.day >= opening &&
      fact.day <= day &&
      fact.currency === w.currency
        ? total + BigInt(fact.fee)
        : total,
    0n,
  );
  const undone: World = {
    ...w,
    cash: (BigInt(w.cash) + refunded).toString(),
    players: w.players.map((p) => (arrived.has(p.id) ? { ...p, status: 'sold' as const } : p)),
    bids: bids.filter((bid) => !(inWindow(bid) && isOpen(bid))),
  };
  const before = moneyBar(undone);
  return before === undefined ? now : now === undefined ? before : Math.max(now, before);
}
/**
 * The XI slots more than `margin` below the money bar (→CLUB-33), each counted once: the slots of the
 * XI the window open on `day` found (`squadAtOpening`), measured by their starters against `bar`
 * (the window's, `windowBar`). An upgrade that lifts one of them leaves it counted, and the money it
 * spent does not lower that bar, so the cap holds through the window; a slot a departure weakened,
 * a signing for a slot never below the bar and a repeated signing for one slot add nothing.
 */
export function slotsBelowBar(
  w: World,
  margin: number,
  bar: number | undefined,
  day = currentDay(w),
) {
  if (bar === undefined) return 0;
  return lineStarters(squadAtOpening(w, day)).filter((s) => bar - s.value > margin).length;
}
/**
 * The window's upgrade cap (→CLUB-33, →ECON-33): the step's, or at 넉넉히 and 아낌없이 the XI slots
 * below the money bar (`slotsBelowBar`) when that is more.
 */
export function upgradeCap(signing: SpendingStance['signing'], belowSlots: number) {
  return signing.barCap ? Math.max(signing.upgrades, belowSlots) : signing.upgrades;
}
/**
 * The upgrade needs (→CLUB-33): every outfield and keeper slot, the weakest starter there first,
 * each measured by its starter or by one of `joined` (this window's arrivals) who beats him there.
 * With a money `bar`, every slot whose measure is more than the margin below it comes first, the
 * weakest first, before the others; a candidate for any of them still beats its measure by the margin.
 */
export function upgradeNeeds(
  w: World,
  margin: number,
  joined: readonly Player[] = [],
  bar?: number,
): SigningNeed[] {
  const slots = formationOf(w.tactic),
    starters = lineStarters(w),
    starting = new Set(starters.map((s) => s.p.id)),
    fresh = UPGRADE_MEASURE.inForce === 'signed' ? joined.filter((p) => !starting.has(p.id)) : [],
    counted = new Set<string>();
  const needs: UpgradeNeed[] = starters
    .sort((a, b) => a.value - b.value || a.slot - b.slot)
    .map((starter) => {
      const position = slots[starter.slot]!.position;
      const arrival = fresh
        .filter((p) => !counted.has(p.id) && playsAt(p, position))
        .map((p) => ({ p, value: atSlot(w, p, starter.slot) }))
        .sort((a, b) => b.value - a.value || compareIds(a.p.id, b.p.id))[0];
      const settling = arrival && arrival.value > starter.value ? arrival : undefined;
      if (settling) counted.add(settling.p.id);
      return {
        kind: 'upgrade' as const,
        line: starter.line,
        slot: starter.slot,
        position,
        measure: settling?.p ?? starter.p,
        level: settling?.value ?? starter.value,
        margin,
      };
    });
  if (bar === undefined) return needs;
  const below = needs
    .filter((need) => belowBar(need, bar))
    .sort((a, b) => a.level - b.level || a.slot - b.slot);
  return [...below, ...needs.filter((need) => !below.includes(need))];
}

/**
 * Our players who joined this season or last (→CLUB-33): every recorded arrival of those seasons,
 * and any player whose joining season is one of them, except the squad the owner took over, who
 * were at the club before him.
 */
function recentJoiners(w: World) {
  const since = w.year - 1,
    takeover = w.owner?.takeover?.year,
    recent = new Set(
      (w.recruitmentArrivals ?? [])
        .filter(({ at }) => at.year >= since)
        .map(({ player }) => player),
    );
  for (const p of activePlayers(w))
    if (p.joined !== undefined && p.joined >= since && p.joined !== takeover) recent.add(p.id);
  return recent;
}
/**
 * At 넉넉히 and 아낌없이 with sales delegated too, a regular look over `trimSquad` players less the
 * listed lists surplus players at 협상 가능 down to it (→CLUB-33, →CLUB-22): outside the manager's XI,
 * aged `trimAge` or over, never loaned, retiring or joined in this window; the least able, then the
 * oldest, then by id. With a money bar (`moneyBar`) the same look also lists, at any squad size,
 * the non-starters aged `trimAge` or over more than `barGap` below it who did not join this season or
 * last, once a signing for their line has joined in this window, never leaving a line's unlisted
 * players below its minimum (→CLUB-40). One report names the
 * look's listings. Listing is no move: it does not wait for his bids.
 */
export function makeRoom(w: World, day = currentDay(w)) {
  if (!spendingStance(w, 'recruitment').signing.makeRoom || !isDelegated(w, 'sales')) return;
  const players = activePlayers(w),
    unlisted = players.filter((p) => transferStance(p) !== 'listed').length,
    bar = moneyBar(w);
  if (unlisted <= SIGNING_CONFIG.trimSquad && bar === undefined) return;
  const starters = new Set(ownStarters(w).map((p) => p.id)),
    arrivals = joinedThisWindow(w, day),
    joined = new Set(arrivals.map((p) => p.id)),
    // The bar lists a weak player only once a signing for his line has joined in this window.
    replaced = new Set(arrivals.map(lineOfPlayer));
  const eligible = players
    .filter(
      (p) =>
        transferStance(p) === 'open' &&
        !p.loanUntil &&
        p.retiring === undefined &&
        !starters.has(p.id) &&
        !joined.has(p.id) &&
        w.year - p.born >= SIGNING_CONFIG.trimAge,
    )
    .sort((a, b) => overall(a) - overall(b) || a.born - b.born || compareIds(a.id, b.id));
  const surplus = eligible.slice(0, Math.max(0, unlisted - SIGNING_CONFIG.trimSquad));
  const lineCount = (line: Line) =>
    players.filter(
      (p) => transferStance(p) !== 'listed' && !surplus.includes(p) && lineOfPlayer(p) === line,
    ).length;
  const left = Object.fromEntries(LINES.map((line) => [line, lineCount(line)])) as Record<
    Line,
    number
  >;
  const weak: Player[] = [],
    recent = recentJoiners(w);
  if (bar !== undefined)
    for (const p of eligible) {
      const line = lineOfPlayer(p);
      if (
        surplus.includes(p) ||
        !replaced.has(line) ||
        overall(p) >= bar - SIGNING_CONFIG.barGap ||
        recent.has(p.id) ||
        left[line] <= SIGNING_CONFIG.lineMinimum[line]
      )
        continue;
      left[line]--;
      weak.push(p);
    }
  const listing = [...surplus, ...weak];
  if (!listing.length) return;
  for (const p of listing) setTransferStance(w, p.id, 'listed');
  const names = listing.map((p) => p.name).join(' · ');
  pushInbox(w, {
    kind: 'staff-report',
    title: sourceMessage('copy.signings.d5ae34d4e2', { p0: listing.length }),
    detail: (surplus.length
      ? sourceMessage('copy.signings.fd697db2c6', {
          p0: unlisted,
          p1: SIGNING_CONFIG.trimSquad,
          p2: names,
        })
      : names
    ).slice(0, 400),
    attention: false,
  });
}
/** How many bids the 단장 may keep pending, by the 선수 영입 step he acts on (→CLUB-33). */
export function pendingLimit(w: World) {
  const level = actedLevel(requestOf(w, 'recruitment'), delegateOf(w).temperament);
  return SIGNING_CONFIG.pendingByStep[level - 1]!;
}
/** His bids of this window still waiting for an answer. */
export const pendingStaffBids = (w: World, day: number) =>
  windowBids(w, day).filter((bid) => bid.staff && isOpen(bid));
/**
 * A negotiator's haggles (→CLUB-41): his latest refused bid for each player, below the bid ceiling
 * and not refused by the player himself (→CLUB-53), which he raises the day after the answer.
 */
export function haggles(w: World, bids: TransferBid[]) {
  if (directorTrait(w) !== 'negotiator') return [];
  const ceiling = BigInt(bidCeiling(w));
  return bids.filter(
    (bid) =>
      bid.staff &&
      bid.status === 'rejected' &&
      bid.refusedBy !== 'player' &&
      !bids.some((later) => later.playerId === bid.playerId && later.day > bid.day) &&
      BigInt(bid.fee) < BigInt(ratio(bid.offer?.fee ?? '0', ceiling, 100n)),
  );
}
/** Whether a bid of his raises his earlier bid for the same player in the window (→CLUB-41). */
export const raises = (bids: TransferBid[], bid: TransferBid) =>
  bids.some(
    (earlier) => earlier.staff && earlier.playerId === bid.playerId && earlier.day < bid.day,
  );
/**
 * The places his bids hold against the step's count (→CLUB-33): those waiting for an answer and a
 * negotiator's haggles waiting for their raise, so no other move takes a raise's place.
 */
export function heldStaffBids(w: World, day: number) {
  const bids = windowBids(w, day).filter((bid) => distressArrivalAllowed(w, bid));
  return [...bids.filter((bid) => bid.staff && isOpen(bid)), ...haggles(w, bids)];
}
/**
 * The one check on the window's upgrade cap (→CLUB-33) that every move opening an upgrade passes —
 * a look's, a negotiator's raise (→CLUB-41) and a mediation's pursuit (→CLUB-39): the upgrades the
 * window holds, signed, waiting for an answer or a haggle waiting for its raise, stay under the cap
 * of the step he acts on. A raise leaves out its own haggle (`raising`), whose upgrade it
 * continues. The refusal when the cap is reached, else undefined.
 */
export function upgradeCapReached(w: World, day: number, raising?: TransferBid) {
  const signing = spendingStance(w, 'recruitment').signing,
    margin = signing.margin,
    cap = upgradeCap(
      signing,
      signing.barCap && margin !== undefined ? slotsBelowBar(w, margin, windowBar(w, day), day) : 0,
    ),
    bids = windowBids(w, day),
    held = [
      ...bids.filter((bid) => bid.status === 'completed' || isOpen(bid)),
      ...haggles(w, bids),
    ];
  if (held.filter((bid) => bid.staff === 'upgrade' && bid !== raising).length < cap)
    return undefined;
  // At 최소한만 and 아껴서 he never upgrades.
  if (!cap) return sourceMessage('delegation.offer.noUpgrades');
  return sourceMessage('delegation.verdict.wrap', {
    reason: sourceMessage('delegation.verdict.upgradeCap', { cap }),
    plan: planLabel(w, 'recruitment'),
  });
}
