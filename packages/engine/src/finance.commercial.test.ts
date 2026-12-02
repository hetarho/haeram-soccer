import { describe, expect, it } from 'vitest';
import { operate, simulateSeason } from './index';
import type { World } from '../../contracts/src/types';
import { holdRows, manualSettings } from './testing';
import { cachedWorld } from '../../../tests/fixtures/cached-world';
import { world } from './finance.testkit';

/**
 * One season with the owner holding his manual work (→WEB-120), so no delegate's signing or sale
 * answers the money the commercial choices bring in and the sporting results stay the same.
 */
const season = (name: string, choose: (w: World) => void) =>
  cachedWorld(name, () => {
    const w = world();
    w.settings = manualSettings();
    choose(w);
    simulateSeason(w);
    return w;
  });

describe('earned, auditable club finances', () => {
  it('earns a larger surplus from commercial choices in a season with identical sporting results', () => {
    const unmanaged = season('plain-season', () => {});
    const managed = season('commercial-season', (w) => {
      operate(w, { type: 'sign-sponsor', slot: 'local', offer: 0 });
      holdRows(w, { ticket: 0.12 });
    });
    const before = unmanaged.history[0];
    const after = managed.history[0];
    expect([after.won, after.drawn, after.lost, after.rank]).toEqual([
      before.won,
      before.drawn,
      before.lost,
      before.rank,
    ]);
    // The same results either way: the difference is the commercial choices alone, not luck.
    const plain = BigInt(before.income) - BigInt(before.expense);
    const commercial = BigInt(after.income) - BigInt(after.expense);
    const sponsored = managed.events
      .filter((event) => event.year === after.year && event.kind === 'sponsor:local')
      .reduce((sum, event) => sum + BigInt(event.amount!), 0n);
    expect(sponsored).toBeGreaterThan(0n);
    expect(commercial).toBeGreaterThan(plain);
    expect(commercial).toBeGreaterThan(0n);
  });
});
