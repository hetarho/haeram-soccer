import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { MATCH_MODEL_REVISION, MATCH_MODEL_REVISIONS } from '../../../contracts/src/match-model';
import type { Tactic } from '../../../contracts/src/types';
import { BAND_EDGES, LANE_EDGES, toEngine } from '../match/pitch';
import { MATCH_MODEL_RELEASE } from '../match-model-release';
import { FORMATIONS } from '../player';
import { placeFor, type ShapeSide } from '../staging/shape';
import { applyOverrides, restoreDefaults } from '../tunables';
import { AGGREGATE_ATTRIBUTION_CONFIG as AC } from './config';
import {
  PLACE_ROWS,
  clearPlaceTables,
  fitPlaceWeights,
  opposingCell,
  placeDistance,
  placeRow,
  placeTable,
  placeTerm,
  type PlaceGroup,
} from './place';
import { preparePlaceFit } from './place-fit';
import { attributePlayerFacts } from './players';
import { attributionFixture } from './players.testkit';
import { aggregateStreams } from './team';
import type { AggregateAttributionTrace, AggregatePlan } from './types';

describe('placed attribution primitives', () => {
  it('preserves target expectations across many asymmetric action classes', () => {
    const vector = () =>
      fc.array(fc.integer({ min: 2, max: 100 }), { minLength: 11, maxLength: 11 });
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            count: fc.integer({ min: 1, max: 30 }),
            weights: vector(),
            factors: vector(),
          }),
          { minLength: 1, maxLength: 12 },
        ),
        (rows) => {
          const groups = rows.map((row) => ({
            count: row.count,
            weights: [...row.weights, 0],
            placed: [...row.weights.map((w, p) => (w * row.factors[p]!) / 100), 0],
          }));
          const fitted = fitPlaceWeights(groups);
          for (let p = 0; p < 12; p++) {
            const expected = groups.reduce(
              (sum, row) =>
                sum + (row.count * row.weights[p]!) / row.weights.reduce((a, b) => a + b, 0),
              0,
            );
            const actual = fitted.reduce(
              (sum, row, i) => sum + (groups[i]!.count * row[p]!) / row.reduce((a, b) => a + b, 0),
              0,
            );
            expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-7 * Math.max(1, expected));
          }
        },
      ),
      { seed: 849, numRuns: 100 },
    );
  });
  it('releases revision 11', () => {
    expect(MATCH_MODEL_REVISIONS.at(-1)).toBe('scripted-aggregate-11');
    expect(MATCH_MODEL_REVISION).toBe('scripted-aggregate-11');
    expect(MATCH_MODEL_RELEASE.revision).toBe(MATCH_MODEL_REVISION);
    expect(MATCH_MODEL_RELEASE).toEqual({ revision: 'scripted-aggregate-11' });
  });

  it('measures both sides in metres and mirrors the lane with the band', () => {
    const sides = [
      { tactic: 'possession' as const, roles: FORMATIONS.possession.slots.map((s) => s.role) },
      { tactic: 'counter' as const, roles: FORMATIONS.counter.slots.map((s) => s.role) },
    ] as const;
    expect(opposingCell(10)).toBe(29);
    expect(opposingCell(opposingCell(10))).toBe(10);
    for (const side of [0, 1] as const)
      for (const ip of [true, false]) {
        const ball = toEngine(side, [
          (BAND_EDGES[2] + BAND_EDGES[3]) / 2,
          (LANE_EDGES[0] + LANE_EDGES[1]) / 2,
        ]);
        const p = placeFor(sides, side, 1, 10, ip);
        expect(placeDistance(sides, side, 1, 10, ip)).toBeCloseTo(
          Math.hypot(p[0] - ball[0], p[1] - ball[1]),
          12,
        );
      }
    expect(placeTerm(0)).toBe(1);
    expect(placeTerm(AC.place.reach)).toBeCloseTo(Math.exp(-0.5), 12);
    expect(placeTerm(100)).toBe(AC.place.floor);
  });

  it('keeps unequal row marginals while gathering symmetric flank actions', () => {
    // Two synthetic flank groups, a central player and a nonparticipant. Their unplaced
    // expected attempts are 20/20/10/0; each group must still split exactly 25 attempts.
    const groups = [
      { count: 25, weights: [2, 2, 1, 0], placed: [2, 0.04, 0.3, 0] },
      { count: 25, weights: [2, 2, 1, 0], placed: [0.04, 2, 0.3, 0] },
    ];
    const fitted = fitPlaceWeights(groups);
    const means = [0, 0, 0, 0];
    fitted.forEach((weights, g) => {
      const total = weights.reduce((n, x) => n + x, 0);
      weights.forEach((w, p) => (means[p]! += (groups[g]!.count * w) / total));
    });
    [20, 20, 10, 0].forEach((e, p) => expect(means[p]).toBeCloseTo(e, 10));
    expect(fitted[0]![0]! / fitted[0]![1]!).toBeCloseTo(50, 10);
    expect(groups[0]!.placed).toEqual([2, 0.04, 0.3, 0]);
    expect(fitPlaceWeights([])).toEqual([]);
  });

  it('fits different group counts and base weights without giving a zero target any weight', () => {
    const groups = [
      { count: 4, weights: [3, 2, 1, 0], placed: [3, 0.04, 0.1, 0] },
      { count: 6, weights: [2, 4, 1, 0], placed: [0.04, 4, 0.5, 0] },
      { count: 4, weights: [1, 2, 3, 0], placed: [0.1, 0.2, 3, 0] },
    ];
    const means = (weights: readonly (readonly number[])[]) =>
      [0, 1, 2, 3].map((p) =>
        groups.reduce(
          (n, g, i) => n + (g.count * weights[i]![p]!) / weights[i]!.reduce((a, b) => a + b, 0),
          0,
        ),
      );
    const expected = means(groups.map((g) => g.weights));
    const actual = means(fitPlaceWeights(groups));
    expected.forEach((e, p) => expect(Math.abs(actual[p]! - e)).toBeLessThanOrEqual(e * 0.03));
  });
  it('converges for asymmetric flank weights instead of stopping with biased expectations', () => {
    const groups = [
      { count: 50, weights: [1, 1, 0], placed: [1, 0.02, 0] },
      { count: 50, weights: [1, 1, 0], placed: [0.1, 1, 0] },
    ];
    const fitted = fitPlaceWeights(groups);
    const expected = [0, 0, 0];
    fitted.forEach((row, i) => {
      const sum = row.reduce((n, w) => n + w, 0);
      row.forEach((w, p) => (expected[p]! += (groups[i]!.count * w) / sum));
    });
    // Eight rounds left the first line at 50.752791, although both targets are exactly 50.
    expect(expected[0]).toBeCloseTo(50, 8);
    expect(expected[1]).toBeCloseTo(50, 8);
    expect(expected[2]).toBe(0);
  });
});

/**
 * `fitPlaceWeights` with every group summing its own normaliser: the reference a group sharing
 * its placed array with others must match bit for bit (T941 measured a shared-normaliser variant
 * slower and kept this one).
 */
function fitPerGroup(groups: readonly PlaceGroup[]): number[][] {
  if (groups.length === 0) return [];
  const n = groups[0]!.weights.length;
  const expected = Array<number>(n).fill(0);
  for (const g of groups) {
    const sum = g.weights.reduce((a, b) => a + b, 0);
    if (sum > 0) for (let p = 0; p < n; p++) expected[p]! += (g.count * g.weights[p]!) / sum;
  }
  const scale: number[] = expected.map((e) => (e > 0 ? 1 : 0));
  for (let iteration = 0; iteration < AC.place.iterations; iteration++) {
    const actual = Array<number>(n).fill(0);
    for (const g of groups) {
      let sum = 0;
      for (let p = 0; p < n; p++) sum += g.placed[p]! * scale[p]!;
      if (sum > 0)
        for (let p = 0; p < n; p++) actual[p]! += (g.count * g.placed[p]! * scale[p]!) / sum;
    }
    if (actual.every((a, p) => Math.abs(a - expected[p]!) <= 1e-10 * Math.max(1, expected[p]!)))
      break;
    for (let p = 0; p < n; p++)
      scale[p] = actual[p]! > 0 ? (scale[p]! * expected[p]!) / actual[p]! : 0;
  }
  return groups.map((g) => g.placed.map((w, p) => w * scale[p]!));
}

const shape = (tactic: Tactic): ShapeSide => ({
  tactic,
  roles: FORMATIONS[tactic].slots.map((s) => s.role),
});
/** Every row of one side's place terms, computed directly. */
const directRows = (sides: readonly [ShapeSide, ShapeSide], side: 0 | 1) =>
  Array.from({ length: PLACE_ROWS }, (_, at) =>
    sides[side].roles.map((_, slot) =>
      placeTerm(placeDistance(sides, side, slot, at >> 1, (at & 1) === 1)),
    ),
  );
const tableRows = (sides: readonly [ShapeSide, ShapeSide], side: 0 | 1) => {
  const table = placeTable(sides, side, sides[side].roles.length);
  return Array.from({ length: PLACE_ROWS }, (_, at) => placeRow(table, at >> 1, (at & 1) === 1));
};

/** One small attribution with place on, under `plan`'s shapes. */
function attributed(plan?: (base: AggregatePlan) => AggregatePlan) {
  const m = attributionFixture(0);
  const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
  const placed = { ...m.plan, placed: true };
  const players = attributePlayerFacts(
    m.input,
    plan ? plan(placed) : placed,
    m.participation,
    m.facts,
    aggregateStreams(m.input.seed, m.input.fixture),
    trace,
  );
  return { players, trace };
}
const withShape = (side: 0 | 1, tactic: Tactic) => (plan: AggregatePlan) => ({
  ...plan,
  sides: plan.sides.map((s, i) => (i === side ? { ...s, shape: shape(tactic) } : s)) as [
    AggregatePlan['sides'][0],
    AggregatePlan['sides'][1],
  ],
});

describe('process place tables and shared placed weights (T941)', () => {
  afterEach(restoreDefaults);

  it('holds the direct terms for every pairing of shapes, one table per pairing and side', () => {
    const a = [shape('possession'), shape('counter')] as const;
    const b = [shape('press'), shape('counter')] as const;
    for (const side of [0, 1] as const) {
      expect(tableRows(a, side)).toEqual(directRows(a, side));
      expect(tableRows(b, side)).toEqual(directRows(b, side));
      // A later match of the same shapes, as new objects, reads the same table.
      const again = [shape('possession'), shape('counter')] as const;
      expect(placeTable(again, side, 11)).toBe(placeTable(a, side, 11));
      expect(placeTable(b, side, 11)).not.toBe(placeTable(a, side, 11));
    }
    expect(tableRows(b, 0)).not.toEqual(tableRows(a, 0));
  });

  it('a tactic change between two matches attributes as a fresh process does', () => {
    const first = attributed();
    const changed = attributed(withShape(0, 'press'));
    clearPlaceTables();
    const fresh = attributed(withShape(0, 'press'));
    expect(changed).toEqual(fresh);
    expect(changed.players).not.toEqual(first.players);
    // Back to the first shapes after the change, on a warm table.
    expect(attributed()).toEqual(first);
  });

  it('a lab override of a place leaf reaches the next match and leaves with its restore', () => {
    const before = attributed();
    const sides = [shape('possession'), shape('press')] as const;
    const defaults = tableRows(sides, 0);
    const outcome = applyOverrides({
      'AGGREGATE_ATTRIBUTION_CONFIG.place.reach': AC.place.reach / 4,
    });
    expect(outcome.applied).toEqual(['AGGREGATE_ATTRIBUTION_CONFIG.place.reach']);
    const overridden = tableRows(sides, 0);
    expect(overridden).toEqual(directRows(sides, 0));
    expect(overridden).not.toEqual(defaults);
    const after = attributed();
    expect(after.players).not.toEqual(before.players);
    clearPlaceTables();
    expect(attributed()).toEqual(after);
    restoreDefaults();
    expect(tableRows(sides, 0)).toEqual(defaults);
    expect(attributed()).toEqual(before);
  });

  it('fits groups sharing one placed array exactly as one normaliser per group', () => {
    const vector = () => fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 6, maxLength: 6 });
    fc.assert(
      fc.property(
        fc.array(vector(), { minLength: 1, maxLength: 4 }),
        fc.array(
          fc.record({ count: fc.integer({ min: 1, max: 30 }), weights: vector(), at: fc.nat() }),
          { minLength: 1, maxLength: 16 },
        ),
        (placedRows, rows) => {
          // Shared objects, as `weightsAt` hands one array to every group of a cell and role.
          const placed = placedRows.map((row) => row.map((x) => x / 7));
          const groups = rows.map((row) => ({
            count: row.count,
            weights: row.weights,
            placed: placed[row.at % placed.length]!,
          }));
          expect(fitPlaceWeights(groups)).toEqual(fitPerGroup(groups));
        },
      ),
      { seed: 941, numRuns: 200 },
    );
  });

  it('fits distinct placed arrays exactly as the reference, typed rows included (T983)', () => {
    const vector = () =>
      fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 11, maxLength: 11 });
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            count: fc.integer({ min: 1, max: 30 }),
            weights: vector(),
            placed: vector(),
          }),
          { minLength: 1, maxLength: 30 },
        ),
        (rows) => {
          const groups = rows.map((row) => ({
            count: row.count,
            weights: row.weights,
            placed: row.placed.map((x) => x / 13),
          }));
          expect(fitPlaceWeights(groups)).toEqual(fitPerGroup(groups));
        },
      ),
      { seed: 983, numRuns: 200 },
    );
  });

  it('stops at the iteration cap exactly as the reference when the fit cannot converge', () => {
    // The third line is expected to take attempts but no group places it, so its scale falls to
    // zero and its expectation is never met: every one of the capped iterations runs.
    const shared = [1, 0.3, 0];
    const groups = [
      { count: 9, weights: [1, 1, 1], placed: shared },
      { count: 5, weights: [2, 1, 3], placed: [0.2, 1.5, 0] },
      { count: 7, weights: [1, 3, 2], placed: shared },
    ];
    const fitted = fitPlaceWeights(groups);
    expect(fitted).toEqual(fitPerGroup(groups));
    const reached = [0, 0, 0];
    fitted.forEach((row, i) => {
      const sum = row.reduce((n, w) => n + w, 0);
      row.forEach((w, p) => (reached[p]! += (groups[i]!.count * w) / sum));
    });
    expect(reached[2]).toBe(0);
    expect(AC.place.iterations).toBeGreaterThan(0);
  });
});

/** Scratch of `fitBeforeT1122`, apart from the production fit's. */
let BEFORE_SCRATCH = new Float64Array(0);

/** `fitPlaceWeights` as it stood before T1122, verbatim apart from its names. */
function fitBeforeT1122(groups: readonly PlaceGroup[]): number[][] {
  if (groups.length === 0) return [];
  const n = groups[0]!.weights.length;
  const size = n * (groups.length + 3);
  if (BEFORE_SCRATCH.length < size)
    BEFORE_SCRATCH = new Float64Array(Math.max(size, 2 * BEFORE_SCRATCH.length));
  const expected = BEFORE_SCRATCH.subarray(0, n).fill(0),
    scale = BEFORE_SCRATCH.subarray(n, 2 * n),
    actual = BEFORE_SCRATCH.subarray(2 * n, 3 * n);
  for (const g of groups) {
    const sum = g.weights.reduce((a, b) => a + b, 0);
    if (sum > 0) for (let p = 0; p < n; p++) expected[p]! += (g.count * g.weights[p]!) / sum;
  }
  for (let p = 0; p < n; p++) scale[p] = expected[p]! > 0 ? 1 : 0;
  for (let k = 0; k < groups.length; k++) {
    const g = groups[k]!,
      at = (3 + k) * n;
    for (let p = 0; p < n; p++) BEFORE_SCRATCH[at + p] = g.count * g.placed[p]!;
  }
  for (let iteration = 0; iteration < AC.place.iterations; iteration++) {
    actual.fill(0);
    for (let k = 0; k < groups.length; k++) {
      const placed = groups[k]!.placed;
      let sum = 0;
      for (let p = 0; p < n; p++) sum += placed[p]! * scale[p]!;
      if (sum > 0) {
        const at = (3 + k) * n;
        for (let p = 0; p < n; p++) actual[p]! += (BEFORE_SCRATCH[at + p]! * scale[p]!) / sum;
      }
    }
    let converged = true;
    for (let p = 0; p < n; p++)
      if (!(Math.abs(actual[p]! - expected[p]!) <= 1e-10 * Math.max(1, expected[p]!))) {
        converged = false;
        break;
      }
    if (converged) break;
    for (let p = 0; p < n; p++)
      scale[p] = actual[p]! > 0 ? (scale[p]! * expected[p]!) / actual[p]! : 0;
  }
  return groups.map((g) => g.placed.map((w, p) => w * scale[p]!));
}

describe('bit-exact place fitting (T1122, T1130)', () => {
  const same = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]) => {
    expect(a.length).toBe(b.length);
    a.forEach((row, k) => {
      expect(row.length).toBe(b[k]!.length);
      row.forEach((w, p) => expect(Object.is(w, b[k]![p]!)).toBe(true));
    });
  };

  it('fits bit for bit as before, shared and distinct placed and weights rows mixed', () => {
    const vector = () =>
      fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 11, maxLength: 11 });
    fc.assert(
      fc.property(
        fc.array(vector(), { minLength: 1, maxLength: 5 }),
        fc.array(vector(), { minLength: 1, maxLength: 5 }),
        fc.array(
          fc.record({
            count: fc.integer({ min: 1, max: 40 }),
            weightsAt: fc.nat(),
            placedAt: fc.nat(),
            // A fresh copy of a shared row: equal values under another identity.
            copyWeights: fc.boolean(),
            copyPlaced: fc.boolean(),
            own: vector(),
          }),
          { minLength: 1, maxLength: 40 },
        ),
        (weightRows, placedRows, rows) => {
          const placedShared = placedRows.map((row) => row.map((x) => x / 7));
          const groups = rows.map((row, i): PlaceGroup => {
            const weights = weightRows[row.weightsAt % weightRows.length]!;
            const placed =
              i % 5 === 4
                ? row.own.map((x) => x / 13)
                : placedShared[row.placedAt % placedShared.length]!;
            return {
              count: row.count,
              weights: row.copyWeights ? [...weights] : weights,
              placed: row.copyPlaced ? [...placed] : placed,
            };
          });
          const fitted = fitPlaceWeights(groups);
          same(fitted, fitBeforeT1122(groups));
          // Groups reading one placed array share one output row.
          groups.forEach((g, k) =>
            groups.forEach((h, j) => {
              if (g.placed === h.placed) expect(fitted[k]).toBe(fitted[j]);
            }),
          );
        },
      ),
      { seed: 1122, numRuns: 300 },
    );
  });

  it('keeps the capped, zero-sum and empty cases as before', () => {
    const shared = [1, 0.3, 0];
    const zero = [0, 0, 0];
    const groups: PlaceGroup[] = [
      { count: 9, weights: [1, 1, 1], placed: shared },
      { count: 5, weights: zero, placed: [0.2, 1.5, 0] },
      { count: 7, weights: [1, 3, 2], placed: shared },
      { count: 3, weights: [1, 3, 2], placed: zero },
    ];
    same(fitPlaceWeights(groups), fitBeforeT1122(groups));
    expect(fitPlaceWeights([])).toEqual([]);
  });

  describe('optional SIMD kernel', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      restoreDefaults();
    });

    const groupsOf = (width: number, count = 4): PlaceGroup[] => {
      const weights = Array.from({ length: width }, (_, p) => 1 + (p % 5) / 9);
      const left = Float64Array.from(
        weights,
        (w, p) => w * (1 + (p % 3)),
      ) as unknown as readonly number[];
      const right = weights.map((w, p) => w * (1 + ((p + 1) % 3)));
      return Array.from({ length: count }, (_, k) => ({
        count: 1 + (k % 3),
        weights,
        placed: k % 2 ? left : right,
      }));
    };
    // Observe the actual instantiated export through the same workspace the entry point obtains.
    const smallKernel = () => preparePlaceFit(1, 5, [[1]], [0], 1)!;

    it('runs the native fit on odd and even rows, before and after growing its memory', () => {
      const kernel = smallKernel();
      const fit = vi.spyOn(kernel, 'fit');
      const oldCapacity = kernel.scratch.length;
      for (const groups of [
        groupsOf(3),
        groupsOf(4),
        groupsOf(7, Math.ceil(oldCapacity / 7)),
        groupsOf(3),
      ]) {
        const fitted = fitPlaceWeights(groups);
        same(fitted, fitBeforeT1122(groups));
        expect(fitted[0]).toBe(fitted[2]);
      }
      expect(fit.mock.calls.map(([width]) => width)).toEqual([3, 4, 7, 3]);
      expect(kernel.scratch.length).toBeGreaterThan(oldCapacity);
    });

    it('uses scalar scratch if growing memory fails and reuses the native workspace for a later fit', () => {
      const kernel = smallKernel();
      const fit = vi.spyOn(kernel, 'fit');
      const grow = vi.spyOn(kernel.memory, 'grow').mockImplementationOnce(() => {
        throw new RangeError();
      });
      const large = groupsOf(32, Math.ceil(kernel.scratch.length / 32));
      same(fitPlaceWeights(large), fitBeforeT1122(large));
      expect(grow).toHaveBeenCalledOnce();
      expect(fit).not.toHaveBeenCalled();
      const small = groupsOf(3);
      same(fitPlaceWeights(small), fitBeforeT1122(small));
      expect(fit).toHaveBeenCalledOnce();
    });

    it('keeps lab iteration semantics and accepts empty or unequal placed rows', () => {
      const fit = vi.spyOn(smallKernel(), 'fit');
      const groups = groupsOf(4);
      for (const iterations of [-1, 0, 2.5, 3]) {
        applyOverrides({ 'AGGREGATE_ATTRIBUTION_CONFIG.place.iterations': iterations });
        same(fitPlaceWeights(groups), fitBeforeT1122(groups));
      }
      // This case converges on its first iteration, even for a cap outside the binary's u32 range.
      applyOverrides({ 'AGGREGATE_ATTRIBUTION_CONFIG.place.iterations': 2 ** 32 });
      const simple = [{ count: 4, weights: [1, 1], placed: [1, 1] }];
      same(fitPlaceWeights(simple), fitBeforeT1122(simple));
      restoreDefaults();
      for (const odd of [
        [{ count: 0, weights: [], placed: [] }],
        [{ count: 4, weights: [1, 1, 1], placed: [2, 1] }],
        [{ count: 4, weights: [1], placed: [2, 1] }],
      ])
        same(fitPlaceWeights(odd), fitBeforeT1122(odd));
      expect(fit.mock.calls.map(([, , , cap]) => cap)).toEqual([3]);
    });

    it.each(['unavailable', 'blocked'])(
      'continues scalar fitting with WebAssembly %s',
      async (support) => {
        const blocked = vi.fn(function BlockedModule() {
          throw new EvalError();
        });
        vi.stubGlobal('WebAssembly', support === 'unavailable' ? undefined : { Module: blocked });
        vi.resetModules();
        const fresh = await import('./place');
        for (const width of [3, 4]) {
          const groups = groupsOf(width);
          same(fresh.fitPlaceWeights(groups), fitBeforeT1122(groups));
        }
        expect(blocked).toHaveBeenCalledTimes(support === 'blocked' ? 1 : 0);
      },
    );
  });
});
