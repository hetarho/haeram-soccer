/**
 * T1086: the call on `pair.ts` runs (→ARCH-34): per process the median log-ratio of its paired
 * saves (candidate over baseline), over processes a trimmed mean with a 95% bootstrap interval.
 *
 *   tsx artifacts/benchmarks/T1086/summary.ts <dir of run-*.json> [--out <summary.json>]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { median, verdict } from '../../../scripts/perf/stats';

const args = process.argv.slice(2);
const dir = args[0];
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : undefined;
interface Sample {
  kind: string;
  baseMs: number;
  candidateMs: number;
  baseWall: number;
  candidateWall: number;
}
const runs = readdirSync(dir!)
  .filter((file) => /^run-\d+\.json$/.test(file))
  .map(
    (file) =>
      JSON.parse(readFileSync(join(dir!, file), 'utf8')) as {
        mismatches: number;
        identical: boolean;
        year: number;
        tables: Record<string, string>;
        samples: Sample[];
        environment: { loadavg: number[] };
      },
  );
const call = (kind: string, cpu: boolean) =>
  verdict(
    runs.map((run) =>
      median(
        run.samples
          .filter((s) => s.kind === kind)
          .map((s) => Math.log(cpu ? s.candidateMs / s.baseMs : s.candidateWall / s.baseWall)),
      ),
    ),
  );
const medianOf = (kind: string, side: 'baseMs' | 'candidateMs') =>
  median(runs.flatMap((run) => run.samples.filter((s) => s.kind === kind).map((s) => s[side])));
const summary = {
  processes: runs.length,
  pairs: Object.fromEntries(
    ['decision', 'stop'].map((kind) => [
      kind,
      runs.reduce((n, run) => n + run.samples.filter((s) => s.kind === kind).length, 0),
    ]),
  ),
  mismatches: runs.reduce((n, run) => n + run.mismatches, 0),
  identical: runs.every((run) => run.identical),
  sameTablesAcrossRuns: new Set(runs.map((run) => JSON.stringify(run.tables))).size === 1,
  year: runs[0]?.year,
  loads: runs.map((run) => run.environment.loadavg[0]),
  decision: {
    cpu: call('decision', true),
    wall: call('decision', false),
    baseCpuMs: medianOf('decision', 'baseMs'),
    candidateCpuMs: medianOf('decision', 'candidateMs'),
  },
  stop: {
    cpu: call('stop', true),
    wall: call('stop', false),
    baseCpuMs: medianOf('stop', 'baseMs'),
    candidateCpuMs: medianOf('stop', 'candidateMs'),
  },
};
if (out) writeFileSync(out, JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
