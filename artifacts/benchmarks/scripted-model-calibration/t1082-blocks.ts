/**
 * T1082 (measurement only): stages the 40 own matches `scripts/model-verdict.ts stage` reads (the
 * same worlds, plans and fixtures) and reads every blocked shot: the scripted blocker's distance
 * from the block point in the block's frame (`limits.contest` 1.6 m), whether he needed the
 * lunge, and his estimated place's distance from the shooter; beside it the clock rate of the
 * fixed-moment stretches holding a shot (`limits.clockRate` 0.8–1.25) and the script's invention.
 *
 *   pnpm exec tsx artifacts/benchmarks/scripted-model-calibration/t1082-blocks.ts --only 0,10,20,30 --out F
 *   pnpm exec tsx artifacts/benchmarks/scripted-model-calibration/t1082-blocks.ts sum DIR
 *
 * `T1082_BLOCK=near,far,tie` overrides the writer's `NATURAL.block` for this process (screening).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { activeMatchModel } from '../../../packages/contracts/src/match-model';
import type { Fixture, Tactic, World } from '../../../packages/contracts/src/types';
import type { AggregateAttributionTrace } from '../../../packages/engine/src/aggregate/types';
import {
  aggregateRecord,
  matchdayRosters,
  playAggregate,
} from '../../../packages/engine/src/aggregate/engine';
import { careerFunds } from '../../../packages/engine/src/career.testkit';
import { historyWorld } from '../../../packages/engine/src/history';
import { clubManager } from '../../../packages/engine/src/managerMarket';
import { prepareMatch } from '../../../packages/engine/src/match';
import { MATCH_MODEL_RELEASE } from '../../../packages/engine/src/match-model-release';
import { eraRules } from '../../../packages/engine/src/match/rules';
import { matchDetail } from '../../../packages/engine/src/script/build';
import { scriptCost } from '../../../packages/engine/src/script/count';
import { stagingSides } from '../../../packages/engine/src/script/playback';
import { NATURAL, writeCounted } from '../../../packages/engine/src/script/write';
import { STAGING_CONFIG } from '../../../packages/engine/src/staging/config';
import { clockRates } from '../../../packages/engine/src/staging/frames';
import { advance, createStaging } from '../../../packages/engine/src/staging/staging';
import { takeOver } from '../../../packages/engine/src/takeover';
import { npcTactic } from '../../../packages/engine/src/tactics';
import { findClub, rating } from '../../../packages/engine/src/world';

const argv = process.argv.slice(2);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? undefined : argv[i + 1];
};
if (process.env.T1082_BLOCK) {
  const [near, far, tie] = process.env.T1082_BLOCK.split(',').map(Number);
  NATURAL.block = { near: near!, far: far!, tie: tie! };
}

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
    })),
  ),
);
type Vec = readonly [number, number];
const d2 = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r2 = (x: number) => Math.round(100 * x) / 100;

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

function stage(only: Set<number>, out: string) {
  const matches: unknown[] = [];
  for (const year of YEARS) {
    const plans = PLANS.filter((p) => p.year === year);
    if (!plans.some((p) => only.has(p.index))) continue;
    const w = verdictWorld(`t840-stage-${year}`, year);
    const pick = pickFixtures(w);
    const fixtures = new Map(plans.map((p) => [p.index, pick(p)]));
    for (const plan of plans) {
      if (!only.has(plan.index)) continue;
      const f = fixtures.get(plan.index)!;
      w.tactic = plan.ownTactic;
      const prepared = prepareMatch(w, f);
      const rosters = matchdayRosters(w, f, prepared, eraRules(f.year));
      const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
      const match = playAggregate(w, f, prepared, rosters, undefined, undefined, trace);
      const record = aggregateRecord(f, rosters, match, activeMatchModel(w)!);
      const managers = prepared.teams.map((club) =>
        club.id === w.playerClub ? w.manager : clubManager(w, club),
      );
      const detail = matchDetail(match, rosters, trace);
      const written = writeCounted(detail, `${w.seed}:${f.id}`);
      if ('problems' in written) {
        matches.push({ index: plan.index, problems: written.problems.slice(0, 5) });
        continue;
      }
      const { script } = written;
      const sides = stagingSides(detail, rosters, managers);
      const staged = advance(createStaging(script, sides), Infinity);
      const frameAt = (t: number) => {
        let lo = 0;
        let hi = staged.frames.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (staged.frames[mid]!.t <= t + 1e-9) lo = mid;
          else hi = mid - 1;
        }
        return staged.frames[lo]!;
      };
      const blocks = staged.events
        .filter((e) => e.kind === 'block' && e.other && e.at)
        .map((e) => {
          const q = frameAt(e.t).p.find(
            (x) => x.player.side === e.other!.side && x.player.line === e.other!.line,
          );
          return [q ? r2(d2(q.at, e.at!)) : -1, e.stretch ? 1 : 0];
        });
      // Where every defender stood when the shot's beat began: the scripted blocker's distance
      // from the shooter, the nearest outfield defender's, and the blocker's rank among them.
      const starts = staged.events
        .filter((e) => e.kind === 'block' && e.other && e.actor)
        .map((e) => {
          const f0 = staged.frames.find((f) => f.beat === e.beat);
          const beat = script.beats.find((b) => b.index === e.beat);
          if (!f0 || !beat) return null;
          const shooter = f0.p.find(
            (x) => x.player.side === e.actor!.side && x.player.line === e.actor!.line,
          )!.at;
          const defenders = f0.p
            .filter((x) => x.player.side === e.other!.side && x.slot !== 0)
            .map((x) => ({ line: x.player.line, d: d2(x.at, shooter) }))
            .sort((a, b) => a.d - b.d);
          const rank = defenders.findIndex((x) => x.line === e.other!.line);
          return [
            r2(defenders[rank]?.d ?? -1),
            r2(defenders[0]!.d),
            rank,
            beat.kind,
            beat.shotKind ?? '',
            r2(d2(beat.from, shooter)),
          ];
        });
      const shots = staged.events.filter((e) => e.kind === 'shot').map((e) => e.t);
      const rates = clockRates(script, { ...staged, added: record.added });
      const shotStretches = rates
        .filter((r) => shots.some((t) => t >= r.from && t <= r.to))
        .map((r) => [r2(r.to - r.from), Math.round(1000 * r.rate) / 1000]);
      matches.push({
        index: plan.index,
        fixture: f.id,
        blocks,
        starts,
        shotStretches,
        invention: scriptCost(script, detail),
      });
      console.log(plan.index, f.id, blocks.length);
    }
  }
  writeFileSync(out, JSON.stringify({ block: NATURAL.block, matches }));
}

function sum(dir: string) {
  type Row = {
    problems?: string[];
    blocks: [number, number][];
    shotStretches: [number, number][];
    invention: Record<string, number>;
  };
  const rows: Row[] = readdirSync(dir)
    .filter((f) => /^part-\d+\.json$/.test(f))
    .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).matches);
  const ok = rows.filter((r) => !r.problems);
  const blocks = ok.flatMap((r) => r.blocks);
  const metres = blocks.map((b) => b[0]).sort((a, b) => a - b);
  const q = (p: number) => metres[Math.min(metres.length - 1, Math.floor(p * metres.length))]!;
  const bins = [0.5, 1.6, 3, 5, 8, 12, 20, Infinity];
  const hist = bins.map((hi, i) => ({
    upTo: hi === Infinity ? 'more' : hi,
    n: metres.filter((m) => m > (bins[i - 1] ?? -Infinity) && m <= hi).length,
  }));
  const shot = ok.flatMap((r) => r.shotStretches);
  const [lo, hi] = STAGING_CONFIG.limits.clockRate;
  const long = shot.filter(([s]) => s >= 10);
  const rateSorted = shot.map((s) => s[1]).sort((a, b) => a - b);
  const inv = (k: string) => r2(ok.reduce((s, r) => s + r.invention[k]!, 0) / ok.length);
  const summary = {
    matches: rows.length,
    failed: rows.length - ok.length,
    blocks: blocks.length,
    beyond: metres.filter((m) => m > STAGING_CONFIG.limits.contest).length,
    lunge: blocks.filter((b) => b[1]).length,
    p50: q(0.5),
    p90: q(0.9),
    max: metres.at(-1),
    hist,
    shotStretches: {
      n: shot.length,
      outside: shot.filter(([, r]) => r < lo || r > hi).length,
      long: long.length,
      longOutside: long.filter(([, r]) => r < lo || r > hi).length,
      median: rateSorted[Math.floor(rateSorted.length / 2)],
      // Staged time outside the band, and the mean |ln rate| weighted by staged time.
      outsideTime: r2(
        shot.filter(([, r]) => r < lo || r > hi).reduce((a, [t]) => a + t, 0) /
          shot.reduce((a, [t]) => a + t, 0),
      ),
      logError: Math.round(
        (1000 * shot.reduce((a, [t, r]) => a + t * Math.abs(Math.log(Math.max(r, 1e-3))), 0)) /
          shot.reduce((a, [t]) => a + t, 0),
      ) / 1000,
    },
    invention: {
      links: inv('links'),
      linkMetres: inv('linkMetres'),
      miscontrols: inv('miscontrols'),
      connectiveRestarts: inv('connectiveRestarts'),
    },
  };
  writeFileSync(`${dir}/summary.json`, JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary));
}

if (argv[0] === 'sum') sum(argv[1]!);
else stage(new Set(opt('only')!.split(',').map(Number)), opt('out')!);
