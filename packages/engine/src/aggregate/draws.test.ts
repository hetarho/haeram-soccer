import { describe, expect, it } from 'vitest';
import {
  binomialDraw,
  boundedSplitInto,
  multinomialDraw,
  multinomialInto,
  poissonDraw,
  sequentialMultinomial,
  weightedIndex,
  type Rng,
} from './draws';

// Fixed stream from the original samplers. The next value also anchors later actions on that stream.
function sample<T>(draw: (r: Rng) => T) {
  const values = [0.7, 0.25, 0.94, 0.1, 0.6];
  let i = 0;
  const r = () => values[i++];
  return [draw(r), r()];
}

describe('grouped draws', () => {
  it('uses no randomness for certain outcomes', () => {
    expect(
      sample((r) => [binomialDraw(r, 10, 0), binomialDraw(r, 10, 1), poissonDraw(r, 0)]),
    ).toEqual([[0, 10, 0], 0.7]);
  });

  it('switches to a normal approximation only above each mean threshold', () => {
    expect(sample((r) => binomialDraw(r, 29, 0.5))).toEqual([16, 0.25]);
    expect(sample((r) => binomialDraw(r, 30, 0.5))).toEqual([16, 0.25]);
    expect(sample((r) => binomialDraw(r, 31, 0.5))).toEqual([16, 0.94]);
    expect(sample((r) => binomialDraw(r, 31, 0.8))).toEqual([24, 0.25]);
    expect(sample((r) => poissonDraw(r, 29.9))).toEqual([33, 0.25]);
    expect(sample((r) => poissonDraw(r, 30))).toEqual([33, 0.25]);
    expect(sample((r) => poissonDraw(r, 30.1))).toEqual([30, 0.94]);
  });

  it('keeps team splits sequential when player splits draw one unit at a time', () => {
    const weights = [0, 1, 0, 2, 0, 3, 0];
    expect(sample((r) => sequentialMultinomial(r, 3, weights))).toEqual([
      [0, 1, 0, 0, 0, 2, 0],
      0.94,
    ]);
    expect(sample((r) => multinomialDraw(r, 3, weights))).toEqual([[0, 0, 0, 1, 0, 2, 0], 0.1]);
    expect(sample((r) => sequentialMultinomial(r, 1, [0, 4, 0]))).toEqual([[0, 1, 0], 0.7]);
    expect(sample((r) => multinomialDraw(r, 1, [0, 4, 0]))).toEqual([[0, 1, 0], 0.25]);
  });

  it('clears reused buffers and skips empty weights without advancing', () => {
    const out = [5, 5, 5, 5];
    expect(multinomialInto(() => 0.7, 5, [0, 1, 0, 0], out)).toBe(out);
    expect(out).toEqual([0, 5, 0, 0]);
    const empty = [0, 0, 0, 0];
    expect(sample((r) => multinomialInto(r, 2, empty, out))).toEqual([empty, 0.7]);
    expect(sample((r) => weightedIndex(r, empty))).toEqual([-1, 0.7]);
  });

  it('respects each capacity across small and large constrained splits', () => {
    const out = [7, 7, 7];
    const split = (k: number) => sample((r) => boundedSplitInto(r, k, [1, 2, 4], out));
    expect(split(4)).toEqual([[1, 1, 2], 0.6]);
    expect(split(5)).toEqual([[1, 2, 2], 0.1]);
    expect(split(7)).toEqual([[1, 2, 4], 0.7]);
    expect(split(0)).toEqual([[0, 0, 0], 0.7]);
  });
});
