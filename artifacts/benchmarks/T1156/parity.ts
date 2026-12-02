import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonical, type MatchRecord } from '../../../packages/contracts/src/index';
import { matchdayRosters, playAggregate } from '../../../packages/engine/src/aggregate/engine';
import { attributePlayerFacts } from '../../../packages/engine/src/aggregate/players';
import { aggregateStreams } from '../../../packages/engine/src/aggregate/team';
import { preparePlaceFit } from '../../../packages/engine/src/aggregate/place-fit';
import type {
  AggregateAttributionTrace,
  AggregateStreams,
} from '../../../packages/engine/src/aggregate/types';
import { careerWorld } from '../../../packages/engine/src/career.testkit';
import { prepareMatch, simulateMatch } from '../../../packages/engine/src/match';
import { validateFullMatchRecord } from '../../../packages/engine/src/match-model';
import { eraRules } from '../../../packages/engine/src/match/rules';
import { advanceDays } from '../../../packages/engine/src/season';

const coverage = {
  certified: 0,
  certifiedUnequalSpells: 0,
  winsConditionalDraws: 0,
  recoveriesConditionalDraws: 0,
  matches: 0,
  substitutes: 0,
  yellows: 0,
  dismissals: 0,
  extraTime: 0,
  shootouts: 0,
  scripts: 0,
  scriptsWithDismissals: 0,
  scriptsWithExtraTime: 0,
  recordOnly: 0,
  ownRoundDays: 0,
};
Object.assign(globalThis, { t1156Coverage: coverage });
assert.ok(preparePlaceFit(2, 8, [[1, 1]], [0], 1), 'SIMD fit is available');
const hashes = Object.fromEntries(
  ['records', 'watched', 'streams', 'worlds'].map((key) => [key, createHash('sha256')]),
);
const append = (key: string, value: unknown) => hashes[key]!.update(canonical(value)).update('\n');
const recordFacts = ({ material: _material, ...facts }: MatchRecord) => facts;
const seeds = ['perf-261027', 'T1156-independent'];
const eras = [1950, 1996, 2024];

function attribute(match: ReturnType<typeof playAggregate>, observed: boolean) {
  const base = aggregateStreams(
    match.input.seed,
    match.retry ? `${match.input.fixture}:retry${match.retry}` : match.input.fixture,
  );
  const streamsUsed: { draws: number[]; next: () => number }[] = [];
  const streams: AggregateStreams = {
    names: base.names,
    draw(...args) {
      const next = base.draw(...args);
      const draws: number[] = [];
      streamsUsed.push({ draws, next });
      return () => {
        const value = next();
        draws.push(value);
        return value;
      };
    },
  };
  const trace: AggregateAttributionTrace | undefined = observed
    ? { moves: [[], []], fouls: [[], []] }
    : undefined;
  const facts = structuredClone(match.facts);
  const players = attributePlayerFacts(
    match.input,
    match.plan,
    match.participation,
    facts,
    streams,
    trace,
  );
  assert.deepEqual(players, match.players);
  assert.deepEqual(facts, match.facts);
  return streamsUsed.map(({ draws, next }) => ({ draws, next: next() }));
}

for (const year of eras) {
  for (const seed of seeds) {
    const world = careerWorld({
      year,
      seed,
      country: 'ENG',
      club: 'ENG:0:0:0',
      cash: '99999999999',
    });
    const own = world.fixtures.find(
      (f) => f.home === world.playerClub || f.away === world.playerClub,
    )!;
    const npc = world.fixtures.filter(
      (f) => f.home !== world.playerClub && f.away !== world.playerClub,
    );
    for (let i = 0; i < 50; i++) {
      const observed = i < 18;
      const source = observed ? own : npc[(i * 47) % npc.length]!;
      const fixture = { ...source, id: `pairing-${source.id}-${i}` };
      const decide = i % 2 === 0 ? { awayGoals: false } : undefined;
      const rates = simulateMatch(world, fixture, false, decide);
      assert.deepEqual(validateFullMatchRecord(rates.record), [], fixture.id);
      assert.equal(rates.script, undefined);
      assert.equal(rates.record.material, undefined);
      coverage.matches++;
      const incidents = rates.record.incidents ?? [];
      coverage.substitutes += incidents.filter((x) => x.kind === 'sub').length;
      coverage.yellows += incidents.filter((x) => x.kind === 'yellow').length;
      coverage.dismissals += incidents.filter((x) => x.kind === 'red').length;
      coverage.extraTime += rates.record.regulation ? 1 : 0;
      coverage.shootouts += rates.record.shootout ? 1 : 0;
      append('records', rates.record);
      if (observed) {
        const watched = simulateMatch(world, fixture, true, decide);
        assert.deepEqual(recordFacts(watched.record), rates.record, fixture.id);
        if (watched.script) {
          assert.ok(watched.record.material);
          coverage.scripts++;
          coverage.scriptsWithDismissals += incidents.some((x) => x.kind === 'red') ? 1 : 0;
          coverage.scriptsWithExtraTime += rates.record.regulation ? 1 : 0;
        } else {
          assert.ok(watched.problems?.length, fixture.id);
          coverage.recordOnly++;
        }
        append('watched', watched);
      }
      const prepared = prepareMatch(world, fixture);
      const rosters = matchdayRosters(world, fixture, prepared, eraRules(fixture.year));
      const match = playAggregate(world, fixture, prepared, rosters, decide);
      const rng = attribute(match, false);
      assert.deepEqual(attribute(match, true), rng, fixture.id);
      append('streams', rng);
    }

    const watchedWorld = structuredClone(world);
    let settled = false;
    for (let day = 0; day < 14; day++) {
      const fast = advanceDays(world, 1, undefined, false);
      const watched = advanceDays(watchedWorld, 1, undefined, true);
      if (!fast) {
        assert.equal(watched, undefined);
        continue;
      }
      assert.ok(watched);
      assert.deepEqual(recordFacts(watched.record), fast.record);
      const stripObservation = (matches: MatchRecord[]) => matches.map(recordFacts);
      const ordinary = { ...world, ownMatches: stripObservation(world.ownMatches) };
      const observed = { ...watchedWorld, ownMatches: stripObservation(watchedWorld.ownMatches) };
      assert.deepEqual(observed, ordinary);
      append('worlds', [world, watchedWorld]);
      coverage.ownRoundDays++;
      settled = true;
      break;
    }
    assert.ok(settled, `no settled own fixture in ${year} ${seed}`);
  }
}
assert.ok(
  coverage.substitutes &&
    coverage.yellows &&
    coverage.dismissals &&
    coverage.extraTime &&
    coverage.shootouts &&
    coverage.scriptsWithDismissals &&
    coverage.scriptsWithExtraTime &&
    coverage.winsConditionalDraws &&
    coverage.recoveriesConditionalDraws,
  'required cases were sampled',
);
console.log(
  JSON.stringify({
    eras,
    seeds,
    coverage,
    hashes: Object.fromEntries(
      Object.entries(hashes).map(([key, hash]) => [key, hash.digest('hex')]),
    ),
  }),
);
