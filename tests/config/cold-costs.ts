/**
 * Seconds the costliest test files took in a cold gate (fresh worktree and world cache, 11 workers:
 * nx10's `verify:batch` on 60538381, 261110; the files T843 moved onto the released model from the
 * cold run of its 128 affected files, 12 CPUs at load about 15, 261112), so a run without vitest's
 * own duration history still starts them first (`sequencer.ts`). Plain data: a missing or renamed
 * file is ignored.
 * Refresh: each file's `endTime - startTime` of 30 s or more in a cold gate's tier reports.
 */
export const WARMED: readonly string[] = [
  // Files whose worlds the gate builds beside the tests (`scripts/warm-worlds.ts`): they start after
  // every costed file whatever their recorded duration, so the warm-up runs ahead of their timers.
  'apps/web/src/adapters/persistence.long-career.test.ts',
  'apps/web/src/runtime/coldPeople.integration.test.ts',
  'packages/engine/src/business.renewal.test.ts',
  'packages/engine/src/calendar.progression-eng.test.ts',
  'packages/engine/src/feature-replay.retained-batch.test.ts',
  'packages/engine/src/feature-replay.retained.test.ts',
  'packages/engine/src/sponsors.test.ts',
];

// The live 1930–1970 progression needs the least contention, even after warmed files.
export const LAST: readonly string[] = ['packages/engine/src/persisted-world.integration.test.ts'];

export const COLD_COSTS: Readonly<Record<string, number>> = {
  'packages/engine/src/transfers.incoming.test.ts': 599,
  'packages/engine/src/world.capacities.test.ts': 442,
  'apps/web/src/runtime/host.test.ts': 345,
  'apps/web/src/runtime/saveRoundTrip.test.ts': 60,
  'apps/web/src/runtime/fixtureHelpers.integration.test.ts': 201,
  'packages/engine/src/calendar.test.ts': 197,
  'apps/web/src/runtime/host.archive.test.ts': 193,
  'packages/engine/src/season.test.ts': 149,
  'packages/engine/src/calendar.fast-path.test.ts': 148,
  'packages/engine/src/world.test.ts': 144,
  'packages/engine/src/manager-history-capture.test.ts': 139,
  'packages/engine/src/detail.test.ts': 137,
  'apps/web/src/runtime/client.test.ts': 133,
  'packages/engine/src/takeover.season.test.ts': 122,
  'packages/engine/src/match-model.test.ts': 115,
  'packages/engine/src/news.test.ts': 113,
  'packages/engine/src/material.test.ts': 97,
  'packages/engine/src/build.tradeoffs.test.ts': 96,
  'packages/engine/src/build.test.ts': 93,
  'packages/engine/src/feature-replay.test.ts': 82,
  'packages/engine/src/calibration.test.ts': 78,
  'packages/engine/src/stages.test.ts': 77,
  'packages/engine/src/transfers.stance.test.ts': 77,
  'packages/engine/src/build.pressing.test.ts': 69,
  'packages/engine/src/staff.test.ts': 68,
  'tests/fixtures/identity-workload.test.ts': 68,
  'packages/engine/src/transfers.test.ts': 67,
  'packages/engine/src/contracts.test.ts': 64,
  'packages/engine/src/scoring.test.ts': 64,
  'packages/engine/src/season.brackets.test.ts': 64,
  'packages/engine/src/strategy.test.ts': 63,
  'packages/engine/src/finance.operating.test.ts': 62,
  'packages/engine/src/managers.test.ts': 55,
  'apps/web/src/adapters/persistence.history.test.ts': 54,
  'packages/engine/src/history.test.ts': 54,
  'packages/engine/src/academy.test.ts': 49,
  'apps/web/src/entities/league/lib/scouting.test.ts': 48,
  'packages/engine/src/projection.test.ts': 46,
  'packages/engine/src/transfers.delegated.test.ts': 46,
  'packages/engine/src/projection.plain.test.ts': 44,
  'packages/engine/src/season.contracts.test.ts': 44,
  'packages/engine/src/staff.hiring.test.ts': 44,
  'packages/engine/src/goals.season.test.ts': 43,
  'apps/web/src/adapters/newsJournal.test.ts': 42,
  'packages/engine/src/next-event.test.ts': 42,
  'packages/engine/src/identity-operations.test.ts': 40,
  'packages/engine/src/managerMarket.test.ts': 39,
  'packages/engine/src/academy.season-close.test.ts': 38,
  'packages/engine/src/business.reminder.test.ts': 37,
  'packages/engine/src/europe.test.ts': 37,
  'packages/engine/src/sponsors.migration.test.ts': 37,
  'packages/engine/src/staff.retirement.test.ts': 37,
  'packages/engine/src/staff.seasons.test.ts': 37,
  'apps/web/src/entities/league/lib/seasonArchive.test.ts': 36,
  'packages/engine/src/finance.parachute.test.ts': 35,
  'packages/engine/src/signings.test.ts': 33,
  'packages/engine/src/finance.test.ts': 32,
  'packages/engine/src/aggregate/engine.test.ts': 31,
  'packages/engine/src/build-cards.test.ts': 31,
  'packages/engine/src/operations.test.ts': 31,
  'packages/engine/src/sponsors.ending.test.ts': 30,
};
