/**
 * T1081 (measurement only): dumps the settled details and script seeds of the 40 own matches
 * `scripts/model-verdict.ts stage` reads (the same worlds, plans and fixtures), so the writer can
 * be screened on them in seconds without staging (`t1081-probe.ts`).
 *
 *   pnpm exec tsx artifacts/benchmarks/scripted-model-calibration/t1081-details.ts OUT.json [--wide]
 *
 * `--wide` dumps every own league fixture of both worlds under each of the four own tactics
 * instead (304 details), a wider sample for the writer's robustness (no failed script).
 */
import { writeFileSync } from 'node:fs';
import type { Fixture, Tactic, World } from '../../../packages/contracts/src/types';
import type { AggregateAttributionTrace } from '../../../packages/engine/src/aggregate/types';
import { matchdayRosters, playAggregate } from '../../../packages/engine/src/aggregate/engine';
import { careerFunds } from '../../../packages/engine/src/career.testkit';
import { historyWorld } from '../../../packages/engine/src/history';
import { prepareMatch } from '../../../packages/engine/src/match';
import { MATCH_MODEL_RELEASE } from '../../../packages/engine/src/match-model-release';
import { eraRules } from '../../../packages/engine/src/match/rules';
import { matchDetail } from '../../../packages/engine/src/script/build';
import { takeOver } from '../../../packages/engine/src/takeover';
import { npcTactic } from '../../../packages/engine/src/tactics';
import { findClub, rating } from '../../../packages/engine/src/world';

const TACTICS: readonly Tactic[] = ['possession', 'press', 'counter', 'balanced'];
const PAIRINGS = TACTICS.flatMap((a, i) => TACTICS.slice(i).map((b) => [a, b] as const));
const YEARS = [1975, 2024] as const;
const PLANS = YEARS.flatMap((year, y) =>
  PAIRINGS.flatMap(([a, b], p) =>
    [0, 1].map((k) => ({
      index: y * 20 + p * 2 + k,
      year,
      ownTactic: k === 0 ? a : b,
      oppTactic: k === 0 ? b : a,
      tune: k === 0,
    })),
  ),
);

// As model-verdict.ts's verdictWorld and pickFixtures.
function verdictWorld(seed: string, year: number): World {
  const w = historyWorld(seed, MATCH_MODEL_RELEASE, year);
  const top = w.clubs
    .filter((c) => c.country === 'ENG' && c.tier === 0)
    .map((c) => ({ c, r: rating(w, c) }))
    .sort((a, b) => a.r - b.r || a.c.id.localeCompare(b.c.id));
  takeOver(w, top[Math.floor(top.length / 2)]!.c.id, { tier: 'oil', traits: [] }, undefined);
  w.cash = careerFunds(w).toString();
  return w;
}
function pickFixtures(w: World) {
  const own = w.playerClub;
  const fixtures = w.fixtures.filter(
    (f) => f.kind === 'league' && !f.score && (f.home === own || f.away === own),
  );
  const used = new Set<string>();
  return (plan: (typeof PLANS)[number]): Fixture => {
    const want = (home: boolean) =>
      fixtures.find((f) => {
        const opp = findClub(w, f.home === own ? f.away : f.home);
        return !used.has(f.id) && npcTactic(opp) === plan.oppTactic && (f.home === own) === home;
      });
    const home = plan.index % 2 === 0;
    const f = want(home) ?? want(!home);
    if (!f) throw new Error(`no ${plan.oppTactic} opponent for ${plan.index}`);
    used.add(f.id);
    return f;
  };
}

const out: unknown[] = [];
const wide = process.argv.includes('--wide');
for (const year of YEARS) {
  if (wide) {
    const w = verdictWorld(`t840-stage-${year}`, year);
    const own = w.playerClub;
    const fixtures = w.fixtures.filter(
      (f) => f.kind === 'league' && !f.score && (f.home === own || f.away === own),
    );
    for (const [t, tactic] of TACTICS.entries())
      for (const [k, f] of fixtures.entries()) {
        w.tactic = tactic;
        const prepared = prepareMatch(w, f);
        const rosters = matchdayRosters(w, f, prepared, eraRules(f.year));
        const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
        const match = playAggregate(w, f, prepared, rosters, undefined, undefined, trace);
        const detail = matchDetail(match, rosters, trace);
        const index = (year === 1975 ? 0 : 1000) + t * 100 + k;
        out.push({ index, tune: false, seed: `${w.seed}:${f.id}`, detail });
      }
    console.log(year, out.length);
    continue;
  }
  const w = verdictWorld(`t840-stage-${year}`, year);
  const pick = pickFixtures(w);
  const plans = PLANS.filter((p) => p.year === year);
  const fixtures = new Map(plans.map((p) => [p.index, pick(p)]));
  for (const plan of plans) {
    const f = fixtures.get(plan.index)!;
    w.tactic = plan.ownTactic;
    const prepared = prepareMatch(w, f);
    const rosters = matchdayRosters(w, f, prepared, eraRules(f.year));
    const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
    const match = playAggregate(w, f, prepared, rosters, undefined, undefined, trace);
    const detail = matchDetail(match, rosters, trace);
    out.push({ index: plan.index, tune: plan.tune, seed: `${w.seed}:${f.id}`, detail });
    console.log(plan.index, f.id);
  }
}
writeFileSync(process.argv[2]!, JSON.stringify(out));
