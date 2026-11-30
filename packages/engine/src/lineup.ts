// Automatic lineup selection: XI rating, selection value and best-pair assignment (→CLUB-6).
import type { Manager, Player, Tactic } from '../../contracts/src/types';
import { compareIds } from './primitives';
import { formationOf, slotOvr } from './player-state';
import type { Slot } from './player';
import { YOUTH_SELECTION_BONUS } from './styles';
/** Average 실효 OVR of a starting XI at its formation's slots, before any multiplier. */
export function xiRating(players: readonly Player[], tactic: Tactic) {
  const slots = formationOf(tactic);
  return Math.round(
    players.reduce((sum, p, i) => sum + slotOvr(p, slots[i]!), 0) / Math.max(1, players.length),
  );
}
/**
 * Automatic selection value: the ability he plays at, less fatigue. A manager's trait shifts it:
 * youth favours players aged 21 or younger, rotation rests tired players sooner, stable keeps the
 * best XI despite fatigue.
 */
export function selectionValue(
  p: Player,
  slot: Slot,
  manager?: Manager,
  year?: number,
  multiplier = 1,
) {
  const fatigueWeight = manager?.trait === 'rotation' ? 2.5 : manager?.trait === 'stable' ? 10 : 5;
  const youth =
    (manager?.trait === 'youth' || manager?.style === 'developer') &&
    year !== undefined &&
    year - p.born <= 21
      ? YOUTH_SELECTION_BONUS
      : 0;
  return slotOvr(p, slot, multiplier) - p.fatigue / fatigueWeight + youth;
}
/**
 * The automatic XI in a tactic's formation, slot order (→CLUB-6): the best remaining pairing of a
 * player and a slot goes first, so a centre back is not spent at full back while a full back waits.
 * Own players carry their adaptation's multiplier; other clubs' players share one, so it is left out.
 */
export function lineup(
  players: Player[],
  tactic: Tactic,
  manager?: Manager,
  year?: number,
  multiplier: (p: Player) => number = () => 1,
): Player[] {
  const width = formationOf(tactic).length;
  const { values, finite } = lineupValues(players, tactic, manager, year, multiplier);
  return finite ? bestFreePairs(players, width, values) : sortedPairs(players, width, values);
}
/** `lineup`'s values, `values[player * width + slot]`, and whether every one is finite. */
export function lineupValues(
  players: readonly Player[],
  tactic: Tactic,
  manager: Manager | undefined,
  year: number | undefined,
  multiplier: (p: Player) => number,
) {
  const slots = formationOf(tactic);
  const width = slots.length;
  const values = new Float64Array(players.length * width);
  let finite = true;
  for (let i = 0; i < players.length; i++) {
    const p = players[i]!;
    for (let s = 0; s < width; s++) {
      const value = selectionValue(p, slots[s]!, manager, year, multiplier(p));
      values[i * width + s] = value;
      if (!Number.isFinite(value)) finite = false;
    }
  }
  return { values, finite };
}
/**
 * `lineup` over finite values, `values[player * width + slot]`: the best pair whose slot and
 * player are both still free goes first, under the order the sort gives (value descending, slot
 * ascending, id ascending, squad order). Each free slot keeps its best free player (value
 * descending, id ascending, squad order); a pick takes the best of those slot bests (value
 * descending, slot ascending) and looks again only in the slots whose best it just used, which is
 * the sorted greedy pass without rescanning every pair. A player's id, not his place, makes him
 * used.
 */
export function bestFreePairs(players: readonly Player[], width: number, values: Float64Array) {
  const n = players.length;
  const chosen: (Player | undefined)[] = Array(width);
  const used = new Uint8Array(n);
  const best = new Int32Array(width);
  const slotBest = (s: number) => {
    let b = -1;
    let bestValue = 0;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      const value = values[i * width + s]!;
      if (
        b < 0 ||
        value > bestValue ||
        (value === bestValue && compareIds(players[i]!.id, players[b]!.id) < 0)
      ) {
        b = i;
        bestValue = value;
      }
    }
    return b;
  };
  for (let s = 0; s < width; s++) best[s] = slotBest(s);
  for (;;) {
    let bestSlot = -1;
    let bestValue = 0;
    for (let s = 0; s < width; s++) {
      if (chosen[s]) continue;
      const b = best[s]!;
      if (b < 0) continue;
      const value = values[b * width + s]!;
      if (bestSlot < 0 || value > bestValue) {
        bestSlot = s;
        bestValue = value;
      }
    }
    if (bestSlot < 0) break;
    const p = players[best[bestSlot]!]!;
    chosen[bestSlot] = p;
    for (let i = 0; i < n; i++) if (players[i]!.id === p.id) used[i] = 1;
    for (let s = 0; s < width; s++) {
      if (chosen[s]) continue;
      const b = best[s]!;
      if (b >= 0 && players[b]!.id === p.id) best[s] = slotBest(s);
    }
  }
  return chosen.filter((p): p is Player => !!p);
}
/** `lineup` when a value is not finite: its pairs sorted and taken in order, as before. */
export function sortedPairs(players: readonly Player[], width: number, values: Float64Array) {
  const pairs: { p: Player; slot: number; value: number }[] = [];
  players.forEach((p, i) => {
    for (let slot = 0; slot < width; slot++)
      pairs.push({ p, slot, value: values[i * width + slot]! });
  });
  pairs.sort((a, b) => b.value - a.value || a.slot - b.slot || compareIds(a.p.id, b.p.id));
  const chosen: (Player | undefined)[] = Array(width);
  const used = new Set<string>();
  for (const pair of pairs) {
    if (chosen[pair.slot] || used.has(pair.p.id)) continue;
    chosen[pair.slot] = pair.p;
    used.add(pair.p.id);
  }
  return chosen.filter((p): p is Player => !!p);
}
