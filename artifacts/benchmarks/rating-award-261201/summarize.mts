import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { BallonDorPlace } from '../../../packages/contracts/src/types';
import { lineOf } from '../../../packages/engine/src/player';

interface Grade {
  id: string;
  line: string;
  minute: number;
  tenths: number;
  started: boolean;
}
interface Sample {
  sample: { seed: string; year: number };
  grades: Grade[];
  podiums: Record<string, BallonDorPlace[]>;
}

const path = process.argv[2];
assert(path, 'pass the retained JSONL result path');
const rows = readFileSync(path, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const samples = rows.filter((row): row is Sample => row.type === 'sample');
const expected = rows[0]?.samples?.length;
assert.equal(samples.length, expected, 'all declared worlds must have completed');
const grades = samples.flatMap((sample) => sample.grades.map((grade) => ({
  ...grade,
  seed: sample.sample.seed,
})));
const players = new Map<string, { line: string; weighted: number; minutes: number; starts: number; appearances: number }>();
for (const grade of grades) {
  const key = `${grade.seed}:${grade.id}`;
  const player = players.get(key) ?? {
    line: grade.line, weighted: 0, minutes: 0, starts: 0, appearances: 0,
  };
  player.weighted += grade.tenths * grade.minute;
  player.minutes += grade.minute;
  player.starts += Number(grade.started);
  player.appearances++;
  players.set(key, player);
}
const starterMeans = [...players.values()]
  .filter((player) => player.minutes >= 1350 && player.starts * 2 > player.appearances)
  .map((player) => player.weighted / player.minutes / 10)
  .sort((a, b) => a - b);
const quantile = (values: number[], p: number) => values[Math.floor((values.length - 1) * p)]!;
const median = starterMeans.length % 2
  ? quantile(starterMeans, 0.5)
  : (starterMeans[starterMeans.length / 2 - 1]! + starterMeans[starterMeans.length / 2]!) / 2;
const worldRows = samples.map((sample) => {
  const worldPlayers = new Map<string, { line: string; weighted: number; minutes: number }>();
  for (const grade of sample.grades) {
    const player = worldPlayers.get(grade.id) ?? { line: grade.line, weighted: 0, minutes: 0 };
    player.weighted += grade.tenths * grade.minute;
    player.minutes += grade.minute;
    worldPlayers.set(grade.id, player);
  }
  const eligible = [...worldPlayers.values()].filter((player) => player.minutes >= 1350);
  return {
    seed: sample.sample.seed,
    mean: sample.grades.reduce((sum, grade) => sum + grade.tenths * grade.minute, 0) /
      sample.grades.reduce((sum, grade) => sum + grade.minute, 0) / 10,
    maximum: Math.max(...eligible.map((player) => player.weighted / player.minutes / 10)),
    lineMaximum: Object.fromEntries(['GK', 'DF', 'MF', 'FW'].map((line) => [
      line,
      Math.max(...eligible.filter((player) => player.line === line)
        .map((player) => player.weighted / player.minutes / 10), -Infinity),
    ])),
  };
});
const range = (values: number[]) => [Math.min(...values), Math.max(...values)];
const tally = (variant: string) => {
  const wins = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const podium = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const sample of samples) {
    const places = sample.podiums[variant]!;
    wins[lineOf(places[0]!.position)]++;
    for (const place of places) podium[lineOf(place.position)]++;
  }
  return { seasons: samples.length, wins, podium };
};
const candidatePodiums = samples.flatMap((sample) => sample.podiums['combined-candidate']!
  .map((place) => ({ seed: sample.sample.seed, position: place.position, rating: place.rating })));
const ratedPodiums = candidatePodiums.filter((place) => place.rating !== undefined);
const inBandPodiums = ratedPodiums.filter(({ rating }) =>
  rating!.averageTenths >= 75 && rating!.averageTenths <= 83);
console.log(JSON.stringify({
  samples: samples.length,
  positiveMinuteGrades: grades.length,
  uniquePlayerSeasons: players.size,
  appearanceWeightedMean: grades.reduce((sum, grade) => sum + grade.tenths, 0) / grades.length / 10,
  pooledMean: grades.reduce((sum, grade) => sum + grade.tenths * grade.minute, 0) /
    grades.reduce((sum, grade) => sum + grade.minute, 0) / 10,
  starterCount: starterMeans.length,
  starterMedian: median,
  starterMiddleHalf: [quantile(starterMeans, 0.25), quantile(starterMeans, 0.75)],
  seasonMeanRange: range(worldRows.map((world) => world.mean)),
  topFlightMaximumRange: range(worldRows.map((world) => world.maximum)),
  lineMaximumRanges: Object.fromEntries(['GK', 'DF', 'MF', 'FW'].map((line) => [
    line,
    range(worldRows.map((world) => world.lineMaximum[line] as number).filter(Number.isFinite)),
  ])),
  eachWorld: worldRows,
  podiumRatings: {
    sampleSize: ratedPodiums.length,
    bandShare75To83: inBandPodiums.length / ratedPodiums.length,
    inBand: inBandPodiums.length,
    below75: ratedPodiums.filter(({ rating }) => rating!.averageTenths < 75).length,
    above83: ratedPodiums.filter(({ rating }) => rating!.averageTenths > 83).length,
    outliers: ratedPodiums.filter(({ rating }) => rating!.averageTenths < 75 || rating!.averageTenths > 83),
  },
  podiumVariants: {
    awardShare25: tally('award-share-25'),
    combinedCandidate: tally('combined-candidate'),
  },
}, null, 2));
