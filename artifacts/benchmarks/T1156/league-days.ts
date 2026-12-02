import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentDay } from '../../../packages/engine/src/calendar';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { advanceDays } from '../../../packages/engine/src/season';
import { median, verdict } from '../../../scripts/perf/stats';

type Timing = { cpu: number; wall: number };
type Pair = { label: string; a: Timing; b: Timing };
const sample = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as {
  workload: string;
  seed: string;
  reps: number;
  warm: number;
  sameHash: boolean;
  runs: { pairs: Pair[] }[];
};
assert.equal(sample.workload, 'day');
assert.ok(sample.sameHash);
const world = careerWorld({ country: 'ENG', seed: sample.seed });
world.cash = '99999999999';
const calendar = Array.from({ length: sample.warm + sample.reps }, () => {
  if (world.critical) {
    delete world.critical;
    world.revision++;
  }
  const before = world.ownMatches.length;
  advanceDays(world, 1, undefined, false);
  const records = world.ownMatches.slice(before);
  assert.ok(records.length <= 1);
  return { day: currentDay(world), kind: records[0]?.kind ?? 'other' };
}).slice(sample.warm);
for (const run of sample.runs) {
  assert.equal(run.pairs.length, calendar.length);
  for (const [index, day] of calendar.entries()) {
    assert.equal(run.pairs[index]!.label, day.kind === 'other' ? 'other' : 'own');
  }
}
const report = (kind: string) => {
  const runs = sample.runs.map(({ pairs }) =>
    pairs.filter((pair, i) => calendar[i]!.kind === kind && (pair.a.cpu >= 5 || pair.b.cpu >= 5)),
  );
  const all = runs.flat();
  const timing = (key: keyof Timing) => ({
    base: median(all.map((pair) => pair.a[key])),
    candidate: median(all.map((pair) => pair.b[key])),
    ...verdict(
      runs
        .filter((pairs) => pairs.length)
        .map((pairs) => median(pairs.map((pair) => Math.log(pair.b[key] / pair.a[key])))),
    ),
  });
  return { pairs: all.length, cpu: timing('cpu'), wall: timing('wall') };
};
const fixtureDays = calendar.filter((day) => day.kind !== 'other');
assert.ok(fixtureDays.some((day) => day.kind === 'league'));
const byKind = Object.fromEntries(
  [...new Set(fixtureDays.map((day) => day.kind))].map((kind) => [kind, report(kind)]),
);
console.log(JSON.stringify({ fixtureDays, byKind }, null, 2));
