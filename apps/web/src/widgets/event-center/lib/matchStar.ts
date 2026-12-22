import { M } from '../../../../../../packages/contracts/src/detail';
import { MATCH_RATING_SCALE } from '../../../../../../packages/contracts/src/match-rating';
import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { sideLines } from '../../../entities/match/logic';

/** Only grade the pick against our actual participants, including substitutes (→STAR-3). */
export function matchStarVerdict(record: MatchRecord, side: 0 | 1, player: string) {
  const counts = record.lineCounts;
  if (!counts || counts[0] + counts[1] !== record.players.length) return;
  const lines = sideLines(record, side).filter((line) => line.metrics[M.minutes] > 0);
  if (!lines.length) return;
  const { minTenths, maxTenths } = MATCH_RATING_SCALE;
  let top: number = minTenths;
  for (const line of lines) {
    const score = line.rating?.[0];
    if (score === undefined || !Number.isInteger(score) || score < minTenths || score > maxTenths)
      return;
    top = Math.max(top, score);
  }
  const best = lines.filter((line) => line.rating?.[0] === top);
  const chosen = lines.find((line) => line.id === player);
  return { chosen, best, top, correct: chosen?.rating?.[0] === top };
}
