/**
 * Where the `day` workload's days of one kind spend their CPU (T1085): one V8 profile per day,
 * kept only for days of the asked kind (`other` or `own`) and within a time band.
 *
 *   node artifacts/benchmarks/T1085/other-days-profile.mjs <bundle.mjs> [days=60] [top=40]
 *     [kind=other] [fromDay=0] [minMs=0] [maxMs=Infinity]
 *
 * `<bundle.mjs>` is `scripts/perf/workloads.ts` bundled as `scripts/perf/profile.mjs` bundles it
 * (it prints the bundle's path). Each kept day's samples are scaled to its measured time.
 */
import { pathToFileURL } from 'node:url';
import { Session } from 'node:inspector/promises';

const [file, daysArg, topArg, kindArg, fromArg, minArg, maxArg] = process.argv.slice(2);
const days = Number(daysArg ?? 60),
  top = Number(topArg ?? 40),
  want = kindArg ?? 'other',
  from = Number(fromArg ?? 0),
  minMs = Number(minArg ?? 0),
  maxMs = Number(maxArg ?? Infinity);
const w = (await import(pathToFileURL(file).href)).workloadOf('day', 'perf-261027');
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval', { interval: 200 });
const self = new Map(),
  inclusive = new Map(),
  kinds = {};
let total = 0,
  kept = 0;
const keyOf = (node) => {
  const f = node.callFrame;
  return `${f.functionName || '(anonymous)'}${f.url ? ` :${f.lineNumber + 1}` : ''}`;
};
const skipped = (node) => ['(idle)', '(program)'].includes(node.callFrame.functionName);
for (let day = 0; day < days; day++) {
  await session.post('Profiler.start');
  const start = process.hrtime.bigint();
  const kind = w.rep(false);
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  const { profile } = await session.post('Profiler.stop');
  kinds[kind] = (kinds[kind] ?? 0) + 1;
  if (kind !== want || day < from || ms < minMs || ms > maxMs) continue;
  total += ms;
  kept++;
  const parent = new Map();
  for (const node of profile.nodes) for (const c of node.children ?? []) parent.set(c, node);
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const counted = profile.samples.filter((id) => !skipped(byId.get(id))).length;
  const per = ms / Math.max(counted, 1);
  for (const id of profile.samples) {
    const node = byId.get(id);
    if (skipped(node)) continue;
    self.set(keyOf(node), (self.get(keyOf(node)) ?? 0) + per);
    const seen = new Set();
    for (let n = node; n && n.callFrame.functionName !== '(root)'; n = parent.get(n.id)) {
      const key = keyOf(n);
      if (seen.has(key)) continue;
      seen.add(key);
      inclusive.set(key, (inclusive.get(key) ?? 0) + per);
    }
  }
}
console.log(
  JSON.stringify(kinds),
  `${want}: ${kept} days, ${total.toFixed(0)} ms, ${(total / Math.max(kept, 1)).toFixed(1)} ms a day, digest ${w.digest()}`,
);
for (const [title, table] of [
  ['self', self],
  ['inclusive', inclusive],
]) {
  console.log(`\n${title}`);
  for (const [key, ms] of [...table].sort((a, b) => b[1] - a[1]).slice(0, top))
    console.log(`${((100 * ms) / total).toFixed(1).padStart(5)}% ${ms.toFixed(0).padStart(6)} ms  ${key}`);
}
