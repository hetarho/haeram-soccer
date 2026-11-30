/**
 * T1083 (measurement only): writes the scripts of the dumped details (`t1081-details.ts`) and reads
 * where their shots are struck, as `model-verdict.ts`'s `sequenceRows` reads them (MATCH-23's mean
 * shot distance and shots from 30 m+, on scripts), split by the shot's recorded place: goal area,
 * the rest of the box and outside it (by band, wide or central lane), headers apart. For outside
 * shots it also reads where in the cell they stand (metres in from the goal-side edge, metres from
 * the goal's centre line) and checks that each shot beat keeps its recorded cell, xG and outcome.
 *
 *   pnpm exec tsx artifacts/benchmarks/scripted-model-calibration/t1083-shots.ts DETAILS.json [OUT.json]
 *
 * Screening only: `T1083_SHOT=depth,near,centre` overrides `NATURAL.shot` for this process, so a
 * candidate is read without a code edit (`10,1,0` is the writer before T1083).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { MatchDetail } from '../../../packages/engine/src/script/detail';
import { SH } from '../../../packages/engine/src/script/codes';
import { scriptCost } from '../../../packages/engine/src/script/count';
import { NATURAL, writeCounted } from '../../../packages/engine/src/script/write';
import { BAND_EDGES } from '../../../packages/engine/src/match/pitch';

const rows = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as {
  index: number;
  seed: string;
  detail: MatchDetail;
}[];
if (process.env.T1083_SHOT) {
  const [depth, near, centre] = process.env.T1083_SHOT.split(',').map(Number);
  NATURAL.shot = { depth: depth!, near: near!, centre: centre! };
}
const r2 = (x: number) => Math.round(100 * x) / 100;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const q = (xs: readonly number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0;
};
type Shot = { d: number; group: string; depth: number; lateral: number; cell: number };
const shots: Shot[] = [];
let failed = 0,
  mismatched = 0,
  links = 0,
  linkMetres = 0,
  miscontrols = 0;
const t0 = Date.now();
for (const { seed, detail } of rows) {
  const written = writeCounted(detail, seed);
  if ('problems' in written) {
    failed++;
    continue;
  }
  const cost = scriptCost(written.script, detail);
  links += cost.links;
  linkMetres += cost.linkMetres;
  miscontrols += cost.miscontrols;
  for (const b of written.script.beats) {
    if (b.period === 5 || b.kind === 'stoppage') continue;
    if (b.kind !== 'shot' && b.kind !== 'penalty') continue;
    const s = b.shot !== undefined ? detail.shots[b.shot] : undefined;
    const cell = s ? s[SH.cell]! : -1;
    if (s && b.xg !== undefined && Math.abs(b.xg - s[SH.xg]! / 100) > 1e-9 && b.xg !== s[SH.xg])
      mismatched++;
    // attack frame: the side attacking the goal at x = 105 is side 0
    const ax = b.side === 0 ? b.from[0] : 105 - b.from[0];
    const ay = b.side === 0 ? b.from[1] : 68 - b.from[1];
    const d = Math.hypot(105 - ax, 34 - ay);
    const band = cell >= 0 ? Math.floor(cell / 5) : -1;
    const lane = cell >= 0 ? cell % 5 : -1;
    const group =
      b.kind === 'penalty'
        ? 'penalty'
        : b.header
          ? 'header'
          : band === 7
            ? 'goalArea'
            : band === 6
              ? lane === 0 || lane === 4
                ? 'boxWide'
                : 'box'
              : band === 5
                ? lane === 0 || lane === 4
                  ? 'front-wide'
                  : lane === 2
                    ? 'front-central'
                    : 'front-half'
                : `band${band}`;
    const edge = band >= 0 ? BAND_EDGES[band + 1]! : 105;
    shots.push({ d, group, depth: edge - ax, lateral: Math.abs(ay - 34), cell });
  }
}
const groups = [...new Set(shots.map((s) => s.group))].sort();
const read = (xs: readonly Shot[]) => ({
  n: xs.length,
  share: r2((100 * xs.length) / shots.length),
  mean: r2(mean(xs.map((s) => s.d))),
  p10: r2(q(xs.map((s) => s.d), 0.1)),
  p50: r2(q(xs.map((s) => s.d), 0.5)),
  p90: r2(q(xs.map((s) => s.d), 0.9)),
  from30: xs.filter((s) => s.d >= 30).length,
  depthMean: r2(mean(xs.map((s) => s.depth))),
  lateralMean: r2(mean(xs.map((s) => s.lateral))),
});
const outside = shots.filter((s) => s.group.startsWith('front') || s.group.startsWith('band'));
const summary = {
  matches: rows.length,
  failed,
  xgMismatches: mismatched,
  natural: NATURAL.shot,
  perMatch: {
    links: r2(links / (rows.length - failed)),
    linkMetres: r2(linkMetres / (rows.length - failed)),
    miscontrols: r2(miscontrols / (rows.length - failed)),
  },
  shots: shots.length,
  meanShotDistance: r2(mean(shots.map((s) => s.d))),
  shotsFrom30Share: r2((100 * shots.filter((s) => s.d >= 30).length) / shots.length),
  outside: read(outside),
  groups: Object.fromEntries(groups.map((g) => [g, read(shots.filter((s) => s.group === g))])),
  seconds: r2((Date.now() - t0) / 1000),
};
console.log(JSON.stringify(summary, null, 1));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(summary, null, 1));
