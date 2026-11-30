/**
 * T1081 (measurement only): writes the scripts of the dumped details (`t1081-details.ts`) and
 * reads the writer's minutes and invention without staging: beats a script minute (the most in
 * one minute and in two running minutes), minutes holding more than twice the mean, the linking
 * carries, heavy touches and restarts without a recorded delivery (→MATCH-38), and exactness.
 *
 *   pnpm exec tsx artifacts/benchmarks/scripted-model-calibration/t1081-probe.ts DETAILS.json [OUT.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { MatchDetail } from '../../../packages/engine/src/script/detail';
import { scriptCost } from '../../../packages/engine/src/script/count';
import { NATURAL, writeCounted } from '../../../packages/engine/src/script/write';

// Screening only: `T1081_SPREAD=weight,cap` overrides the writer's spread rule for this process.
if (process.env.T1081_SPREAD) {
  const [weight, cap] = process.env.T1081_SPREAD.split(',').map(Number);
  NATURAL.spread = { weight: weight!, cap: cap! };
}

const rows = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as {
  index: number;
  tune: boolean;
  seed: string;
  detail: MatchDetail;
}[];
const t0 = Date.now();
const out = rows.map(({ index, seed, detail }) => {
  const written = writeCounted(detail, seed);
  if ('problems' in written) return { index, problems: written.problems.slice(0, 5) };
  const { script } = written;
  const per = Array<number>(detail.length).fill(0);
  for (const b of script.beats) if (b.period <= 4) per[Math.floor(b.clock / 60)]!++;
  const two = per.map((n, m) => n + (per[m + 1] ?? 0));
  const mean = per.reduce((a, b) => a + b, 0) / per.length;
  const cost = scriptCost(script, detail);
  return {
    index,
    problems: [] as string[],
    beats: script.beats.length,
    maxMinute: Math.max(...per),
    maxTwo: Math.max(...two),
    worstMinute: per.indexOf(Math.max(...per)),
    over2x: per.filter((n) => n > 2 * mean).length,
    under: per.filter((n) => n < mean / 3).length,
    links: cost.links,
    linkMetres: cost.linkMetres,
    miscontrols: cost.miscontrols,
    connectiveRestarts: cost.connectiveRestarts,
  };
});
const ok = out.filter((r) => !r.problems.length) as Required<(typeof out)[number]>[];
const sum = (k: keyof (typeof ok)[number]) => ok.reduce((s, r) => s + (r[k] as number), 0);
const summary = {
  matches: out.length,
  failed: out.length - ok.length,
  maxTwo: Math.max(...ok.map((r) => r.maxTwo)),
  meanMaxTwo: Math.round((10 * sum('maxTwo')) / ok.length) / 10,
  over2x: sum('over2x'),
  under: sum('under'),
  links: Math.round((10 * sum('links')) / ok.length) / 10,
  linkMetres: Math.round(sum('linkMetres') / ok.length),
  miscontrols: Math.round((10 * sum('miscontrols')) / ok.length) / 10,
  connectiveRestarts: Math.round((10 * sum('connectiveRestarts')) / ok.length) / 10,
  seconds: (Date.now() - t0) / 1000,
};
console.log(JSON.stringify(summary));
for (const r of out)
  if (r.problems.length) console.log('FAIL', r.index, JSON.stringify(r.problems));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ summary, matches: out }, null, 1));
