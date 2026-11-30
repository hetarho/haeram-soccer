import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { BallonDorPlace, World } from '../../../packages/contracts/src/types';
import { BALLON_DOR_CONFIG } from '../../../packages/engine/src/ballon-dor';
import { ballonDorPodium } from '../../../packages/engine/src/ballon-dor-award';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { finishEurope } from '../../../packages/engine/src/europe';
import { MATCH_MODEL_RELEASE } from '../../../packages/engine/src/match-model';
import { lineOf } from '../../../packages/engine/src/player';
import { advanceRound, closeSeason } from '../../../packages/engine/src/season';

const SAMPLES = [1962, 1988, 2024].flatMap((year) =>
  Array.from({ length: 8 }, (_, index) => ({
    year,
    seed: `award-positions-${year}-${index + 1}`,
    club: 'ENG:0:0:0',
  })),
);
const VARIANTS = [
  { id: 'initial', productionShare: 0.25, maximum: 240 },
  { id: 'production-45', productionShare: 0.45, maximum: 240 },
  { id: 'production-60', productionShare: 0.6, maximum: 240 },
  { id: 'production-75', productionShare: 0.75, maximum: 240 },
  { id: 'production-90', productionShare: 0.9, maximum: 240 },
  { id: 'full-production', productionShare: 1, maximum: 240 },
  { id: 'rating-200', productionShare: 1, maximum: 200 },
  { id: 'rating-160', productionShare: 1, maximum: 160 },
  { id: 'rating-120', productionShare: 1, maximum: 120 },
] as const;

type VariantId = (typeof VARIANTS)[number]['id'];
interface Replay {
  sample: (typeof SAMPLES)[number];
  podiums: Record<VariantId, BallonDorPlace[]>;
}

function replay(index: number): Replay {
  const sample = SAMPLES[index];
  assert(sample);
  const world = careerWorld(sample);
  for (let round = 0; round < 46; round++) advanceRound(world, undefined, false);
  assert.equal(world.round, 46);

  let settled: World | undefined;
  closeSeason(world, (beforeClose) => {
    finishEurope(beforeClose);
    settled = structuredClone(beforeClose);
  });
  assert(settled);
  const stored = world.history.at(-1)!;
  assert.equal(stored.year, sample.year);
  assert(stored.ballonDor?.length === 3 && stored.ballonDor.every((place) => place.rating));
  assert.deepEqual(ballonDorPodium(settled, stored.champions), stored.ballonDor);

  const config = BALLON_DOR_CONFIG;
  const original = config.rating;
  assert.equal(original.productionShare, VARIANTS[0].productionShare);
  assert.equal(original.maximum, VARIANTS[0].maximum);
  const podiums = {} as Replay['podiums'];
  try {
    for (const { id, productionShare, maximum } of VARIANTS) {
      config.rating = { ...original, productionShare, maximum };
      const podium = ballonDorPodium(settled, stored.champions);
      assert(podium?.length === 3 && podium.every((place) => place.rating));
      podiums[id] = podium;
    }
  } finally {
    config.rating = original;
  }
  assert.deepEqual(podiums.initial, stored.ballonDor);
  return { sample, podiums };
}

const recipe = fileURLToPath(import.meta.url);
const cwd = fileURLToPath(new URL('../../../', import.meta.url));
const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const sha256 = (path: string | URL) => createHash('sha256').update(readFileSync(path)).digest('hex');
if (process.argv[2] === '--sample') {
  console.log(JSON.stringify(replay(Number(process.argv[3]))));
} else {
  assert.equal(git('status', '--porcelain'), '');
  const provenance = {
    commit: git('rev-parse', 'HEAD'),
    tree: git('rev-parse', 'HEAD^{tree}'),
    recipeSha256: sha256(recipe),
    lockfileSha256: sha256(new URL('../../../pnpm-lock.yaml', import.meta.url)),
    node: process.version,
    tsx: createRequire(import.meta.url)('tsx/package.json').version,
    platform: process.platform,
    architecture: process.arch,
    model: MATCH_MODEL_RELEASE,
  };
  const workers = Number(process.argv[2] ?? 6);
  assert(Number.isInteger(workers) && workers > 0 && workers <= SAMPLES.length);
  const run = promisify(execFile);
  const replays: (Replay | undefined)[] = Array(SAMPLES.length).fill(undefined);
  const failures: { index: number; sample: (typeof SAMPLES)[number]; error: string }[] = [];
  console.log(
    JSON.stringify({
      type: 'manifest',
      provenance,
      workers,
      args: process.argv.slice(2),
      samples: SAMPLES,
      variants: VARIANTS,
    }),
  );
  await Promise.all(
    Array.from({ length: workers }, async (_, worker) => {
      for (let index = worker; index < SAMPLES.length; index += workers) {
        try {
          const { stdout } = await run(
            process.execPath,
            ['--import', 'tsx', recipe, '--sample', String(index)],
            { cwd, maxBuffer: 1 << 20, timeout: 8 * 60_000 },
          );
          const result = JSON.parse(stdout) as Replay;
          assert.deepEqual(result.sample, SAMPLES[index]);
          replays[index] = result;
          console.log(JSON.stringify({ type: 'sample', index, ...result }));
        } catch (error) {
          const failure = {
            index,
            sample: SAMPLES[index]!,
            error: error instanceof Error ? error.message : String(error),
          };
          failures.push(failure);
          console.log(JSON.stringify({ type: 'failure', ...failure }));
        }
      }
    }),
  );
  assert.equal(git('rev-parse', 'HEAD'), provenance.commit);
  assert.equal(git('status', '--porcelain'), '');

  const tally = (id: VariantId, seasons: readonly Replay[]) => {
    const wins = { GK: 0, DF: 0, MF: 0, FW: 0 };
    const podium = { GK: 0, DF: 0, MF: 0, FW: 0 };
    for (const replay of seasons) {
      const places = replay.podiums[id];
      wins[lineOf(places[0]!.position)]++;
      for (const place of places) podium[lineOf(place.position)]++;
    }
    return { seasons: seasons.length, wins, podium };
  };
  const completed = replays.filter((replay): replay is Replay => replay !== undefined);
  const complete = completed.length === SAMPLES.length;
  const summary = VARIANTS.map((variant) => ({
    ...variant,
    ...tally(variant.id, completed),
    byEra: [1962, 1988, 2024].map((year) => ({
      year,
      ...tally(variant.id, completed.filter(({ sample }) => sample.year === year)),
    })),
  }));
  console.log(JSON.stringify({ type: 'summary', provenance, complete, failures, summary }));
  if (!complete) process.exitCode = 1;
}
