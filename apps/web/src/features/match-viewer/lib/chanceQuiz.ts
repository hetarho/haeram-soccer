import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { hash } from '../../../../../../packages/engine/src/primitives';
import { comparisonShots } from '../../../entities/match/logic';

const MAX_QUESTIONS = 5;
export const CHANCE_RADIUS = 7.5;
const MIN_SEPARATION = CHANCE_RADIUS * 2 + 1.5;

type Chance = ReturnType<typeof comparisonShots>[number];
export type ChancePair = readonly [Chance, Chance];

function comparable(a: Chance, b: Chance) {
  return a.xg !== b.xg && Math.hypot(a.cx - b.cx, a.cy - b.cy) >= MIN_SEPARATION;
}

function sameClue(a: Chance, b: Chance) {
  return a.cx === b.cx && a.cy === b.cy && a.header === b.header;
}

/** Deal without replacement. Neither outcomes nor shot quality seed the order. */
export function chanceQuestions(record: MatchRecord, round = 0) {
  let pool = comparisonShots(record)
    .map((shot, index) => ({ shot, order: hash(`${round}:${index}:${record.id}`) }))
    .sort((a, b) => a.order - b.order)
    .map(({ shot }) => shot);
  const questions: ChancePair[] = [];
  while (pool.length > 1 && questions.length < MAX_QUESTIONS) {
    const first = pool.pop()!;
    const second = pool.find((shot) => comparable(first, shot));
    if (!second) continue;
    questions.push([first, second]);
    // Repeated attempts from the exact same position can look identical to a player.
    pool = pool.filter((shot) => !sameClue(shot, first) && !sameClue(shot, second));
  }
  return questions;
}
