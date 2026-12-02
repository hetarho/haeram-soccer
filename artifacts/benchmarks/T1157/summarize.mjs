/** Summarize traced allocation and require actual result and commit order against the serial run. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { median } from '../../../scripts/perf/stats.ts';

const [baseFile, candidateFile, serialFile] = process.argv.slice(2);
assert(baseFile && candidateFile && serialFile);
const reports = [baseFile, candidateFile, serialFile].map((file) =>
  JSON.parse(readFileSync(file, 'utf8')),
);
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const signature = (r) => [
  r.seed,
  r.decade,
  r.steps,
  r.hash,
  r.memoryHash,
  r.reopenedHash,
  r.rows.map(({ kind, step, replyHash }) => [kind, step, replyHash]),
];
const rounds = (r) => r.rows.flatMap(({ phaseTrace }) => phaseTrace ?? []);
const commits = (r) => rounds(r).map(({ day, commits }) => [day, commits]);
for (const report of reports) {
  assert.equal(report.hash, report.reopenedHash);
  assert.deepEqual(signature(report), signature(reports[2]));
  assert.deepEqual(commits(report), commits(reports[2]));
  for (const round of rounds(report)) assert.deepEqual(round.commits, round.fixtures);
}
const helpers = (r) => rounds(r).filter(({ remote }) => remote.length > 0);
assert.deepEqual(
  helpers(reports[0]).map(({ day }) => day),
  helpers(reports[1]).map(({ day }) => day),
);
for (const report of reports.slice(0, 2)) {
  for (const round of helpers(report)) {
    assert.deepEqual(round.jobIds, round.resultIds);
    assert.equal(round.rejoined, round.fixtures.length);
    assert.equal(
      round.remote.reduce((n, worker) => n + worker.jobs, round.local.jobs),
      round.jobIds.length,
    );
  }
}

const ms = (values) => Number(median(values).toFixed(3));
function phases(rows) {
  assert(rows.length > 0);
  const remote = (worker, part) => ms(rows.map((r) => part(r.remote[worker])));
  return {
    samples: rows.length,
    days: rows.map((r) => r.day),
    jobCounts: [...new Set(rows.map((r) => [...r.remote.map((w) => w.jobs), r.local.jobs].join('/')))],
    batchEncodeMs: ms(rows.map((r) => r.encodeMs)),
    lazySnapshotMs: ms(rows.map((r) => r.snapshotMs ?? 0)),
    ownMatchMs: ms(rows.map((r) => r.ownDone - r.ownAt)),
    engineShareMs: ms(rows.map((r) => r.local.done - r.local.at)),
    helpers: rows[0].remote.map((_, worker) => ({
      wireStringUnits: remote(worker, (w) => w.wireLength),
      postMs: remote(worker, (w) => w.postDone - w.postAt),
      submitToReceiveMs: remote(worker, (w) => w.recvAt - w.sentAt),
      decodeMs: remote(worker, (w) => w.decodeDone - w.decodeAt),
      computeMs: remote(worker, (w) => w.computeDone - w.computeAt),
      replyDeliveryMs: remote(worker, (w) => w.deliveredAt - w.sendAt),
    })),
    computeSpreadMs: ms(
      rows.map((r) => {
        const spans = r.remote.map((w) => w.computeDone - w.computeAt);
        return Math.max(...spans) - Math.min(...spans);
      }),
    ),
    localEndToLastWorkerReadyMs: ms(
      rows.map((r) => Math.max(...r.remote.map((w) => w.sendAt)) - r.local.done),
    ),
    localEndToSettleStartMs: ms(rows.map((r) => r.settleAt - r.local.done)),
    poolEndToSettleStartMs: ms(rows.map((r) => r.settleAt - r.poolDone)),
    rosterJoinMs: ms(rows.map((r) => r.joinDone - r.joinAt)),
    finalSettlementMs: ms(rows.map((r) => r.settleDone - r.settleAt)),
  };
}
const output = {
  inputs: { decade: reports[0].decade, seed: reports[0].seed, steps: reports[0].steps },
  environments: reports.map((r) => r.environment),
  liveAndReopenedFacts: reports[0].hash,
  canonicalMemory: reports[0].memoryHash,
  replyCount: reports[0].rows.length,
  replySequence: digest(signature(reports[0]).at(-1)),
  commitOrder: digest(commits(reports[0])),
  jobOrder: digest(helpers(reports[0]).map(({ day, resultIds }) => [day, resultIds])),
  measurements: reports.slice(0, 2).map((r) => ({
    cold: phases(helpers(r).filter(({ remote }) => remote.some((w) => w.snapshot))),
    warm: phases(helpers(r).filter(({ remote }) => remote.every((w) => !w.snapshot))),
  })),
  rawFiles: [baseFile, candidateFile, serialFile].map((file) =>
    createHash('sha256').update(readFileSync(file)).digest('hex'),
  ),
};
console.log(JSON.stringify(output, null, 2));
