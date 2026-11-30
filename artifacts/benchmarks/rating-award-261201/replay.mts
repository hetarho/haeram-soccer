import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { BallonDorPlace, World } from '../../../packages/contracts/src/types';
import { M } from '../../../packages/contracts/src/detail';
import { BALLON_DOR_CONFIG } from '../../../packages/engine/src/ballon-dor';
import { ballonDorPodium } from '../../../packages/engine/src/ballon-dor-award';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { finishEurope } from '../../../packages/engine/src/europe';
import { MATCH_MODEL_RELEASE } from '../../../packages/engine/src/match-model';
import { lineOf } from '../../../packages/engine/src/player';
import { simulateMatch } from '../../../packages/engine/src/match';
import { advanceRound, closeSeason } from '../../../packages/engine/src/season';

const SAMPLES = [1962, 1988, 2024].flatMap((year) =>
  Array.from({ length: 8 }, (_, index) => ({
    year,
    seed: `award-positions-${year}-${index + 1}`,
    club: 'ENG:0:0:0',
  })),
);
const VARIANTS = [
  { id: 'award-share-25', productionShare: 0.25, maximum: 240 },
  { id: 'combined-candidate', productionShare: 1, maximum: 240 },
] as const;

type VariantId = (typeof VARIANTS)[number]['id'];
interface Replay {
  sample: (typeof SAMPLES)[number];
  podiums: Record<VariantId, BallonDorPlace[]>;
  grades: { id: string; position: string; line: string; minute: number; tenths: number; started: boolean }[];
}

function replay(index: number): Replay {
  const sample = SAMPLES[index];
  assert(sample);
  const world = careerWorld(sample);
  const grades: Replay['grades'] = [];
  for (let round = 0; round < 46; round++) {
    const topFlightClubs = new Set(world.clubs.filter((club) => club.country === 'ENG' && club.tier === 0).map(({ id }) => id));
    const fixtures = world.fixtures.filter((fixture) =>
      fixture.round === round + 1 && !fixture.score && fixture.kind === 'league' &&
      topFlightClubs.has(fixture.home) && topFlightClubs.has(fixture.away));
    for (const fixture of fixtures) {
      const playback = simulateMatch(world, fixture, false);
      for (const squad of playback.squads) {
        const starters = new Set(squad.slice(0, 11).map(({ id }) => id));
        for (const player of playback.record.players.filter((entry) => squad.some(({ id }) => id === entry.id))) {
          const minute = player.metrics[M.minutes]!;
          if (minute <= 0 || !player.rating) continue;
          const person = world.players.find((candidate) => candidate.id === player.id);
          if (person) grades.push({
            id: player.id,
            position: person.position,
            line: lineOf(person.position),
            minute,
            tenths: player.rating[0],
            started: starters.has(player.id),
          });
        }
      }
    }
    advanceRound(world, undefined, false);
  }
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
  assert.equal(original.productionShare, 1);
  assert.equal(original.maximum, 240);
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
  assert.deepEqual(podiums['combined-candidate'], stored.ballonDor);
  return { sample, podiums, grades };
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
  const gradeRows = completed.flatMap(({ grades }) => grades);
  const byPlayer = new Map<string, { position: string; line: string; weighted: number; minutes: number; starts: number; appearances: number }>();
  for (const grade of gradeRows) {
    const row = byPlayer.get(grade.id) ?? {
      position: grade.position, line: grade.line, weighted: 0, minutes: 0, starts: 0, appearances: 0,
    };
    row.weighted += grade.tenths * grade.minute;
    row.minutes += grade.minute;
    row.starts += Number(grade.started);
    row.appearances++;
    byPlayer.set(grade.id, row);
  }
  const starters = [...byPlayer.values()]
    .filter((row) => row.minutes >= 1350 && row.starts * 2 > row.appearances)
    .map((row) => row.weighted / row.minutes / 10)
    .sort((a, b) => a - b);
  const median = (values: number[]) => values.length
    ? (values.length % 2 ? values[Math.floor(values.length / 2)]! :
      (values[values.length / 2 - 1]! + values[values.length / 2]!) / 2)
    : undefined;
  const byWorld = completed.map(({ sample, grades }) => {
    const players = new Map<string, { line: string; weighted: number; minutes: number }>();
    let totalWeighted = 0;
    let totalMinutes = 0;
    for (const grade of grades) {
      const row = players.get(grade.id) ?? { line: grade.line, weighted: 0, minutes: 0 };
      row.weighted += grade.tenths * grade.minute;
      row.minutes += grade.minute;
      players.set(grade.id, row);
      totalWeighted += grade.tenths * grade.minute;
      totalMinutes += grade.minute;
    }
    const eligible = [...players.values()].filter((row) => row.minutes >= 1350);
    return {
      seed: sample.seed,
      mean: totalWeighted / totalMinutes / 10,
      maximum: Math.max(...eligible.map((row) => row.weighted / row.minutes / 10), -Infinity),
      lineMaxima: Object.fromEntries(['GK', 'DF', 'MF', 'FW'].map((line) => [
        line,
        Math.max(...eligible.filter((row) => row.line === line)
          .map((row) => row.weighted / row.minutes / 10), -Infinity),
      ])),
    };
  });
  const ranges = (values: number[]) => values.length ? [Math.min(...values), Math.max(...values)] : [];
  const gradeSummary = {
    positiveMinuteGrades: gradeRows.length,
    uniquePlayers: byPlayer.size,
    pooledMean: gradeRows.reduce((sum, grade) => sum + grade.tenths * grade.minute, 0) /
      gradeRows.reduce((sum, grade) => sum + grade.minute, 0) / 10,
    starterCount: starters.length,
    starterMedian: median(starters),
    starterMiddleHalf: starters.length ? [starters[Math.floor((starters.length - 1) * 0.25)], starters[Math.ceil((starters.length - 1) * 0.75)]] : [],
    seasonMeanRange: ranges(byWorld.map(({ mean }) => mean).filter(Number.isFinite)),
    topFlightMaximumRange: ranges(byWorld.map(({ maximum }) => maximum).filter(Number.isFinite)),
    lineMaximumRanges: Object.fromEntries(['GK', 'DF', 'MF', 'FW'].map((line) => [
      line,
      ranges(byWorld.map((world) => world.lineMaxima[line]).filter((value): value is number => Number.isFinite(value))),
    ])),
  };
  console.log(JSON.stringify({ type: 'summary', provenance, complete, failures, summary, gradeSummary }));
  if (!complete) process.exitCode = 1;
}
