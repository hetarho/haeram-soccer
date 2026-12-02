import { message as sourceMessage } from '../../contracts/src/messages';
/**
 * The Ballon d'Or (→PLAYER-27): its rules and the reads of its archived rankings (→HIST-13). A read
 * leaf (→ARCH-4): types only, so the screens may read a player's honours and the contract premium
 * without the season's orchestration. The award itself is decided at the close (ballon-dor-award).
 */
import type { BallonDorHonour, SeasonArchive } from '../../contracts/src/types';
import type { BallonDorRating, PlayerRatingTotal } from '../../contracts/src/match-rating';

export const BALLON_DOR_CONFIG = {
  /** The season whose close awards the first Ballon d'Or: 1955/56, as France Football's 1956. */
  first: 1955,
  /** Raw production weights over every competition, bounded by `production` below. */
  goals: 4,
  assists: 3.25,
  production: {
    maximum: 120,
    scale: 80,
    exceptionalAssistsFrom: 30,
    exceptionalAssistWeight: 2,
    exceptionalAssistMaximum: 36,
  },
  rating: {
    maximum: 240,
    floorTenths: 60,
    fullAtTenths: 87,
    fullSampleMinutes: 1350,
    productionShare: 1,
    classShare: 0.5,
  },
  /** Class: (OVR at the close − `classFrom`) × `classWeight`, only above `classFrom`. */
  classFrom: 70,
  classWeight: 2,
  /** Team honours, each only when he played for the winning club in that competition. */
  honours: {
    europe: 180,
    'europe-final': 75,
    continental: 90,
    league: 120,
    cup: 45,
  } satisfies Record<BallonDorHonour, number>,
  /** The best final top-flight place he contributed to, first through sixth. */
  leaguePlaces: [80, 60, 45, 30, 20, 10] as readonly number[],
  /**
   * Teammates split the votes a club's season earns: its honours and league place count in full
   * for its best eligible player by individual points, then at these
   * shares for the next; the last share holds for the rest.
   */
  shares: [1, 0.55, 0.35] as readonly number[],
  /** Top-flight league appearances a candidate needs that season. */
  appearances: 15,
  /** Places each close ranks and archives, winner first (→HIST-13). */
  places: 10,
  /**
   * The podium, the first places of the ranking: only these count for the premium, the clause,
   * news and a player's honours; the rest are read in the ranking alone (→WEB-111).
   */
  podium: 3,
  /** Closed seasons a podium place keeps raising his demand (→CLUB-26). */
  premiumSeasons: 3,
  premium: { winner: 2, podium: 1.4, repeatWinner: 0.4 },
  /**
   * The bonus clause (→CLUB-29): for players rated `ability`+ or with a podium place within
   * `premiumSeasons`; in `share` of their contracts (1-rated agent → 5-rated), sized from
   * `from` (1-rated) to `to` (5-rated) percent of the yearly wage.
   */
  clause: {
    ability: 80,
    share: [0.4, 0.9] as [number, number],
    from: [25, 50] as [number, number],
    to: [50, 100] as [number, number],
  },
};

/** Diminishing production with bounded additional credit for exceptional assist totals. */
export function ballonDorProduction(goals: number, assists: number): number {
  const config = BALLON_DOR_CONFIG;
  const raw = goals * config.goals + assists * config.assists;
  return (
    Math.round((config.production.maximum * raw) / (config.production.scale + raw)) +
    Math.min(
      config.production.exceptionalAssistMaximum,
      config.production.exceptionalAssistWeight *
        Math.max(0, assists - config.production.exceptionalAssistsFrom),
    )
  );
}

/** Archive the display mean, using its unrounded value to award points (PLAYER-27). */
export function ballonDorRating([
  weightedTenths,
  ratedMinutes,
]: PlayerRatingTotal): BallonDorRating {
  const config = BALLON_DOR_CONFIG.rating;
  const mean = weightedTenths / ratedMinutes;
  const quality = (mean - config.floorTenths) / (config.fullAtTenths - config.floorTenths);
  const sample = Math.min(1, ratedMinutes / config.fullSampleMinutes);
  return {
    averageTenths: Math.round(mean),
    ratedMinutes,
    points: Math.round(config.maximum * Math.min(1, Math.max(0, quality)) * sample),
  };
}

/** How the media name each honour beside a podium place. */
export const BALLON_DOR_HONOUR_LABEL: Record<BallonDorHonour, string> = {
  europe: sourceMessage('copy.ballon_dor.8568a4df70'),
  'europe-final': sourceMessage('copy.ballon_dor.140f275ad8'),
  continental: sourceMessage('copy.ballon_dor.d89162c31e'),
  league: sourceMessage('start.history.champions'),
  cup: sourceMessage('copy.managerHistoryView.5b012994d1'),
};

/** A player's places on archived podiums, oldest first: place 1 is a win. */
export interface BallonDorRecord {
  wins: number[];
  podiums: { year: number; place: 2 | 3 }[];
}

type Podiums = readonly Pick<SeasonArchive, 'year' | 'ballonDor'>[];

/**
 * His index on a season's podium, 0 for the winner, or -1 off it: places below the podium are
 * ranked but carry no honour (→PLAYER-27).
 */
function podiumIndex(season: Podiums[number], id: string): number {
  const at = season.ballonDor?.findIndex((place) => place.id === id) ?? -1;
  return at < BALLON_DOR_CONFIG.podium ? at : -1;
}

/** Every archived podium place of one player by his stable identity (→HIST-13), derived on read. */
export function ballonDorRecord(history: Podiums, id: string): BallonDorRecord {
  const record: BallonDorRecord = { wins: [], podiums: [] };
  for (const season of [...history].sort((a, b) => a.year - b.year)) {
    const at = podiumIndex(season, id);
    if (at === 0) record.wins.push(season.year);
    else if (at > 0) record.podiums.push({ year: season.year, place: (at + 1) as 2 | 3 });
  }
  return record;
}

/**
 * The demand multiplier a podium place within the last `premiumSeasons` closed seasons before
 * `year` brings (→CLUB-26): a win ×2, plus 0.4 per additional recent win, or a podium ×1.4, with
 * the place and season it comes from; otherwise ×1.
 */
export function ballonDorPremium(
  history: Podiums,
  year: number,
  id: string,
): { factor: number; place?: 1 | 2 | 3; year?: number } {
  const { premiumSeasons, premium } = BALLON_DOR_CONFIG;
  let best: { factor: number; place?: 1 | 2 | 3; year?: number } = { factor: 1 };
  let wins = 0;
  for (const season of history) {
    if (season.year < year - premiumSeasons || season.year >= year) continue;
    const at = podiumIndex(season, id);
    if (at < 0) continue;
    if (at === 0) wins++;
    const factor = at === 0 ? premium.winner : premium.podium;
    if (factor > best.factor || (factor === best.factor && season.year > (best.year ?? 0)))
      best = { factor, place: (at + 1) as 1 | 2 | 3, year: season.year };
  }
  if (best.place === 1) best.factor += Math.max(0, wins - 1) * premium.repeatWinner;
  return best;
}
