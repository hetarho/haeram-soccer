import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PD } from '../../../contracts/src/detail';
import { M } from '../match/record';
import { expandGroup } from '../script/expand';
import { countPlayerFacts } from './count';
import { deriveTeamFacts } from './ledger';
import { attributePlayerFacts } from './players';
import { attributionFixture } from './players.testkit';
import { aggregateStreams } from './team';
import type { AggregateAttributionTrace } from './types';

function attributed(index: number, placed: boolean) {
  const m = attributionFixture(index);
  const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
  const players = attributePlayerFacts(
    m.input,
    { ...m.plan, placed },
    m.participation,
    m.facts,
    aggregateStreams(m.input.seed, m.input.fixture),
    trace,
  );
  return { ...m, players, trace };
}

describe('small, isolated player attribution', () => {
  it('keeps the pre-place attribution and trace byte for byte on six small ledgers', () => {
    // Digests captured from the pre-T824 implementation on these hand-built ledgers.
    const expected = [
      '9d389e8119dc4406f8f0e93881b830da4f9ca1a086e53c3694f3273de8c6c958',
      'ce28e4df5f4ae3b3de8e0ed46b61a11a3f207417db905e24f12d8b40e4e2fbfb',
      'a055fbe4c0c8a191e37293df5215f5b6c6183f1f18d95f414f80c6d87c36b619',
      '32e98dd3e8177db60e9049946fb679c5dc9afd5ebd5a3bb6489f7ad4dbccf5d5',
      'b7ca63a29888872e633e15726d8fec693ab89c74b419cf27ff7e842524e0ceb1',
      '32332a692362c910fdcad749e7bd7617e69c1587f6735dd5d54899ec0c7adfd9',
    ];
    const actual = Array.from({ length: 6 }, (_, index) => {
      const { players, trace } = attributed(index, false);
      const sides = players.sides.map((side) =>
        side.map(({ line, metrics, detail }) => ({ line, metrics, detail })),
      );
      return createHash('sha256')
        .update(JSON.stringify({ players: { sides, shots: players.shots }, trace }))
        .digest('hex');
    });
    expect(actual).toEqual(expected);
  });

  it('keeps every shot, key passer and team counter when place is enabled', () => {
    const old = attributed(0, false),
      placed = attributed(0, true);
    expect(placed.players.shots).toEqual(old.players.shots);
    for (const side of [0, 1] as const) {
      for (const key of [
        M.goals,
        M.assists,
        M.shots,
        M.onTarget,
        M.passes,
        M.completed,
        M.tackles,
        M.interceptions,
        M.dribbles,
        M.saves,
      ]) {
        const total = (m: typeof old) =>
          m.players.sides[side].reduce((n, p) => n + p.metrics[key]!, 0);
        expect(total(placed)).toBe(total(old));
      }
      const receiverCounts = Array(11).fill(0) as number[];
      placed.trace.moves[side].forEach((t, i) => {
        const pairs = t.offsidePairs ?? [];
        expect(pairs.length).toBe(placed.facts.ledger.sides[side].moves[i]!.offside);
        const used = Array(11).fill(0) as number[];
        for (const { actor, receiver } of pairs) {
          expect(actor).not.toBe(receiver);
          used[actor]!++;
          receiverCounts[receiver]!++;
        }
        used.forEach((count, line) =>
          expect(count).toBeLessThanOrEqual(t.attempts[line]! - t.completed[line]!),
        );
      });
      placed.players.sides[side].forEach((line) =>
        expect(line.detail[PD.offsides]).toBe(receiverCounts[line.line]),
      );
    }
    const noTrace = attributePlayerFacts(
      placed.input,
      { ...placed.plan, placed: true },
      placed.participation,
      placed.facts,
      aggregateStreams(placed.input.seed, placed.input.fixture),
    );
    expect(noTrace).toEqual(placed.players);
  });

  it('keeps offside, intercepted and recovered passes distinct within one group', () => {
    const { input, plan, participation, facts } = attributionFixture();
    const move = facts.ledger.sides[0].moves[0]!;
    // The opponent recovers two passes high up the pitch after two more went out of play.
    Object.assign(move, {
      from: 6,
      to: 12,
      attempts: 13,
      completed: 5,
      offside: 2,
      intercepted: 2,
      outTouch: 1,
      outByline: 1,
      recovered: 2,
    });
    const run = (trace?: AggregateAttributionTrace) =>
      attributePlayerFacts(
        input,
        { ...plan, placed: true },
        participation,
        deriveTeamFacts(facts.ledger),
        aggregateStreams(input.seed, input.fixture),
        trace,
      );
    const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
    const watched = run(trace);
    const split = trace.moves[0][0]!;
    expect(split.offsidePairs).toHaveLength(2);
    expect(split.wins).toHaveLength(2);
    expect(split.recoveries).toHaveLength(2);
    // Expansion checks the passer of each pair against its remaining attempts in line order.
    expect(expandGroup(move, split)).toHaveLength(move.attempts);
    expect(run()).toEqual(watched);
  });

  it('distinguishes offside receivers in different bands of the same lane', () => {
    const { input, plan, participation, facts } = attributionFixture();
    const moves = facts.ledger.sides[0].moves;
    const through = moves[3]!;
    // Same passer and draw, from cell 22 to the central lane in the box or one band short.
    Object.assign(through, { to: 32, attempts: 1, completed: 0, lineBreaking: 0, offside: 1 });
    const nearIndex = moves.length;
    moves.push({ ...through, to: 27 });
    const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
    attributePlayerFacts(
      input,
      { ...plan, placed: true },
      participation,
      deriveTeamFacts(facts.ledger),
      { ...aggregateStreams(input.seed, input.fixture), draw: () => () => 0.5 },
      trace,
    );
    expect(trace.moves[0][3]!.offsidePairs).toEqual([{ actor: 7, receiver: 8 }]);
    expect(trace.moves[0][nearIndex]!.offsidePairs).toEqual([{ actor: 7, receiver: 6 }]);
  });

  it('counts the winning defender, using the pass destination and the take-on origin', () => {
    const { input, plan, participation, facts } = attributionFixture();
    const { ledger } = facts;
    // Synthetic own-box take-on and an interception that starts in the box but ends wide.
    const moves = ledger.sides[0].moves;
    moves[7] = { ...moves[7]!, from: 32, to: 35 };
    moves[1] = { ...moves[1]!, from: 32, to: 35, lineBreaking: 0 };
    const factsWithBoxAction = deriveTeamFacts(ledger);
    const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
    const players = attributePlayerFacts(
      input,
      plan,
      participation,
      factsWithBoxAction,
      aggregateStreams(input.seed, input.fixture),
      trace,
    );
    const recounted = countPlayerFacts(ledger, participation, trace, players.shots, [
      input.sides[0].lines,
      input.sides[1].lines,
    ]);

    const expected = [4, 5, 7].map((i) => trace.moves[0][i]!.won);
    expect(expected.map((counts) => counts.reduce((sum, n) => sum + n, 0))).toEqual([2, 2, 3]);
    for (const line of players.sides[1]) {
      expect(line.boxDefensiveWins).toBe(
        expected.reduce((sum, counts) => sum + counts[line.line]!, 0),
      );
      expect(line.boxDefensiveWins).toBeLessThanOrEqual(
        line.metrics[M.tackles]! + line.metrics[M.interceptions]!,
      );
      expect(recounted.sides[1][line.line]!.boxDefensiveWins).toBe(line.boxDefensiveWins);
    }
  });

  it.each([1, 2])('keeps the taker and booked fouler (free kicks %i)', (attempts) => {
    const m = attributionFixture(6);
    const ledger = m.facts.ledger;
    const delivery = ledger.sides[0].moves[4]!;
    Object.assign(delivery, {
      setPiece: 'freeKick',
      attempts,
      completed: attempts,
      lineBreaking: attempts,
      intercepted: 0,
    });
    ledger.sides[0].shots[0]!.kind = 'freeKick';
    ledger.sides[1].cards.yellow = 1;
    ledger.sides[1].cardFouls = 1;
    const participation = {
      ...m.participation,
      incidents: [
        {
          minute: 20,
          side: 1 as const,
          kind: 'yellow' as const,
          reason: 'reckless' as const,
          player: '1-6',
        },
      ],
    };
    const facts = deriveTeamFacts(ledger);
    const run = (placed: boolean) => {
      const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
      const players = attributePlayerFacts(
        m.input,
        { ...m.plan, placed },
        participation,
        facts,
        aggregateStreams(m.input.seed, m.input.fixture),
        trace,
      );
      return { players, trace };
    };
    const old = run(false),
      placed = run(true);
    expect(placed.players.shots).toEqual(old.players.shots);
    // The shot pins one cross. Line 4 must also take the second free kick when present.
    expect(old.trace.moves[0][4]!.attempts[4]).toBe(attempts);
    expect(placed.trace.moves[0][4]!.attempts).toEqual(old.trace.moves[0][4]!.attempts);
    expect(placed.trace.fouls[0][0]!.booked).toHaveLength(1);
    expect(placed.trace.fouls[0][0]!.booked[0]!.fouler).toBe(6);
    expect(placed.players.sides[1].find((p) => p.line === 6)!.detail[PD.yellowCards]).toBe(1);
    for (const side of [0, 1] as const) {
      expect(placed.players.sides[side].reduce((n, p) => n + p.detail[PD.fouls]!, 0)).toBe(2);
      expect(placed.players.sides[side].reduce((n, p) => n + p.detail[PD.foulsWon]!, 0)).toBe(2);
    }
  });
});
