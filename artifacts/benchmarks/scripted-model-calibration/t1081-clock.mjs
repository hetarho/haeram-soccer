// T1081 (measurement only): the clock reads of a `model-verdict.ts stage` run — the share of long
// stretches (10+ staged seconds) whose rate lies outside limits.clockRate 0.8–1.25 and the staged
// time they hold, and the worst burst: the most beats in a stretch of at most two match minutes
// (the README's "328 beats in two match minutes" read the worst-rate stretch's beats).
//   node t1081-clock.mjs DIR   (DIR/part-*.json)
import { readdirSync, readFileSync } from 'node:fs';

const dir = process.argv[2];
const rows = readdirSync(dir)
  .filter((f) => /^part-\d+\.json$/.test(f))
  .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).matches)
  .sort((a, b) => a.index - b.index);
let long = 0,
  outside = 0,
  longSeconds = 0,
  outsideSeconds = 0,
  stretches = 0,
  out = 0;
const worst = [];
for (const r of rows) {
  if (!r.clock) continue;
  for (const [, from, to, staged, rate] of r.clock.all) {
    stretches++;
    const off = rate < 0.8 || rate > 1.25;
    if (off) out++;
    if (staged < 10) continue;
    long++;
    longSeconds += staged;
    if (off) {
      outside++;
      outsideSeconds += staged;
    }
    void from;
    void to;
  }
  const s = r.scenes?.clock;
  if (s)
    worst.push({
      index: r.index,
      fixture: r.fixture,
      beats: s.beats.length,
      minutes: Math.round(100 * (s.toMinute - s.fromMinute)) / 100,
      from: s.fromMinute,
      rate: s.rate,
    });
}
worst.sort((a, b) => b.beats - a.beats);
const inTwo = worst.filter((w) => w.minutes <= 2);
console.log(
  JSON.stringify(
    {
      matches: rows.length,
      stretches,
      outside: out,
      long,
      longOutsideShare: Math.round((1000 * outside) / long) / 1000,
      longOutsideTimeShare: Math.round((1000 * outsideSeconds) / longSeconds) / 1000,
      worstBurstWithinTwoMinutes: inTwo[0],
      worstScenes: worst.slice(0, 6),
    },
    null,
    1,
  ),
);
