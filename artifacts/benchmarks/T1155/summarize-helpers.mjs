/** Apply ARCH-34 statistics to matching cold and warm rows in a labeled helpers.mjs receipt. */
import { readFileSync } from 'node:fs';
import { median, verdict } from '../../../scripts/perf/stats.ts';

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const caseOf = ({ posted }) =>
  posted.length === 0 ? 'serial' : posted.includes('snapshot') ? 'snapshot' : 'delta';

const results = {};
for (const kind of ['snapshot', 'delta']) {
  const perProcess = report.runs.map(({ pairs }) =>
    pairs.filter(({ a, b }) => {
      if (caseOf(a) !== caseOf(b)) throw new Error('fixture-helper-topology');
      return caseOf(a) === kind;
    }),
  );
  if (perProcess.some((pairs) => !pairs.length)) throw new Error(`missing-sample:${kind}`);
  const matched = perProcess.flat();
  results[kind] = { samples: matched.length };
  for (const metric of ['main', 'wall']) {
    results[kind][metric] = {
      ...verdict(
        perProcess.map((rows) => median(rows.map(({ a, b }) => Math.log(b[metric] / a[metric])))),
      ),
      baseMedianMs: median(matched.map(({ a }) => a[metric])),
      candidateMedianMs: median(matched.map(({ b }) => b[metric])),
    };
  }
  const phases = new Set(matched.flatMap(({ a, b }) =>
    [...Object.keys(a.phases), ...Object.keys(b.phases)],
  ));
  results[kind].phaseMediansMs = Object.fromEntries(
    [...phases].map((phase) => [
      phase,
      ['a', 'b'].map((side) => {
        const times = matched.map((pair) => pair[side].phases[phase]).filter(Number.isFinite);
        return times.length ? median(times) : null;
      }),
    ]),
  );
}
console.log(JSON.stringify({ ...results, sameHash: report.sameHash, hashes: report.hashes }, null, 2));
