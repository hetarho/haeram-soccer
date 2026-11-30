import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DURATION_TABLE,
  assignShards,
  discoverSpecs,
  median,
  parseDurationTable,
  parseShard,
  shardFiles,
  testListLines,
} from './chromium-shard.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway repo holding the given files below it. */
function fixtureRoot(files: readonly string[]): string {
  const root = mkdtempSync(join(tmpdir(), 'chromium-shard-'));
  dirs.push(root);
  for (const file of files) {
    mkdirSync(join(root, file, '..'), { recursive: true });
    writeFileSync(join(root, file), '');
  }
  return root;
}

const spec = (name: string) => `tests/e2e/${name}.spec.ts`;

describe('chromium shard planner', () => {
  it('discovers every spec under the test directory, and only specs', () => {
    const root = fixtureRoot([
      spec('b'),
      spec('a'),
      'tests/e2e/nested/c.spec.ts',
      'tests/e2e/helper.ts',
      'tests/e2e/shard-durations.json',
      'tests/other/d.spec.ts',
    ]);
    expect(discoverSpecs(root)).toEqual([spec('a'), spec('b'), 'tests/e2e/nested/c.spec.ts']);
  });

  it('puts each discovered spec on exactly one of five shards, unlisted ones at the median', () => {
    // Table values 1, 2, 4, 8: median (2 + 4) / 2 = 3. The table's stale entry is not discovered.
    const table = parseDurationTable({
      [spec('a')]: 8,
      [spec('b')]: 4,
      [spec('c')]: 2,
      [spec('stale')]: 1,
    });
    const files = [spec('a'), spec('b'), spec('c'), spec('x'), spec('y'), spec('z')];
    const shards = assignShards(files, table, 5);
    expect(shards).toHaveLength(5);
    expect(shards.flat().sort()).toEqual([...files].sort());
    // Order a 8, b 4, x 3, y 3, z 3 (unlisted at 3, by path), c 2; c meets three shards at 3 and
    // joins the first of them.
    expect(shards).toEqual([
      [spec('a')],
      [spec('b')],
      [spec('x'), spec('c')],
      [spec('y')],
      [spec('z')],
    ]);
  });

  it('breaks equal weights by path and equal loads by shard number, whatever the input order', () => {
    const table = parseDurationTable({ [spec('a')]: 1 });
    const files = [spec('d'), spec('b'), spec('a'), spec('c')];
    const expected = [[spec('a'), spec('d')], [spec('b')], [spec('c')]];
    expect(assignShards(files, table, 3)).toEqual(expected);
    expect(assignShards([...files].reverse(), table, 3)).toEqual(expected);
  });

  it('takes the median of an odd or even count', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(() => median([])).toThrow();
  });

  it('refuses malformed weights, bad shard arguments and an empty assignment', () => {
    for (const weight of [0, -1, Number.NaN, '3', null]) {
      expect(() => parseDurationTable({ [spec('a')]: weight })).toThrow(/malformed weight/);
    }
    expect(() => parseDurationTable([])).toThrow();
    expect(() => parseDurationTable({})).toThrow(/empty/);
    for (const argument of [undefined, '', '0/5', '6/5', '1', '1/0', '1.5/5', ' 1/5']) {
      expect(() => parseShard(argument)).toThrow();
    }
    expect(parseShard('5/5')).toEqual({ index: 5, total: 5 });
    const table = parseDurationTable({ [spec('a')]: 1 });
    expect(() => shardFiles([spec('a')], table, { index: 2, total: 2 })).toThrow(/no spec files/);
    expect(shardFiles([spec('a')], table, { index: 1, total: 2 })).toEqual([spec('a')]);
  });

  it('writes test-list paths relative to the test directory', () => {
    expect(testListLines([spec('a'), 'tests/e2e/nested/c.spec.ts'])).toEqual([
      'a.spec.ts',
      'nested/c.spec.ts',
    ]);
    expect(() => testListLines(['tests/other/d.spec.ts'])).toThrow(/outside/);
    // Playwright would read these as a comment, a project, a title path or a line number.
    for (const name of ['#promotion', '[x]y', 'a>b', 'a›b'])
      expect(() => testListLines([`tests/e2e/${name}.spec.ts`])).toThrow(/test list/);
    expect(() => testListLines(['tests/e2e/a.spec.ts:12'])).toThrow(/test list/);
  });

  it('commits a well-formed duration table of repo-relative spec paths', () => {
    const table = parseDurationTable(JSON.parse(readFileSync(DURATION_TABLE, 'utf8')));
    for (const file of Object.keys(table)) expect(file).toMatch(/^tests\/e2e\/.+\.spec\.ts$/);
  });

  it('runs the same five shards in the workflow matrix and the verification plan', () => {
    const shards = [1, 2, 3, 4, 5].map((index) => `${index}/5`);
    const workflow = readFileSync('.github/workflows/verify.yml', 'utf8');
    const matrix = [...workflow.matchAll(/\{ browser: chromium, shard: (\S+), slug: (\S+) \}/g)];
    expect(matrix.map(([, shard, slug]) => [shard, slug])).toEqual(
      shards.map((shard, index) => [shard, `chromium-${index + 1}`]),
    );
    expect(workflow).toContain(
      'run: pnpm exec tsx scripts/chromium-shard.ts ${{ matrix.shard }} --run',
    );
    const plan = JSON.parse(readFileSync('scripts/verification-plan.json', 'utf8')) as {
      checks: { id: string; tier: string; command: string }[];
    };
    expect(plan.checks.filter((check) => check.tier === 'ci')).toEqual(
      shards.map((shard, index) => ({
        id: `ci-e2e-chromium-${index + 1}`,
        tier: 'ci',
        command: `pnpm exec tsx scripts/chromium-shard.ts ${shard} --run`,
      })),
    );
  });
});
