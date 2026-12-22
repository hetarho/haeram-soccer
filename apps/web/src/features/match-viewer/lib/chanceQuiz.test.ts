import { describe, expect, it } from 'vitest';
import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { px, py } from '../../../entities/match/logic';
import { chanceQuestions, type ChancePair } from './chanceQuiz';

const miss = [1, 0, 973, 340, 73, 3, 1];
const goal = [0, 2, 790, 190, 8, 0, 0];
const match = (rows: number[][], id = 'league') =>
  ({ id, players: [], material: { shots: rows.flat(), report: [] } }) as unknown as MatchRecord;
const positions = (pair: ChancePair) => pair.map(({ cx, cy }) => [cx, cy]);

describe('recorded shot comparisons (→SHOT)', () => {
  it('uses both teams in their attacking frame and leaves the match intact', () => {
    const record = match([miss, goal]);
    const original = structuredClone(record);
    const [pair] = chanceQuestions(record);
    expect(pair).toContainEqual(
      expect.objectContaining({
        cx: px(97.3),
        cy: py(34),
        header: true,
        xg: 0.73,
        outcome: 'copy.materialView.be09794bf9',
      }),
    );
    expect(pair).toContainEqual(
      expect.objectContaining({
        cx: px(79),
        cy: py(19),
        header: false,
        xg: 0.08,
        outcome: 'copy.summary.68a6cf8ed8',
      }),
    );
    expect(record).toEqual(original);
  });

  it('skips missing material, incomplete or invalid rows, rounded ties and overlapping markers', () => {
    expect(chanceQuestions({} as MatchRecord)).toEqual([]);
    expect(chanceQuestions(match([]))).toEqual([]);
    expect(chanceQuestions(match([miss]))).toEqual([]);
    for (const invalid of [
      goal.slice(0, -1),
      [2, 2, 790, 190, 8, 0, 0],
      [0, 2, -1, 190, 8, 0, 0],
      [0, 2, 790, 681, 8, 0, 0],
      [0, 2, 790, 190, NaN, 0, 0],
      [0, 2, 790, 190, 101, 0, 0],
      [0, 2, 790, 190, 8, 7, 0],
      [0, 2, 790, 190, 8, 0, 2],
      [0, 2, 790, 190, 73, 0, 0],
      [0, 2, 790, 190, 73.2, 0, 0],
      [0, 2, 973, 340, 8, 0, 0],
      [0, 2, 958, 335, 8, 0, 0],
    ]) {
      expect(chanceQuestions(match([miss, invalid]))).toEqual([]);
    }
    expect(chanceQuestions(match([miss, [0, 2, 790, 190, 8, 0, 2], goal]))).toHaveLength(1);
  });

  it('varies the winning position without using xG or result to set the order', () => {
    const swapped = [
      [1, 0, 973, 340, 8, 0, 1],
      [0, 2, 790, 190, 73, 3, 0],
    ];
    const winners = new Set<number>();
    for (let i = 0; i < 16; i++) {
      const id = `match-${i}`;
      const [pair] = chanceQuestions(match([miss, goal], id));
      const [reversed] = chanceQuestions(match(swapped, id));
      expect(positions(pair)).toEqual(positions(reversed));
      winners.add(pair.findIndex((shot) => shot.xg === 0.73));
    }
    expect(winners).toEqual(new Set([0, 1]));
  });

  it('deals at most five different pairs without replacement and reshuffles on replay', () => {
    const rows = Array.from({ length: 18 }, (_, i) => [
      i % 2,
      0,
      50 + (i % 9) * 115,
      i < 9 ? 80 : 580,
      10 + i,
      i % 4,
      i % 2,
    ]);
    const record = match(rows);
    const questions = chanceQuestions(record);
    expect(questions).toHaveLength(5);
    expect(new Set(questions.flat().map((shot) => shot.xg))).toHaveLength(10);
    expect(chanceQuestions(structuredClone(record))).toEqual(questions);
    expect(chanceQuestions(record, 1)).not.toEqual(questions);
    expect(chanceQuestions(match([miss, goal, goal, miss]))).toHaveLength(1);
  });
});
