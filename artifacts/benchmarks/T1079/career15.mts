// Scratch: a 1980 takeover world (save-db-bench build) funded as the career fixture funds it
// (careerFunds) and lived 15 seasons with every business decision delegated; stops early if the
// career ends. Usage: tsx career15.mts <root> <in.bin> <out.bin>
import { readFileSync, writeFileSync } from 'node:fs';
import v8 from 'node:v8';
const [root, input, out] = process.argv.slice(2);
const { simulateSeason } = await import(`${root}/packages/engine/src/season.ts`);
const { careerFunds } = await import(`${root}/packages/engine/src/career.testkit.ts`);
const w = v8.deserialize(readFileSync(input!));
w.cash = careerFunds(w).toString();
const r = w.settings.responsibilities;
for (const key of Object.keys(r)) r[key] = 'delegated';
const t0 = performance.now();
for (let s = 0; s < 15; s++) {
  if (w.critical) delete w.critical;
  simulateSeason(w);
  console.error(`season ${w.year} people ${Object.keys(w.people ?? {}).length} ended ${!!(w.ended || w.bankrupt)} ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  if (w.ended || w.bankrupt) break;
}
writeFileSync(out!, v8.serialize(w));
