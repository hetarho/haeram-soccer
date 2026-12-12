import { describe, expect, it } from 'vitest';
import { stature } from './club-stature';

describe('club stature (LEAGUE-10)', () => {
  it('preserves seeded domestic rankings and fallback draws across careers', () => {
    // Reference values from the original world lookup, including a giant and a split tier.
    const ids = ['ENG:0:0:9', 'ITA:2:2:0', 'BEL:1:0:14', 'euro:SCO:0', 'ZZZ:0:0:0', 'ENG:99:0:1'];
    const sizes = (seed: string) => ids.map((id) => stature(seed, id));
    const first = sizes('t1162:0');
    expect(first).toEqual([13, 1, -3, 6, 0, 0]);
    expect(sizes('t1162:1')).toEqual([4, -4, 0, 3, 0, 0]);

    // Revisit the first career after enough country draws to evict its tables.
    for (let i = 2; i <= 20; i++) sizes(`t1162:${i}`);
    expect(sizes('t1162:0')).toEqual(first);
  });
});
