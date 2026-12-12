/** Grouped probability draws. Each caller supplies its own stream and keeps any output buffer. */
import { cos, exp, log, pow } from '../portable-math';

export type Rng = () => number;

export function normalDraw(r: Rng) {
  const u = Math.max(1e-12, r()),
    v = r();
  return Math.sqrt(-2 * log(u)) * cos(2 * Math.PI * v);
}
export function poissonDraw(r: Rng, mean: number): number {
  if (!(mean > 0)) return 0;
  if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normalDraw(r)));
  const u = r();
  let k = 0,
    p = exp(-mean),
    cdf = p;
  while (u > cdf && k < 200) {
    k++;
    p *= mean / k;
    cdf += p;
  }
  return k;
}
export function binomialDraw(r: Rng, n: number, p: number): number {
  if (n <= 0 || !(p > 0)) return 0;
  if (p >= 1) return n;
  if (p > 0.5) return n - binomialDraw(r, n, 1 - p);
  const mean = n * p;
  if (mean > 15) {
    const k = Math.round(mean + Math.sqrt(mean * (1 - p)) * normalDraw(r));
    return Math.min(n, Math.max(0, k));
  }
  const ratio = p / (1 - p),
    u = r();
  let k = 0,
    pk = noneOf(1 - p, n),
    cdf = pk;
  while (u > cdf && k < n) {
    pk *= ((n - k) / (k + 1)) * ratio;
    k++;
    cdf += pk;
  }
  return k;
}
/**
 * `q ** n`, the chance that none of `n` trials succeeds: one or two trials by product, which
 * equals the power exactly (IEEE pow returns x for y = 1 and x·x for y = 2), without the power's
 * cost on the many groups of one or two (T326).
 */
export const noneOf = (q: number, n: number) => (n === 1 ? q : n === 2 ? q * q : pow(q, n));

/** Always split by sequential binomials, even when the count is small. */
export function sequentialMultinomial(r: Rng, n: number, weights: readonly number[]): number[] {
  const out = weights.map(() => 0);
  let left = n,
    rest = weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length && left > 0; i++) {
    const w = weights[i]!;
    if (!(w > 0)) continue;
    const k = i === weights.length - 1 || w >= rest ? left : binomialDraw(r, left, w / rest);
    out[i] = k;
    left -= k;
    rest -= w;
  }
  return out;
}

/**
 * Splits `n` over `weights` exactly, all of it when any weight is positive: unit by unit when
 * the count does not exceed the number of positive weights, otherwise by sequential binomials.
 */
export function multinomialDraw(r: Rng, n: number, weights: ArrayLike<number>): number[] {
  return multinomialInto(r, n, weights, Array<number>(weights.length).fill(0));
}
/**
 * `multinomialDraw` into a caller's buffer of the weights' length, zeroed first: the same draws,
 * without a new array for each split (T326).
 */
export function multinomialInto(
  r: Rng,
  n: number,
  weights: ArrayLike<number>,
  out: number[],
): number[] {
  let rest = 0,
    positive = 0,
    last = -1;
  for (let i = 0; i < weights.length; i++) {
    out[i] = 0;
    if (weights[i]! > 0) {
      rest += weights[i]!;
      positive++;
      last = i;
    }
  }
  if (n <= 0 || last < 0) return out;
  if (n <= positive) {
    for (let k = 0; k < n; k++) {
      let u = r() * rest,
        chosen = last;
      for (let i = 0; i < last; i++) {
        const w = weights[i]!;
        if (w > 0 && (u -= w) < 0) {
          chosen = i;
          break;
        }
      }
      out[chosen]!++;
    }
    return out;
  }
  let left = n;
  for (let i = 0; i <= last && left > 0; i++) {
    const w = weights[i]!;
    if (!(w > 0)) continue;
    const k = i === last || w >= rest ? left : binomialDraw(r, left, w / rest);
    out[i] = k;
    left -= k;
    rest -= w;
  }
  return out;
}
/** An index drawn by weight, or -1 when no weight is positive. */
export function weightedIndex(r: Rng, weights: readonly number[]): number {
  let total = 0;
  for (const w of weights) if (w > 0) total += w;
  if (!(total > 0)) return -1;
  let u = r() * total,
    chosen = -1;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i]!;
    if (!(w > 0)) continue;
    chosen = i;
    if ((u -= w) < 0) break;
  }
  return chosen;
}

/**
 * Splits `k` over `counts` so that no part exceeds its count: unit by unit
 * when there are few units, otherwise by clamped sequential binomials.
 */
export function boundedSplitInto(
  r: Rng,
  k: number,
  counts: readonly number[],
  out: number[],
): number[] {
  // Into a buffer built like multinomialDraw's result, so both arrays this splits share one
  // element kind; zeroed first, the same draws as a fresh array (T326).
  let total = 0;
  for (let i = 0; i < counts.length; i++) {
    out[i] = 0;
    total += counts[i]!;
  }
  if (k <= 0) return out;
  if (k <= 4) {
    for (let unit = 0; unit < k; unit++) {
      let u = Math.floor(r() * total);
      for (let i = 0; i < counts.length; i++) {
        const free = counts[i]! - out[i]!;
        if (u < free) {
          out[i]!++;
          break;
        }
        u -= free;
      }
      total--;
    }
    return out;
  }
  for (let i = 0; i < counts.length && k > 0; i++) {
    const c = counts[i]!;
    if (c === 0) continue;
    const low = Math.max(0, k - (total - c)),
      high = Math.min(c, k);
    const x = Math.min(high, Math.max(low, binomialDraw(r, c, k / total)));
    out[i] = x;
    k -= x;
    total -= c;
  }
  return out;
}
