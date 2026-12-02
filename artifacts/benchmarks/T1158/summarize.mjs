import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { median } from '../../../scripts/perf/stats.ts';

const files = process.argv.slice(2);
assert.equal(files.length, 9, 't1158-receipt-count');
const digest = (data) => createHash('sha256').update(data).digest('hex');
const ms = (value) => Number(value.toFixed(3));
const reports = files.map((file) => {
  const raw = readFileSync(file);
  return { report: JSON.parse(raw), sha256: digest(raw) };
});
const days = (r) => r.rows.flatMap(({ phaseTrace }) => phaseTrace ?? []);
const replies = (r) => r.rows.map(({ kind, step, replyHash }) => [kind, step, replyHash]);
const order = (r) =>
  days(r).map(({ day, recordOrder = [] }) => [day, recordOrder]).filter(([, rows]) => rows.length);
const signature = (r) => [r.hash, r.memoryHash, r.reopenedHash, replies(r), order(r)];
assert.equal(reports[0].report.decade, 1950);
assert.equal(reports[1].report.decade, 2000);
assert.deepEqual(signature(reports[2].report), signature(reports[3].report));
assert.deepEqual(signature(reports[0].report), signature(reports[4].report));
assert(days(reports[2].report).some((d) => d.day === 35 && d.cupFixtures > 0 && d.remote.length));

function leaguePhases(d) {
  assert.deepEqual(d.resultIds, d.jobIds);
  assert.deepEqual(d.commits, d.fixtures);
  assert.deepEqual(d.recordOrder.slice(0, d.fixtures.length), d.fixtures);
  assert.equal(d.rejoined, d.fixtures.length);
  assert.equal(d.recordOrder.length, d.fixtures.length + d.cupFixtures + d.europeFixtures);
  const lastReply = Math.max(...d.remote.map((w) => w.deliveredAt));
  assert(lastReply <= d.poolDone && d.local.done <= d.poolDone);
  return {
    day: d.day,
    round: d.round,
    fixtures: d.fixtures.length,
    cupFixtures: d.cupFixtures,
    europeFixtures: d.europeFixtures,
    snapshot: d.remote.some((w) => w.snapshot),
    refresh: d.marketMs !== undefined,
    lastReplyToPoolMs: ms(d.poolDone - lastReply),
    localPastLastReplyMs: ms(Math.max(0, d.local.done - lastReply)),
    poolToCompleteMs: ms(d.settleAt - d.poolDone),
    rejoinMs: ms(d.joinDone - d.joinAt),
    fallbackMs: ms(d.fallbackMs),
    orderedRecordingMs: ms(d.recordMs),
    recordValidationMs: ms(d.leagueValidationMs),
    roundMs: ms(d.roundMs),
    roundWithoutCupEuropeRefreshMs: ms(d.roundMs - d.cupMs - d.europeMs - (d.marketMs ?? 0)),
    cupMs: ms(d.cupMs),
    europeMs: ms(d.europeMs),
    tieValidationMs: ms(d.tieValidationMs ?? 0),
    marketRefreshMs: ms(d.marketMs ?? 0),
    npcGrowthMs: ms(d.growthMs ?? 0),
    marketPoolsMs: ms(d.marketPoolsMs ?? 0),
    coachingMarketMs: ms(d.coachingMarketMs ?? 0),
    shortlistMs: ms(d.shortlistMs ?? 0),
    clubDayMs: ms(d.clubDayMs),
    dailyMarketMs: ms(d.dailyMarketMs),
    delegatedBusinessMs: ms(d.delegatedBusinessMs),
    dailyStaffMs: ms(d.dailyStaffMs),
    completeThroughClubDayMs: ms(d.settleDone - d.settleAt),
    lastReplyThroughClubDayMs: ms(d.settleDone - lastReply),
  };
}

function phaseMedians(rows) {
  if (!rows.length) return null;
  return {
    days: rows.map((d) => d.day),
    ...Object.fromEntries(
      Object.keys(rows[0])
        .filter((key) => key.endsWith('Ms'))
        .map((key) => [key, ms(median(rows.map((d) => d[key])))]),
    ),
  };
}

const traces = reports.slice(0, 5).map(({ report: r, sha256 }) => {
  assert.equal(r.hash, r.reopenedHash);
  const helped = days(r)
    .filter((d) => d.remote?.length)
    .map(leaguePhases);
  const ordinary = (d) => !d.refresh && !d.cupFixtures && !d.europeFixtures;
  return {
    rawSha256: sha256,
    environment: r.environment,
    decade: r.decade,
    seed: r.seed,
    steps: r.steps,
    helpers: r.helperCount,
    liveAndReopenedFacts: r.hash,
    canonicalMemory: r.memoryHash,
    replyCount: r.rows.length,
    replySequenceSha256: digest(JSON.stringify(replies(r))),
    recordAndClockOrderSha256: digest(JSON.stringify(order(r))),
    medians: {
      cold: phaseMedians(helped.filter((d) => d.snapshot)),
      ordinaryWarm: phaseMedians(helped.filter((d) => !d.snapshot && ordinary(d))),
      refreshWithoutTies: phaseMedians(
        helped.filter((d) => d.refresh && !d.cupFixtures && !d.europeFixtures),
      ),
      leagueWithTies: phaseMedians(helped.filter((d) => d.cupFixtures || d.europeFixtures)),
    },
    helperDays: helped,
    midweekWithTies: days(r)
      .filter((d) => d.offLeague && (d.cupFixtures || d.europeFixtures))
      .map((d) => ({
        day: d.day,
        cupFixtures: d.cupFixtures,
        europeFixtures: d.europeFixtures,
        cupMs: ms(d.cupMs),
        europeMs: ms(d.europeMs),
        clubDayMs: ms(d.clubDayMs),
      })),
  };
});

const parityRuns = reports.slice(5);
const reference = parityRuns[0].report;
assert.equal(reference.helperCount, 0);
assert.equal(reference.watched.length, 1);
const parity = parityRuns.map(({ report: r, sha256 }, index) => {
  assert.equal(r.hash, r.reopenedHash);
  assert.deepEqual(signature(r), signature(reference));
  assert.deepEqual(r.watched, reference.watched);
  const faults = index > 1;
  assert.equal(r.fallbackCases.length, faults ? 2 : 0);
  if (faults) {
    const [partial, absent] = r.fallbackCases;
    const partlyRejoined = days(r).find((d) => d.day === partial.day && d.remote?.length);
    const noRejoin = days(r).find((d) => d.day === absent.day && d.remote?.length);
    assert(partlyRejoined);
    assert(noRejoin);
    assert.equal(partlyRejoined.day, 14);
    assert.equal(noRejoin.day, 21);
    assert.equal(partlyRejoined.fixtures.length - partlyRejoined.rejoined, 3);
    assert.equal(noRejoin.rejoined, 1);
    assert.equal(noRejoin.jobIds.length, absent.allMissing);
  }
  return {
    rawSha256: sha256,
    environment: r.environment,
    helpers: r.helperCount,
    fallbackCases: r.fallbackCases,
    liveAndReopenedFacts: r.hash,
    canonicalMemory: r.memoryHash,
    replyCount: r.rows.length,
    replySequenceSha256: digest(JSON.stringify(replies(r))),
    recordAndClockOrderSha256: digest(JSON.stringify(order(r))),
    watched: r.watched,
  };
});
console.log(JSON.stringify({ traces, parity }, null, 2));
