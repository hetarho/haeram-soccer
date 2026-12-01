/**
 * T285's throughput work keeps every football fact (→ARCH-5, ARCH-31, MATCH-27): the optimised
 * aggregate path settles exactly the records and ledgers the source before it settled, a fixture's
 * facts never depend on which fixtures were played before it, and per-match caches follow the
 * lineup, availability and tactic of the fixture being played. No wall-clock assertion here; the
 * timings live in scripts/match-model-baseline.ts and artifacts/benchmarks/full-model-throughput.json.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Fixture, MatchRecord, Tactic, World } from '../../contracts/src/types';
import { simulateAggregate } from './aggregate/engine';
import { currentDay } from './calendar';
import { activePlayers, ownStarters } from './index';
import { advanceRound } from './season';
import { founded } from './season.testkit';
import { ATTRIBUTES } from '../../contracts/src/player';
import { withCandidateModel } from '../../../tests/fixtures/worlds';

const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const own = (w: World, f: Fixture) => f.home === w.playerClub || f.away === w.playerClub;
/** The first fixtures without the own club, in round and ID order. */
const npcFixtures = (w: World, n: number) =>
  w.fixtures
    .filter((f) => !own(w, f))
    .sort((a, b) => a.round - b.round || (a.id < b.id ? -1 : 1))
    .slice(0, n);
/**
 * The settled football facts of a candidate world: scores, own records, ledger and discipline. A
 * record's manager-tenure link (→HIST-18) is attribution, not football, so it is left out.
 */
const facts = (w: World) => ({
  scores: w.fixtures.filter((f) => f.score).map((f) => [f.id, f.score]),
  ownMatches: w.ownMatches.map((m) => {
    const { managerTenure: _tenure, ...football } = m;
    void _tenure;
    return football;
  }),
  npcSeason: w.npcSeason,
  discipline: w.discipline,
});

/**
 * Digests of the current football, so later semantics-preserving work can prove it unchanged: the
 * aggregate records recorded on 3679af8 before T285's changes and the candidate rounds on d5d6a87
 * after T321 (T285's optimisations gave the same digests on top of them), both re-recorded by T322,
 * whose MATCH-13 counting rules (cut-backs from MATCH-14's zone, through balls and line-breaking
 * passes where the players stand, restarts read in the pass zones) change recorded counters but no
 * outcome. A change that alters football outcomes refreshes them together with the calibration
 * evidence (T284's report), never alone; T324's candidate behaviour and recalibration changed the
 * candidate rounds again (aggregate records unchanged), re-recorded at its integration. T327's
 * counting rules (MATCH-3 r19 possession as the share of attempted passes; MATCH-13 r18 high
 * turnovers from every open-play ball won and PPDA over tackles, interceptions, challenges and
 * fouls) changed both digests' counters, not their outcomes: scores, xG, incidents, passes, shots
 * and discipline gave the same digests before and after it. T334's candidate counter behaviour
 * (settled directness, a higher back-line floor) changed the candidate rounds (aggregate records
 * unchanged), re-recorded with its calibration artifact; so did T336's (counter's settled pass
 * weights only up to 70 m, its block not following a ball upfield; fed163154634471c before),
 * T345's (the candidate's score state: a lead protected at 0.5 and a deficit chased at 1.6 a goal;
 * 554eb98852d175c8 before) and T348's (the defending scene keeps its marks, zones and goal after a
 * delivery's kick; 41061a91531de1d7 before). T358's portable grid math (the candidate's `exp`,
 * `sin`, `cos`, `atan2`, `hypot` and integer powers built from IEEE basic operations) left both
 * digests unchanged on darwin-arm64. T365's side share (a side's skills keep 0.8 of its distance
 * from the match's level) and possession's runs ×2.5 past halfway changed the candidate rounds
 * (aggregate records unchanged), re-recorded with its calibration artifact; c1b53321ff63cd81
 * before. T323's aggregate changes (who won each failed pass's loose ball, on a stream of its own;
 * passes, completion, through balls, progressive carries, shot scale and place, xG kind and
 * spread recalibrated toward MATCH-30) changed both, re-recorded with both calibration artifacts
 * (the grid untouched, so the candidate rounds moved through their aggregate fixtures);
 * a3c1c7230ca5bc28 and 3be456505f08231a before. T367's urgent pairing (a set-piece marker is taken,
 * never moved to another runner) left both digests unchanged: the two rounds' own grid matches
 * settled the same facts. So did T373's (a delivered taker is no carrier for the kick's update
 * while the ball is in the air). T369's aggregate box flows (passes aimed into the box from wide played
 * wide of it, lateral passes beside the box kept on the flank, the cut-back zones played inward
 * less, the box shot rate, territory and touchline outs recalibrated, forwards' shot share 2.2 →
 * 2.0) changed both again, re-recorded on T367's merged tree with the aggregate calibration
 * artifact (the grid untouched by T369); 4f190f1b1d803d86 and 53d5f04e2624eb4e before. T326's
 * speed-ups (attribution splits into reused buffers, cached move traits, action weights and
 * presence, the skill access indexed by line, a substitute's slot levels read on demand) left
 * both digests unchanged. T370's grid shot selection in the box and the tactics' build-up
 * interceptions changed the candidate rounds (aggregate records unchanged), re-recorded with its
 * calibration artifact; 0e9f347a953ed3e1 before. T371's grid restarts, finishers and balanced
 * block changed the candidate rounds again (aggregate records unchanged); c1e07cfffabede5d before.
 * T384's offside calls by the receiver's own 판단력 changed both: on the grid the call, on the
 * aggregate path the share of failed passes ending offside (0.064 / 0.32) and the receivers they
 * are credited to; d6a5c7feb76176f3 and 29d9bb53ba9487ea before. T397's through-ball count (a
 * receiver not yet past the line) and its balls in behind, first touches and cut-backs changed the
 * candidate rounds only (the aggregate path untouched); 294f1d9b278a1461 before. T398's late box
 * runs and shot scale changed them again; 8fd84923e38c3aa5 before. T399's flank beside a back three
 * and pressed crosses left both unchanged: the two rounds' own grid matches settled the same facts.
 * T400's score-state segments and level, cross and tactic-guard recalibration changed both (the
 * candidate rounds through their aggregate fixtures); a8d299718d0919a0 and 93e1b3f124830eb1
 * before. T409's added seconds a half (the aggregate's stoppages left uncredited) changed the
 * aggregate records only; e1a19359f49581e0 before. T426's in-stride carry on the grid changed the
 * candidate rounds only (the aggregate path untouched); e307acad9c517fe3 before. T441's passes
 * cut out only where they are reached (calibration round 69: completion 77.32 → 77.43%,
 * interceptions 13.6 → 7.5 a team) changed the candidate rounds only; 525b895cc4a040c2 before.
 * T442's shut lanes (cover shadow and screen; calibration round 70: completion 77.50 → 77.74%,
 * interceptions 7.75 → 7.68 a team) changed the candidate rounds only; 5c21d584c8efd809 before.
 * T443's box scene (the attack's runs to the near post, far post, spot and edge, the defence's
 * line drop and zone guards; calibration round 71, core, 600 observed matches: crosses with an
 * attacker at the near post as the ball arrives 7.2 → 31.4%, goals 3.52 → 3.72 a match) changed
 * the candidate rounds only; d1930531c407a468 before. T444's deliveries into the zones the runners
 * attack (calibration round 72, core, 600 matches: crosses 22.6 → 14.2 a team with completion
 * 23.4 → 14.5%, goals 3.73 → 4.18 a match) changed the candidate rounds only; 71af67206af43161
 * before. T445's shots through the bodies in front of goal and their contested second balls
 * (calibration round 73, core, 600 observed matches: blocked share of shots 27.5 → 36.3%, xG per
 * shot 0.140 → 0.098, goals 4.09 → 2.96 a match) changed the candidate rounds only;
 * b6a3fb4600202334 before. T437's recalibration of the candidate's scoring and lanes (calibration
 * round 74, core, 600 matches: shots 15.2 → 13.6 a team, interceptions 7.7 → 11.4, goals 3.09 →
 * 2.75 a match) changed the candidate rounds only; c44be6ea04964a0b before. T446's lofted
 * deliveries over the crowd and the delivery choice reading its path's reach (calibration round
 * 75, core, 600 matches: far-post deliveries reaching their runner 0.2 → 22.9%, cross completion
 * 13.8 → 21.8%, goals 2.63 → 2.93 a match) changed the candidate rounds only; 9418c4eb633877dd
 * before. T447's box zone depths (the far-post zone 3 → 8 m out, the keeper's claim on a lofted
 * delivery +0.15; calibration round 76, core, 600 matches: goal-area shots 9.6 → 6.7%, goals 3.00
 * → 2.73 a match) changed the candidate rounds only; 613d48d6033512fa before. T435's match-model
 * revision 2 names every record's model continuous-aggregate-2 and plays the same football
 * (match-model.test.ts "revision 2 plays exactly as revision 1"): both digests moved by that label
 * only; 940dadab556327b9 and 2eef0890977e3b38 before. T432's freedom, disorder and swaps on
 * revision 2 (160 observed fixtures against revision 1: goals 2.46 → 2.72, xG 2.48 → 2.66 a match)
 * changed the candidate rounds only; c0af3afdd552ff60 before. T433's 규율, 압박 성향 and 예측력
 * in revision 2's movement (20 observed fixtures, indicative: goals 2.95 → 2.70, xG 2.74 → 2.50 a
 * match) changed the candidate rounds only; ea80c6051b01dc56 before. T466's match-model revision 3
 * (a club nobody owns adds its named manager's context, (ability − 50)/4 with morale at the neutral
 * 60, in place of a flat 4) changed both, label and football; 35f59be3046fd689 and
 * 165c65e37c8f073c before. T479's match-model revision 4 (a free kick played as a pass goes to
 * the nearest suitable player) changed both, label and football; 3e9e6c0090653c92 and
 * ee38cbfee07ad841 before. T480's corner numbers on revision 4 (drawn per corner, set by the late
 * score) changed the candidate rounds only; 5a538fb4c95a42f1 before. T481's shot choice on
 * revision 4 (lines FW 1, MF 0.8, DF 0.5 at scale 0.25) changed the candidate rounds only;
 * f63576f95ac36c4c before. T482's recalibration of revision 4 (shot quality, pass gain 0.3, shot
 * scale 0.28, crossed deliveries 0.7, fouls ×1.5) changed the candidate rounds only;
 * 2837deaef4826be0 before. T538's match-model revision 5 (the carrier takes open ground, recycles
 * only safely, never far back with room near the box, plays down the wing) changed both, label and
 * football; aa876ab8eda9f1c2 and 8ea7fa36b38d041f before. T542's match-model revision 6 changed
 * both, label and football; cfafcd75d6be2337 and c85a6bd47699f2f2 before. T547's worn kits (an
 * own record's appearance version 2 keeps shorts, socks and the goalkeeper kit) changed the
 * candidate rounds' appearances only: the same facts without them digest 7184bc5e87bf3202 before
 * and after; 899ddefb86dc54e6 before. T548's match-model revision 7 changed both, label and
 * football; 8e5fd3764d2248b6 and 10765282591340cc before. T561's match-model revision 8 changed
 * both, label and football; d1399a4a21838e96 and 467422b4a9e71b20 before. T579's match-model
 * revision 9 changed both, label and football; 6e84c90f4999c036 and 4413c78f084792fc before.
 * T580's pass side of revision 9 changed the candidate rounds' football only (the aggregate path
 * plays no grid pass); 7e65349668e35e13 before. T596's match-model revision 10, with T599's
 * goal-side marks and T600's pass read again at the kick, changed the aggregate records' label and
 * the candidate rounds' label and football; 593d6d509d01b4b2 and 5f44410b73d9e99e before.
 * T645's person-name pools changed both by their names only: with every name removed they digest
 * e2a038cc28b4e66d and 0cb5b46b9f17cb32 before and after; 2c29fb75f9446f68 and b9827562f0e62916
 * before. T670's start (`founded` takes the fourth tier's first club over in a world made fresh in
 * 2024, where it founded an amateur club and moved it to 2024) changed the candidate rounds only:
 * another own club, squad and league play them; the aggregate records, of fixtures without the own
 * club, did not move; 09f27c83b64a3831 before. T701's free agents (every club nobody owns lets
 * go of its two least able aged 21 or older from the world's first day, someone else filling the
 * generated place while he is free) changed both through the squads that play them;
 * 4eb52d8d3132ffc5 and 725b7e23284728b6 before. The one filling a free agent's place drawn in its
 * formation role and with its club's press load, as the generated place is, changed both again;
 * c08fdd8bfa8a7687 and e4d4268c6d018c7b before. T805's age ladder per club (each club's places at
 * its own start and order, →WORLD-6) changed both through the generated people who play them:
 * their IDs (the cohort), names and ages, and with the ages the 판단력 and 침착성 of those aged 21
 * or younger (→PLAYER-2) and the draws keyed on their identities; no club's strength moved. Their
 * scores alone digest fd7a7c95790e2172 and 123071ef16e58636 before, c8e059d9e75fa136 and
 * 999bd4de4b51e06a after; 424bee91d603d000 and 7bbd43c2f81636e6 before. T807's refill (→WORLD-6)
 * changed both through the ones filling free agents' places: keyed on the place's cohort, not the
 * year, the cohort's ID moved them alone (e08d9a6ea742c715 and 4cec18b14c80eb68), and each at an
 * age up to 4 from the place's gave these digests; the level below strength, only for a place a
 * sale emptied this season, changes neither, and with the released refill restored both read as
 * before. Their scores alone digest 5a3cce9f595e74bc and 7edad9a4bcf5e622 after; the own club's
 * scores and squad did not move. e192354fec4079d4 and 1b00aca71876ec62 before.
 */
// T838 releases revision 11: aggregate records gain its label/place attribution, and own rounds
// now settle on that same result path with retained script material instead of the grid. Recorded
// on the activation candidate; revision-10 digests were 1777e46a55e11535 / c1dae39d1b1fc9a9.
// The grid and its digests were removed in T845; the portable golden plays revision 11 since
// T843.
// T908 retains the complete proof in ../../../artifacts/verification/nf14-throughput-provenance.json:
// T861 persisted founding squads and T863 selected-XI context changed inputs; HIST-23 added keeper
// clean sheets and reviewed football staging changed retained material. The final scoped capture
// confirms these full-field signatures. Neither material nor cleanSheets is excluded here, and
// changed results establish no throughput speed claim.
// The evidence audit expands every missing array tail; scalar leaves and array lengths are separate.
// T946's division-anchored talent (founding at 80/70/60/50 by division, →WORLD-15) changed both
// through every founding squad's strength; d01e8b16487872a4 and aef5e3c0618eb5f2 before.
// T951's market (value-ranked targets, wage-budget means, paid moves down, refusal skip) changes
// which players clubs nobody owns hold, so the candidate rounds' signature moves (3025a6623928c81f
// before it); the aggregate records keep theirs.
// mr18's world (0.8.13: spread founding squads in force, individual ageing curves, the loyalty
// trait's draw, ability-fit wages, the distress ladder) changes every founding squad and so both;
// efb1b0e2dc8517ba and e04477da1bf7dfb3 before.
// T990 (MATCH-7/25): an own match the owner does not watch keeps its record without script or
// material, so the unobserved candidate rounds lose their own material and move; every record and
// ledger is unchanged (the aggregate records keep theirs). a797ee48156e555f before.
// T1070/T1071 add the match-line ratings and season rating totals. Projecting out these fields
// recovers both preceding digests, 3c38762494d8fc4b and 4bebd5994ee4b5ed.
// MATCH-43 r73/r74 (T1111, T1123) regrade every settled match line; the portable golden facts move
// in their ratings alone, so both digests move with the grades. 97b7a52281992ccb and
// 7f9961e30e48193e before.
// T1132/T1133/T1135 change which players move in the opening window. Replaying the two rounds
// with the preceding market recovers 2e8b03f9addc8e4d. The 40 pre-window match records keep their digest.
const BEFORE = {
  aggregateRecords: 'f0452be8164f4b3a',
  candidateRounds: '14528e7702116700',
};

describe('complete-result throughput (T285)', () => {
  it('settles exactly the records and ledgers of the source before the optimisations', () => {
    const w = founded(2024);
    const records = npcFixtures(w, 40).map((f) => simulateAggregate(w, f).record);
    const c = withCandidateModel(founded(2024));
    advanceRound(c, undefined, false);
    advanceRound(c, undefined, false);
    expect(c.npcSeason?.competitions.length).toBeGreaterThan(0);
    expect({ aggregateRecords: digest(records), candidateRounds: digest(facts(c)) }).toEqual(
      BEFORE,
    );
  });

  it('plays a fixture to the same record whatever was played before it', () => {
    const w = founded(2024);
    const list = npcFixtures(w, 12);
    const forward = list.map((f) => simulateAggregate(w, f).record);
    const fresh = founded(2024);
    const backward = [...list].reverse().map((f) => simulateAggregate(fresh, f).record);
    expect(backward.reverse()).toEqual(forward);
    // Playing it again changes nothing either.
    expect(list.map((f) => simulateAggregate(w, f).record)).toEqual(forward);
  });

  it('follows lineup, availability and tactic changes like a fresh world', () => {
    const w = founded(2024);
    const f = w.fixtures
      .filter((x) => own(w, x) && x.kind === 'league')
      .sort((a, b) => a.round - b.round)[0]!;
    const side = f.home === w.playerClub ? 0 : 1;
    const play = (world: World) => simulateAggregate(world, f);
    /** The world's result now equals that of a copy with no cached state. */
    const settled = () => {
      const p = play(w);
      expect(p.record).toEqual(play(structuredClone(w)).record);
      return p;
    };
    const ids = (r: MatchRecord) => r.players?.map((p) => p.id);
    const first = settled();

    // Lineup: a bench player raised to 99 everywhere wins a place in the manager's XI.
    const xi = ownStarters(w, f);
    const bench = activePlayers(w).find((p) => !xi.includes(p))!;
    for (const a of ATTRIBUTES) bench.attrs[a] = 99;
    expect(ownStarters(w, f).map((p) => p.id)).toContain(bench.id);
    const rested = settled();
    expect(rested.squads[side].map((p) => p.id)).not.toEqual(first.squads[side].map((p) => p.id));

    // Availability: an injured starter gives way.
    const hurt = ownStarters(w, f)[5]!;
    hurt.injury = { year: w.year, day: currentDay(w) + 30, label: '테스트 부상' };
    const injured = settled();
    expect(injured.squads[side].map((p) => p.id)).not.toContain(hurt.id);
    expect(ids(injured.record)).not.toContain(hurt.id);

    // Tactic: the own side plays the new one.
    const tactic: Tactic = w.tactic === 'press' ? 'counter' : 'press';
    w.tactic = tactic;
    const pressed = settled();
    expect(pressed.record.tactics?.[side]).toBe(tactic);
    expect(pressed.record).not.toEqual(injured.record);
  });
});
