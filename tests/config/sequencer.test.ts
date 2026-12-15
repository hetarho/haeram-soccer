import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BaseSequencer, type TestSpecification, type Vitest } from 'vitest/node';
import { LAST, WARMED } from './cold-costs';
import { LongestFirstSequencer } from './sequencer';

const ROOT = '/repo';

/** A run whose cache recorded `durations` (ms) and file `sizes` (bytes), keyed `project:file`. */
function context(durations: Record<string, number>, sizes: Record<string, number> = {}) {
  return {
    config: { root: ROOT },
    cache: {
      getFileTestResults: (key: string) =>
        key in durations ? { duration: durations[key], failed: false } : undefined,
      getFileStats: (key: string) => (key in sizes ? { size: sizes[key] } : undefined),
    },
  } as unknown as Vitest;
}

function spec(key: string) {
  const [project, file] = key.split(':');
  return {
    project: { name: project, config: { sequence: { groupOrder: 0 }, isolate: true } },
    moduleId: `${ROOT}/${file}`,
  } as unknown as TestSpecification;
}

async function order(
  keys: string[],
  durations: Record<string, number>,
  coldCosts: Record<string, number>,
  sizes: Record<string, number> = {},
  warmed: string[] = [],
) {
  const sorted = await new LongestFirstSequencer(context(durations, sizes), coldCosts, warmed).sort(
    keys.map(spec),
  );
  return sorted.map((file) => `${file.project.name}:${file.moduleId.slice(ROOT.length + 1)}`);
}

describe('longest-first sequencer', () => {
  it('ranks a recorded duration above a larger file without one', async () => {
    const sizes = { 'unit:big.test.ts': 90000, 'unit:small.test.ts': 10 };
    const keys = ['unit:big.test.ts', 'unit:small.test.ts'];
    expect(
      (await new BaseSequencer(context({}, sizes)).sort(keys.map(spec))).map((s) => s.moduleId),
    ).toEqual([`${ROOT}/big.test.ts`, `${ROOT}/small.test.ts`]);
    expect(await order(keys, { 'unit:small.test.ts': 5000 }, {}, sizes)).toEqual([
      'unit:small.test.ts',
      'unit:big.test.ts',
    ]);
  });

  it('ranks a cold cost without history by the larger of both, across projects', async () => {
    expect(
      await order(
        [
          'contract:c.contract.test.ts',
          'unit:u.test.ts',
          'integration:a.test.ts',
          'integration:b.test.ts',
        ],
        { 'integration:b.test.ts': 10000, 'unit:u.test.ts': 5000 },
        { 'a.test.ts': 30, 'u.test.ts': 40, 'gone.test.ts': 999 },
        { 'contract:c.contract.test.ts': 90000 },
      ),
    ).toEqual([
      'unit:u.test.ts',
      'integration:a.test.ts',
      'integration:b.test.ts',
      'contract:c.contract.test.ts',
    ]);
  });

  it("keeps vitest's order on ties and for files with neither", async () => {
    const durations = { 'unit:x.test.ts': 7000, 'unit:y.test.ts': 7000 };
    const sizes = { 'unit:p.test.ts': 50, 'unit:q.test.ts': 500, 'contract:r.contract.test.ts': 1 };
    const unknown = ['unit:p.test.ts', 'contract:r.contract.test.ts', 'unit:q.test.ts'];
    const base = (await new BaseSequencer(context({}, sizes)).sort(unknown.map(spec))).map(
      (file) => `${file.project.name}:${file.moduleId.slice(ROOT.length + 1)}`,
    );
    expect(
      await order(['unit:x.test.ts', 'unit:y.test.ts', ...unknown], durations, {}, sizes),
    ).toEqual(['unit:x.test.ts', 'unit:y.test.ts', ...base]);
    expect(
      await order(['unit:y.test.ts', 'unit:x.test.ts', ...unknown], durations, {}, sizes),
    ).toEqual(['unit:y.test.ts', 'unit:x.test.ts', ...base]);
    expect(base).toEqual(['contract:r.contract.test.ts', 'unit:q.test.ts', 'unit:p.test.ts']);
  });

  it('starts a warmed file with a 551 s recorded duration after the costed files', async () => {
    expect(
      await order(
        [
          'integration:warmed.test.ts',
          'contract:c.contract.test.ts',
          'unit:u.test.ts',
          'integration:a.test.ts',
        ],
        { 'integration:warmed.test.ts': 551000, 'unit:u.test.ts': 5000 },
        { 'a.test.ts': 30, 'warmed.test.ts': 600 },
        {},
        ['warmed.test.ts'],
      ),
    ).toEqual([
      'integration:a.test.ts',
      'unit:u.test.ts',
      'contract:c.contract.test.ts',
      'integration:warmed.test.ts',
    ]);
  });

  it('names warmed files that exist, so a rename cannot drop their place', () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    expect(WARMED).toContain('apps/web/src/adapters/persistence.long-career.test.ts');
    expect(WARMED.filter((file) => !existsSync(root + file))).toEqual([]);
    expect(LAST.filter((file) => !existsSync(root + file))).toEqual([]);
  });

  it('places coldPeople with warmed files and the lived world last, with or without history', async () => {
    const cold = 'apps/web/src/runtime/coldPeople.integration.test.ts';
    const lived = 'packages/engine/src/persisted-world.integration.test.ts';
    const keys = [
      `integration:${lived}`,
      `integration:${cold}`,
      'unit:ordinary.test.ts',
      'integration:warmed.test.ts',
      'unit:costly.test.ts',
    ];
    const expected = [
      'unit:costly.test.ts',
      'unit:ordinary.test.ts',
      `integration:${cold}`,
      'integration:warmed.test.ts',
      `integration:${lived}`,
    ];
    const histories: Record<string, number>[] = [
      {},
      { [`integration:${cold}`]: 950000, [`integration:${lived}`]: 990000 },
    ];
    for (const durations of histories) {
      const sorted = await order(keys, durations, { 'costly.test.ts': 30 }, {}, [
        cold,
        'warmed.test.ts',
      ]);
      expect(sorted).toEqual(expected);
      expect(new Set(sorted)).toEqual(new Set(keys));
      expect(sorted).toHaveLength(keys.length);
    }
  });

  it("shards with vitest's own split, so every shard keeps its files", () => {
    expect(LongestFirstSequencer.prototype.shard).toBe(BaseSequencer.prototype.shard);
  });
});
