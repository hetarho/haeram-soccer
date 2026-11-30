import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Duration-balanced Chromium CI shards (ARCH-23, ARCH-30).
 *
 *   pnpm exec tsx scripts/chromium-shard.ts N/5          print shard N's spec files, one a line
 *   pnpm exec tsx scripts/chromium-shard.ts N/5 --run    run them on the `chromium` project
 *
 * Every `*.spec.ts` under the Chromium test directory goes to exactly one shard, whatever the
 * duration table lists: longest first (descending weight, then path in code-unit order), each
 * onto the shard with the least total so far, equal totals to the lower shard number. A file the
 * table does not list weighs the median of the table's values. `--run` hands the shard's files to
 * pinned Playwright's `--test-list` (paths relative to `testDir`), so Playwright's count split
 * (`--shard`, `PWTEST_SHARD_WEIGHTS`) plays no part, and the config's `fullyParallel` lets both CI
 * workers take individual tests from the list. Its exit status is Playwright's.
 *
 * The table, `tests/e2e/shard-durations.json`, maps each repo-relative spec path to its
 * worker-minutes: the sum of its tests' durations across workers. Refresh it as a separate change
 * after a main run, never from CI or the gate: for each of the run's five `e2e (chromium N/5)`
 * jobs read the public check-run annotations
 * (`GET /repos/<owner>/<repo>/check-runs/<job id>/annotations`); every warning
 * `tests/config/chromium-annotations.ts` published names a spec path and carries JSON with
 * `durationMs`. Set that file's entry to durationMs / 60,000 (one decimal). A job that published
 * fewer than ten warnings ran each of its other files in a minute or less: cap those entries at 1.
 * A job at the ten-warning cap says nothing about its other files, which keep their values.
 */

export const CHROMIUM_TEST_DIR = 'tests/e2e';
export const DURATION_TABLE = `${CHROMIUM_TEST_DIR}/shard-durations.json`;

export type DurationTable = Readonly<Record<string, number>>;
export type Shard = { index: number; total: number };

/** The table as committed, refusing anything but finite positive worker-minutes per path. */
export function parseDurationTable(raw: unknown): DurationTable {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw new Error('the shard duration table must be an object of spec path to worker-minutes');
  const entries = Object.entries(raw);
  if (entries.length === 0) throw new Error('the shard duration table is empty');
  for (const [file, minutes] of entries) {
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0)
      throw new Error(`malformed weight for ${file}: ${JSON.stringify(minutes)}`);
  }
  return Object.fromEntries(entries) as Record<string, number>;
}

/** The middle value, or the mean of the middle two of an even count. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('no values for a median');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** `N/M` with whole numbers 1 ≤ N ≤ M. */
export function parseShard(argument: string | undefined): Shard {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(argument ?? '');
  if (!match) throw new Error(`expected a shard as N/M, got ${JSON.stringify(argument)}`);
  const shard = { index: Number(match[1]), total: Number(match[2]) };
  if (shard.index > shard.total) throw new Error(`shard ${argument} is past its total`);
  return shard;
}

/** Code-unit order, the same on every host and locale. */
function byPath(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Longest-processing-time assignment of `files` to `total` shards; shard 1 is element 0. */
export function assignShards(
  files: readonly string[],
  table: DurationTable,
  total: number,
): string[][] {
  if (!Number.isInteger(total) || total < 1) throw new Error(`bad shard count ${total}`);
  if (new Set(files).size !== files.length) throw new Error('a spec file is listed twice');
  const fallback = median(Object.values(table));
  const weighted = files
    .map((file) => ({ file, weight: Object.hasOwn(table, file) ? table[file] : fallback }))
    .sort((a, b) => b.weight - a.weight || byPath(a.file, b.file));
  const shards = Array.from({ length: total }, () => ({ load: 0, files: [] as string[] }));
  for (const { file, weight } of weighted) {
    let target = shards[0];
    for (const shard of shards) if (shard.load < target.load) target = shard;
    target.load += weight;
    target.files.push(file);
  }
  return shards.map((shard) => shard.files);
}

/** Repo-relative POSIX paths of every `*.spec.ts` below `testDir`, sorted. */
export function discoverSpecs(root: string, testDir = CHROMIUM_TEST_DIR): string[] {
  return readdirSync(join(root, testDir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.spec.ts'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort(byPath);
}

/** Shard `shard.index`'s files, refusing an empty assignment before anything is launched. */
export function shardFiles(files: readonly string[], table: DurationTable, shard: Shard): string[] {
  const assigned = assignShards(files, table, shard.total)[shard.index - 1];
  if (!assigned || assigned.length === 0)
    throw new Error(`shard ${shard.index}/${shard.total} has no spec files assigned`);
  return assigned;
}

/**
 * Pinned Playwright 1.63 reads a `--test-list` line as a comment when it starts with `#`, trims it,
 * splits titles at `›` or `>`, takes a leading `[` as a project and a trailing `:<number>` as a
 * line, so a path like that would silently select nothing.
 */
const UNLISTABLE = /^[#[]|[>›]|:\d+$|^\s|\s$/;

/** `--test-list` lines: each file relative to `testDir`, as Playwright matches them. */
export function testListLines(files: readonly string[], testDir = CHROMIUM_TEST_DIR): string[] {
  const prefix = `${testDir}/`;
  return files.map((file) => {
    if (!file.startsWith(prefix)) throw new Error(`${file} is outside ${testDir}`);
    const line = file.slice(prefix.length);
    if (UNLISTABLE.test(line)) throw new Error(`${file} cannot be named in a Playwright test list`);
    return line;
  });
}

function main(argv: readonly string[]): number {
  const run = argv.includes('--run');
  const rest = argv.filter((argument) => argument !== '--run');
  if (rest.length !== 1) throw new Error('usage: tsx scripts/chromium-shard.ts N/M [--run]');
  const shard = parseShard(rest[0]);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const table = parseDurationTable(JSON.parse(readFileSync(join(root, DURATION_TABLE), 'utf8')));
  const files = shardFiles(discoverSpecs(root), table, shard);
  if (!run) {
    process.stdout.write(`${files.join('\n')}\n`);
    return 0;
  }
  const listFile = join(root, '.tmp', 'verification', `chromium-shard-${shard.index}.txt`);
  mkdirSync(dirname(listFile), { recursive: true });
  writeFileSync(listFile, `${testListLines(files).join('\n')}\n`);
  console.log(`chromium shard ${shard.index}/${shard.total}: ${files.length} spec files`);
  const result = spawnSync(
    'pnpm',
    ['exec', 'playwright', 'test', '--project=chromium', '--test-list', listFile],
    { cwd: root, stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 2;
  }
}
