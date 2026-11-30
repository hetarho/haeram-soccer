import { M } from './detail';
import type { MatchRecord } from './types';

export const MATCH_RATING_SCALE = { minTenths: 10, maxTenths: 100, tenthsPerPoint: 10 } as const;

/** A settled score in tenths and the credited own-box defensive wins behind it. */
export type MatchPlayerRating = [scoreTenths: number, boxDefensiveWins: number];
/** The weighted score sum and the minutes it actually covers (HIST-24). */
export type PlayerRatingTotal = [weightedTenths: number, ratedMinutes: number];
export interface BallonDorRating {
  averageTenths: number;
  ratedMinutes: number;
  points: number;
}

/** Add one covered sample to a reducer's own destination. */
export function accumulateRatingTotal(
  total: PlayerRatingTotal | undefined,
  weightedTenths: number,
  ratedMinutes: number,
): PlayerRatingTotal {
  if (!total) return [weightedTenths, ratedMinutes];
  total[0] += weightedTenths;
  total[1] += ratedMinutes;
  return total;
}

/** Old records may be wholly ungraded. Rated records belong to the full result path. */
export function matchRatingsConsistent(record: MatchRecord): boolean {
  if (!record.players.some(({ rating }) => rating !== undefined)) return true;
  if (
    !record.model ||
    !record.detail ||
    !record.xg ||
    !record.incidents ||
    !record.lineCounts ||
    !record.added
  )
    return false;

  const { minTenths, maxTenths } = MATCH_RATING_SCALE;
  const length = record.regulation ? 120 : 90;
  return record.players.every(({ metrics, detail, rating }) => {
    const minutes = metrics[M.minutes] ?? 0;
    if (!detail) return false;
    if (minutes === 0) return rating === undefined;
    if (!rating || !Number.isInteger(minutes) || minutes < 0 || minutes > length) return false;
    const [tenths, boxWins] = rating;
    return (
      Number.isInteger(tenths) &&
      tenths >= minTenths &&
      tenths <= maxTenths &&
      Number.isInteger(boxWins) &&
      boxWins >= 0 &&
      boxWins <= metrics[M.tackles]! + metrics[M.interceptions]!
    );
  });
}

export function ratingTotalConsistent(
  [weightedTenths, ratedMinutes]: PlayerRatingTotal,
  playedMinutes: number,
): boolean {
  return (
    ratedMinutes > 0 &&
    ratedMinutes <= playedMinutes &&
    weightedTenths >= ratedMinutes * MATCH_RATING_SCALE.minTenths &&
    weightedTenths <= ratedMinutes * MATCH_RATING_SCALE.maxTenths
  );
}
