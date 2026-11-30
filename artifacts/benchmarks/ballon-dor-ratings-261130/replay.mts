import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { BallonDorPlace, World } from '../../../packages/contracts/src/types';
import { BALLON_DOR_CONFIG } from '../../../packages/engine/src/ballon-dor';
import { ballonDorPodium } from '../../../packages/engine/src/ballon-dor-award';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { finishEurope } from '../../../packages/engine/src/europe';
import { lineOf } from '../../../packages/engine/src/player';
import { advanceRound, closeSeason } from '../../../packages/engine/src/season';
import { staffAuthority } from '../../../packages/engine/src/testing';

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
  world.settings = staffAuthority(2);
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
  return { sample, podiums };
}

const recipe = fileURLToPath(import.meta.url);
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
if (process.argv[2] === '--sample') {
  console.log(JSON.stringify(replay(Number(process.argv[3]))));
} else {
  assert.equal(git('status', '--porcelain'), '');
  const provenance = {
    commit: git('rev-parse', 'HEAD'),
    tree: git('rev-parse', 'HEAD^{tree}'),
    recipeSha256: createHash('sha256').update(readFileSync(recipe)).digest('hex'),
    node: process.version,
  };
  const workers = Number(process.argv[2] ?? 6);
  assert(Number.isInteger(workers) && workers > 0 && workers <= SAMPLES.length);
  const run = promisify(execFile);
  const replays: Replay[] = [];
  console.log(JSON.stringify({ type: 'manifest', provenance, samples: SAMPLES, variants: VARIANTS }));
  await Promise.all(
    Array.from({ length: workers }, async (_, worker) => {
      for (let index = worker; index < SAMPLES.length; index += workers) {
        const { stdout } = await run(
          process.execPath,
          ['--import', 'tsx', recipe, '--sample', String(index)],
          { maxBuffer: 1 << 20 },
        );
        replays[index] = JSON.parse(stdout) as Replay;
        console.log(JSON.stringify({ type: 'sample', index, ...replays[index] }));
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
  const summary = VARIANTS.map((variant) => ({
    ...variant,
    ...tally(variant.id, replays),
    byEra: [1962, 1988, 2024].map((year) => ({
      year,
      ...tally(variant.id, replays.filter(({ sample }) => sample.year === year)),
    })),
  }));
  console.log(JSON.stringify({ type: 'summary', provenance, summary }));
}
