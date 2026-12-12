import type { Player, World } from '../../contracts/src/types';
import { selectionValue } from './lineup';
import { adaptationStart } from './player';
import { formationOf, isInjured, ownMultiplier } from './player-state';
import type { TransferOffer } from './recruitment';
import type { ArrivalBase } from './world';

/** Both the full XI and the terms decision see the player's adaptation on arrival (→PLAYER-11). */
export function arrivingPlayer(offer: TransferOffer): Player {
  return {
    ...offer.player,
    adaptation: adaptationStart(
      offer.player.personality.adaptability,
      offer.foreign ? 'abroad' : 'domestic',
    ),
  };
}

/** Only callers reconstructing the XI need to retain the new row of slot values. */
export function compareArrival(
  w: World,
  arriving: Player,
  floor: Float64Array,
  row?: Float64Array,
) {
  const slots = formationOf(w.tactic),
    multiplier = ownMultiplier(arriving);
  let below = true,
    finite = true,
    strict = true;
  for (let s = 0; s < slots.length; s++) {
    const value = selectionValue(arriving, slots[s]!, w.manager, w.year, multiplier);
    if (row) row[s] = value;
    if (!(value < floor[s]!)) below = false;
    if (!Number.isFinite(value)) finite = false;
    if (value === floor[s] || !Number.isFinite(floor[s])) strict = false;
  }
  return { below, finite, strict };
}

/**
 * Until the new player wins a pair, the greedy picks are unchanged. If he beats the value
 * that filled any slot, he must win by that turn. If below every one, he cannot win.
 * Leave ties, replacements and incomplete comparisons to the full selection.
 */
export function strictArrivalStart(w: World, offer: TransferOffer, base?: ArrivalBase) {
  const p = offer.player;
  if (
    base?.w !== w ||
    !base.floor ||
    !base.fit ||
    !base.values ||
    base.floor.length !== formationOf(w.tactic).length ||
    base.xi.length !== base.floor.length ||
    base.fit.length < base.xi.length ||
    base.values.length !== base.fit.length * base.floor.length ||
    p.status !== 'active' ||
    base.active.has(p.id) ||
    isInjured(w, p)
  )
    return undefined;
  // A returning ID replaces a past row. A smaller active set means duplicate active IDs.
  let active = 0;
  for (const player of w.players) {
    if (player.id === p.id) return undefined;
    if (player.status === 'active') active++;
  }
  if (active !== base.active.size) return undefined;
  const { below, finite, strict } = compareArrival(w, arrivingPlayer(offer), base.floor);
  return finite && strict ? !below : undefined;
}
