import { describe, expect, it } from 'vitest';
import { simulateSeason } from './index';
import { beforeDelegatedThirdClose, delegatedFirstDay } from './business.testkit';

describe('business delegation and cash warnings', () => {
  it('signs again once a contract has run its term, valued anew', () => {
    const first = delegatedFirstDay().sponsors![0];
    // The same club two seasons and a third's league rounds on; the third close runs here.
    const w = beforeDelegatedThirdClose();
    simulateSeason(w);
    expect(w.events.filter((e) => e.kind === 'sponsor-end')).toHaveLength(1);
    expect(w.sponsors).toEqual([
      expect.objectContaining({ slot: 'local', from: w.year, until: w.year + 3 }),
    ]);
    expect(w.sponsors![0].annual).not.toBe(first.annual);
  });
});
