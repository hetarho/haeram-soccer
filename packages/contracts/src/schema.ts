import { message as sourceMessage } from './messages';
import {
  CAREER_READS_FORMAT,
  careerReadsSchema,
  OBSOLETE_CAREER_READS_FORMAT,
} from './career-reads';
import { SaveCompatibilityError } from './versions';
import { newsJournalSchema } from './news';
import { zodParse } from './zod-parse';
export { zodParse };
import { z } from 'zod';
z.config({ jitless: true });
import type { GenerationDigest, GenerationFeatKind, World } from './types';
import { M, PLAYER_DETAIL_SIZE, TEAM_DETAIL_SIZE } from './detail';
import { BUILD_OPTIONS, STRATEGY_NAME_LIMIT } from './build';
import { ATTRIBUTES, FREE_AGENT_CAP, LINES, PLAY_TRAITS, POSITIONS } from './player';
import type { Position, Positions } from './player';
import {
  clubIdentitySchema,
  designCommissionSchema,
  fixtureKitChoiceSchema,
  matchAppearanceSchema,
} from './identitySchema';
import {
  MATCH_MODEL_REVISIONS,
  matchModelStateSchema,
  trackingBoundarySchema,
} from './match-model';
import { managerHistoryFactsSchema } from './manager-history';
import { RECENT_RESULT_LIMIT } from './recent-results';
import { MATCH_RATING_SCALE, matchRatingsConsistent, ratingTotalConsistent } from './match-rating';
import { DIVIDEND_SHARES, OWNER_TRAIT_IDS, OWNER_TRAIT_LIMIT, WEALTH_TIER_IDS } from './owner';
const money = z.string().regex(/^-?\d{1,80}$/);
/** Money that is never negative: wages asked, contract amounts. */
const amount = z.string().regex(/^\d{1,80}$/);
const season = z.number().int().min(1901).max(4000);
const seasonDay = z.number().int().min(0).max(365);
const term = z.literal([1, 2, 3, 4, 5]);
const rating = z.number().finite().min(0).max(100);
const text = z.string().max(160);
const id = z.string().min(1).max(100);
/** Bounded world-market reads and stable approach targets (WEB-43). */
export const WORLD_MARKET_PAGE_SIZE = 50;
export const worldMarketTargetSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('club'),
    world: z.string().min(1).max(300),
    playerId: id,
    clubId: id,
  }),
  z.strictObject({ kind: z.literal('offer'), world: z.string().min(1).max(300), playerId: id }),
]);
export const worldMarketQuerySchema = z.strictObject({
  world: z.string().min(1).max(300),
  page: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  pageSize: z.number().int().min(1).max(WORLD_MARKET_PAGE_SIZE).optional(),
  name: z.string().max(160).optional(),
  recommendedOnly: z.boolean().optional(),
  league: z
    .strictObject({
      country: z.string().regex(/^[A-Z]{3}$/),
      tier: z.number().int().min(0).max(20),
      group: z.number().int().min(0).max(20),
    })
    .optional(),
  team: id.optional(),
  position: z.enum(POSITIONS).optional(),
  line: z.enum(LINES).optional(),
  ovrMin: z.number().int().min(0).max(100).optional(),
  ovrMax: z.number().int().min(0).max(100).optional(),
  ageMax: z.number().int().min(0).max(100).optional(),
  fit: z.enum(['all', 'improves']).optional(),
  sort: z.enum(['name', 'age', 'ovr', 'potential', 'fee', 'wage']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
});
const number = z.number().finite().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const metrics = z.array(z.number().int().nonnegative()).length(12);
const teamDetail = z.array(z.number().int().nonnegative()).length(TEAM_DETAIL_SIZE);
const playerDetail = z.array(z.number().int().nonnegative()).length(PLAYER_DETAIL_SIZE);
const tactic = z.enum(['balanced', 'possession', 'counter', 'press']);
const position = z.enum(POSITIONS);
const line = z.enum(['GK', 'DF', 'MF', 'FW']);
const grade = z.literal([1, 2, 3, 4, 5]);
const authority = z.enum(['direct', 'delegated']);
const responsibilities = z.strictObject({
  manager: authority,
  staff: authority,
  contracts: authority,
  recruitment: authority,
  sales: authority,
  academy: authority,
  sponsors: authority,
});
export const gameSettingsSchema = z.strictObject({
  responsibilities,
  manualResponsibilities: responsibilities.optional(),
  mode: z.enum(['automatic', 'manual']),
  observations: z.strictObject({ matchEve: z.boolean(), windowOpen: z.boolean() }),
});
/** The 16 attributes (→PLAYER-2). */
const attributes = z.strictObject(
  Object.fromEntries(ATTRIBUTES.map((a) => [a, rating])) as Record<
    (typeof ATTRIBUTES)[number],
    typeof rating
  >,
);
/** Every position he plays with its level, the main one among them (→PLAYER-4). */
const positions = z.partialRecord(position, z.literal([1, 2, 3]));
/** One card per build slot (→ECON-22); shared by saves and the build command. */
export const clubBuildSchema = z.strictObject({
  youth: z.enum(BUILD_OPTIONS.youth).optional(),
  scouting: z.enum(BUILD_OPTIONS.scouting).optional(),
  market: z.enum(BUILD_OPTIONS.market).optional(),
  revenue: z.enum(BUILD_OPTIONS.revenue).optional(),
  fans: z.enum(BUILD_OPTIONS.fans).optional(),
  culture: z.enum(BUILD_OPTIONS.culture).optional(),
});
const policyLevel = z.literal([1, 2, 3, 4, 5]);
export const budgetResponsibilitySchema = z.enum([
  'manager',
  'staff',
  'contracts',
  'recruitment',
  'sales',
  'academy',
]);
/** The owner's spending request to a delegated person (→ SpendRequest). */
export const spendRequestSchema = z.literal([1, 2, 3, 4, 5]);
const distress = z.strictObject({
  stage: z.literal([1, 2, 3]).optional(),
  overHalfRounds: z.number().int().min(0).optional(),
  deductionSeason: season.optional(),
  pendingDeduction: z
    .strictObject({ season, points: z.number().int().positive().max(1000000) })
    .optional(),
  lastRound: z.strictObject({ year: season, round: z.number().int().min(0).max(46) }).optional(),
});
/** A club's books while nobody owns it (→ECON-36): the current and the last closed season. */
export const clubBooksSchema = z.strictObject({
  distress: distress.optional(),
  debtWriteOff: amount.optional(),
  openingIncome: amount.optional(),
  transfersPaid: amount.optional(),
  transfersReceived: amount.optional(),
  seasons: z
    .array(
      z.strictObject({
        year: season,
        income: amount,
        incomeComponents: z
          .strictObject({
            distribution: amount,
            gate: amount,
            commercial: amount,
            competitions: amount,
          })
          .optional(),
        ownerCapital: amount.optional(),
        debtWriteOff: amount.optional(),
        wages: amount,
        costs: amount,
        transfersPaid: amount.optional(),
        transfersReceived: amount.optional(),
        result: money,
      }),
    )
    .max(2),
  cash: amount,
  debt: amount,
});
const club = z.object({
  id,
  name: text,
  short: text,
  country: text,
  tier: z.number().int().min(0).max(10),
  group: z.number().int().min(0).max(10),
  strength: rating,
  reputation: rating,
  fans: z.number().int().nonnegative(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  representative: z.boolean().optional(),
  elo: z.number().finite().min(0).max(4000).optional(),
  project: z.number().finite().min(0).max(60).optional(),
  cohesion: z.number().finite().min(0.3).max(1).optional(),
  identity: clubIdentitySchema.optional(),
  books: clubBooksSchema.optional(),
  levels: z
    .strictObject({
      academy: z.number().int().min(0).max(5),
      ground: z.number().int().min(0).max(5),
      coaching: z.number().int().min(0).max(5),
      progress: z.number().finite().min(-1).max(1).optional(),
      invested: z.literal(true).optional(),
    })
    .optional(),
});
/** Whole percent of the wage (→CLUB-29): a promotion rise, a relegation cut, a Ballon d'Or bonus. */
const clauses = z.strictObject({
  promotion: z.number().int().min(1).max(100).optional(),
  relegation: z.number().int().min(-99).max(-1).optional(),
  ballonDor: z.number().int().min(1).max(100).optional(),
});
const playerShape = {
  id,
  name: text,
  position,
  positions,
  born: z.number().int(),
  joined: season.optional(),
  graduate: z.literal(true).optional(),
  prodigy: z.literal(true).optional(),
  attrs: attributes,
  personality: z.strictObject({
    professionalism: grade,
    adaptability: grade,
    ambition: grade,
    loyalty: grade.optional(),
  }),
  qualities: z.strictObject({ understanding: grade, teaching: grade, judgement: grade }).optional(),
  traits: z.array(z.enum(PLAY_TRAITS)).max(3),
  adaptation: z.number().finite().min(0.3).max(1),
  clubRounds: z.number().int().nonnegative().optional(),
  unsettled: season.optional(),
  positionStarts: z.partialRecord(position, z.number().int().nonnegative()).optional(),
  potential: rating,
  reputation: rating,
  wage: money,
  until: z.number().int(),
  status: z.enum(['active', 'sold', 'retired']),
  fatigue: rating,
  developed: z.number().finite().min(0).max(500).optional(),
  career: metrics,
  season: metrics,
  loanUntil: z.number().int().optional(),
  injury: z
    .strictObject({
      year: z.number().int(),
      day: z.number().int().min(0).max(800),
      label: text,
    })
    .optional(),
  stance: z.enum(['listed', 'untouchable']).optional(),
  distressListing: z.enum(['open', 'listed', 'untouchable']).optional(),
  retiring: z.number().int().optional(),
  talk: z
    .strictObject({
      kind: z.enum(['renew', 'improve']),
      demand: amount,
      floor: amount,
      year: season,
      day: seasonDay,
      clauses: clauses.optional(),
    })
    .optional(),
  renewalBids: z
    .array(
      z.strictObject({
        club: id,
        year: season,
        window: z.enum(['summer', 'winter']),
        reputation: rating,
      }),
    )
    .max(2)
    .optional(),
  renewalRefused: z
    .strictObject({
      year: season,
      window: z.enum(['summer', 'winter']),
      kind: z.enum(['renew', 'improve']),
    })
    .optional(),
  improveAsked: season.optional(),
  unhappy: z
    .strictObject({
      reason: z.enum(['renewal-declined', 'improve-declined', 'ambition']),
      year: season,
      day: seasonDay,
    })
    .optional(),
  transferRequest: z.strictObject({ year: season, day: seasonDay }).optional(),
  agent: z.literal([1, 2, 3, 4, 5]).optional(),
  clauses: clauses.optional(),
};
const intactPlayer = (p: { position: Position; positions: Positions; traits: readonly string[] }) =>
  p.positions[p.position] === 3 && new Set(p.traits).size === p.traits.length;
const player = z.object(playerShape).refine(intactPlayer, sourceMessage('copy.schema.1abfb8b2e0'));
/** A player without a club (→CLUB-49) and his first free season. */
const freeAgent = z
  .object({ ...playerShape, freeSince: season })
  .refine(intactPlayer, sourceMessage('copy.schema.1abfb8b2e0'));
const manager = z.object({
  id,
  person: id.optional(),
  name: text,
  philosophy: tactic,
  ability: rating,
  youth: rating,
  flexibility: rating,
  pride: rating,
  trust: rating,
  wage: money,
  since: z.number().int(),
  until: z.number().int(),
  interim: z.boolean(),
  trait: z.enum(['youth', 'rotation', 'stable']).optional(),
  style: z
    .enum([
      'positional',
      'gegenpress',
      'counter',
      'organizer',
      'motivator',
      'developer',
      'firefighter',
      'headcoach',
    ])
    .optional(),
  born: z.number().int().optional(),
  potential: rating.optional(),
  term: term.optional(),
  trustWarned: z.literal(true).optional(),
});
const score = z.object({
  home: z.number().int().min(0).max(99),
  away: z.number().int().min(0).max(99),
});
const fixture = z.object({
  id,
  year: z.number().int(),
  round: z.number().int(),
  kind: z.enum(['league', 'cup', 'europe', 'playoff']),
  home: id,
  away: id,
  country: text,
  groupKey: text,
  leg: z.literal([1, 2]).optional(),
  score: score.optional(),
  shootout: score.optional(),
});
const leagueDeduction = z.strictObject({
  deducted: z.number().int().positive().max(1000000),
  deductionReason: z.literal('administration'),
});
const table = z.object({
  ...leagueDeduction.partial().shape,
  played: number,
  won: number,
  drawn: number,
  lost: number,
  gf: number,
  ga: number,
  points: number,
});
const snapshot = z.object({
  year: z.number().int().min(1901).max(4000),
  round: z.number().int().min(0).max(46),
  day: z.number().int().min(0).max(365),
  tier: z.number().int().min(0).max(10),
  group: z.number().int().min(0).max(10),
  rows: z
    .array(
      z.tuple([
        z.number().int().nonnegative(),
        z.number().int().nonnegative(),
        z.number().int().nonnegative(),
        z.number().int().nonnegative(),
      ]),
    )
    .max(100),
  leagueDeductions: z
    .record(id, leagueDeduction)
    .refine((rows) => Object.keys(rows).length <= 100)
    .optional(),
});
const scorerSeason = z.object({
  year: z.number().int().min(1901).max(4000),
  groupKey: text,
  trackedSinceRound: z.number().int().min(1).max(47),
  players: z
    .array(
      z.object({
        id,
        name: text,
        club: id,
        clubs: z
          .array(
            z.strictObject({
              club: id,
              goals: z.number().int().nonnegative(),
              appearances: z.number().int().min(1).max(46),
            }),
          )
          .min(2)
          .max(46)
          .optional(),
        position,
        goals: z.number().int().nonnegative(),
        appearances: z.number().int().min(1).max(46),
      }),
    )
    .max(1000),
  history: z
    .array(
      z.object({
        round: z.number().int().min(0).max(46),
        day: z.number().int().min(0).max(365),
        rows: z
          .array(
            z.tuple([
              z.number().int().nonnegative(),
              z.number().int().positive(),
              z.number().int().min(1).max(46),
            ]),
          )
          .max(1000),
      }),
    )
    .max(47),
});
const addedMinutes = z.number().int().min(0).max(15);
const lineCount = z.number().int().min(0).max(30);
/** A card, substitution or injury of a rules 4.0.0 match (→MATCH-3, →MATCH-19). */
const incident = z.strictObject({
  minute: z.number().int().min(1).max(130),
  added: addedMinutes.optional(),
  side: z.union([z.literal(0), z.literal(1)]),
  kind: z.enum(['yellow', 'secondYellow', 'red', 'sub', 'injury']),
  player: id,
  other: id.optional(),
  reason: z.enum(['reckless', 'tactical', 'dissent', 'dogso', 'serious', 'violent']).optional(),
});
/** One flat row of post-match material (→MATCH-25): bounded non-negative integers. */
const materialRow = (max: number) => z.array(z.number().int().min(0).max(100000)).max(max);
export const matchMaterialSchema = z.object({
  shots: materialRow(7 * 80),
  report: materialRow(60),
});
const scoreTenths = z
  .number()
  .int()
  .min(MATCH_RATING_SCALE.minTenths)
  .max(MATCH_RATING_SCALE.maxTenths);
export const matchRecordSchema = fixture
  .extend({
    score,
    metrics: z.tuple([metrics, metrics]),
    players: z
      .array(
        z.object({
          id,
          metrics,
          detail: playerDetail.optional(),
          rating: z.tuple([scoreTenths, z.number().int().nonnegative()]).optional(),
        }),
      )
      .max(60),
    highlights: z
      .array(
        z.object({
          minute: number,
          side: z.union([z.literal(0), z.literal(1)]),
          player: text,
          action: text,
        }),
      )
      .max(100),
    tactics: z.tuple([tactic, tactic]),
    xg: z
      .tuple([z.number().finite().min(0).max(50), z.number().finite().min(0).max(50)])
      .optional(),
    detail: z.tuple([teamDetail, teamDetail]).optional(),
    incidents: z.array(incident).max(120).optional(),
    lineCounts: z.tuple([lineCount, lineCount]).optional(),
    added: z
      .array(addedMinutes)
      .refine((periods) => periods.length === 2 || periods.length === 4)
      .optional(),
    regulation: score.optional(),
    material: matchMaterialSchema.optional(),
    appearance: matchAppearanceSchema.optional(),
    model: z.enum(MATCH_MODEL_REVISIONS).optional(),
    managerTenure: id.optional(),
  })
  .refine((m) => !m.lineCounts || m.lineCounts[0] + m.lineCounts[1] === m.players.length)
  .refine(matchRatingsConsistent);
/** Current-season NPC aggregates under the full model (→HIST-17); widths follow the record rows. */
export const npcSeasonSchema = z.strictObject({
  year: season,
  model: z.enum(MATCH_MODEL_REVISIONS),
  trackedFrom: trackingBoundarySchema,
  competitions: z
    .array(
      z.strictObject({
        kind: z.enum(['league', 'cup', 'europe', 'playoff']),
        groupKey: id,
        clubs: z
          .array(
            z.strictObject({
              club: id,
              matches: z.number().int().nonnegative().max(1000),
              metrics,
              detail: teamDetail,
              xg: z.number().int().nonnegative(),
              xga: z.number().int().nonnegative(),
            }),
          )
          .max(1000),
        players: z
          .array(
            z.strictObject({
              id,
              name: text,
              position,
              clubs: z
                .array(
                  z
                    .strictObject({
                      club: id,
                      appearances: z.number().int().nonnegative().max(1000),
                      // Appearances are starts plus substitute appearances (→HIST-13).
                      starts: z.number().int().nonnegative().max(1000),
                      cleanSheets: z.number().int().nonnegative().max(1000).optional(),
                      metrics,
                      detail: playerDetail,
                      rating: z
                        .tuple([z.number().int().positive(), z.number().int().positive()])
                        .optional(),
                    })
                    .refine(
                      (part) =>
                        part.starts <= part.appearances &&
                        (part.cleanSheets === undefined || part.cleanSheets <= part.starts) &&
                        (part.rating === undefined ||
                          ratingTotalConsistent(
                            part.rating,
                            Math.min(part.metrics[M.minutes]!, part.appearances * 120),
                          )),
                    ),
                )
                .min(1)
                .max(50),
            }),
          )
          .max(100000),
      }),
    )
    .max(1000),
});
const event = z.object({
  year: number,
  round: number,
  kind: text,
  title: text,
  detail: z.string().max(1000),
  amount: money.optional(),
  currency: text.optional(),
});
const cupFinal = z.strictObject({
  runnerUp: id,
  score: z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)]),
  decided: z.literal('pens').optional(),
});
const champions = z
  .array(z.object({ country: text, club: id, cup: id, cupFinal: cupFinal.optional() }))
  .max(60);
const clubIndex = z.number().int().nonnegative();
const goals = z.number().int().min(0).max(99);
const archivedElo = z.number().int().min(0).max(4000);
/** An archived bracket starts at a round of 32 clubs or fewer: at most 16 ties and five rounds. */
const bracket = z.strictObject({
  key: text,
  rounds: z
    .array(
      z.strictObject({
        label: text,
        round: z.number().int().min(0).max(100),
        legs: z.union([z.literal(1), z.literal(2)]),
        ties: z
          .array(
            z.tuple([clubIndex, clubIndex, goals, goals, goals, goals, z.number().int().min(0)]),
          )
          .max(16),
        byes: z.array(clubIndex).max(32).optional(),
      }),
    )
    .max(6),
});
export const seasonArchiveSchema = z.object({
  year: number,
  tier: number,
  group: number,
  rank: number,
  points: number,
  played: number,
  won: number,
  drawn: number,
  lost: number,
  gf: number,
  ga: number,
  cash: money,
  currency: text,
  income: money,
  expense: money,
  fans: number,
  rating: number,
  closingClubOvr: z
    .union([
      z.strictObject({
        ownClub: id.optional(),
        champions: z
          .record(id, z.number().int())
          .refine((rows) => Object.keys(rows).length <= 1000),
      }),
      z.strictObject({
        ownClub: id.optional(),
        clubs: z.record(id, z.number().int()).refine((rows) => Object.keys(rows).length <= 1000),
      }),
    ])
    .optional(),
  manager: text,
  metrics,
  ...leagueDeduction.partial().shape,
  leagueDeductions: z
    .record(id, leagueDeduction)
    .refine((rows) => Object.keys(rows).length <= 1000)
    .optional(),
  standings: z.array(z.array(number).max(10)).max(1000),
  champions,
  europe: z
    .array(
      z.object({
        kind: text,
        name: text,
        winner: id,
        field: number,
        standings: z.array(z.array(number).length(6)).max(100).optional(),
        secondStandings: z.array(z.array(number).length(6)).max(100).optional(),
        final: cupFinal.optional(),
      }),
    )
    .max(10),
  elo: z.number().finite().min(0).max(4000).optional(),
  eloRank: z.number().int().min(1).max(5000).optional(),
  europeCoefficients: z
    .array(
      z.strictObject({
        country: z.enum(['ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED', 'BEL']),
        points: z.number().int().min(0).max(1000000),
        clubs: z.number().int().min(1).max(100),
      }),
    )
    .max(8)
    .refine((rows) => new Set(rows.map((row) => row.country)).size === rows.length)
    .optional(),
  squadValue: money.optional(),
  clubValue: money.optional(),
  runs: z
    .array(
      z.strictObject({
        key: text,
        name: text,
        reached: text,
        champion: z.boolean().optional(),
      }),
    )
    .max(10)
    .optional(),
  scorers: z
    .array(
      z.strictObject({
        name: text,
        club: clubIndex,
        clubs: z
          .array(
            z.strictObject({
              club: clubIndex,
              goals: z.number().int().nonnegative(),
              appearances: z.number().int().min(1).max(46),
            }),
          )
          .min(2)
          .max(46)
          .optional(),
        position,
        goals: z.number().int().positive(),
        appearances: z.number().int().min(1).max(46),
      }),
    )
    .max(10)
    .optional(),
  ranks: z.array(z.number().int().min(1).max(100)).max(46).optional(),
  // The own league is part of the world, so its spread lies inside the world's.
  eloRange: z
    .tuple([archivedElo, archivedElo, archivedElo, archivedElo])
    .refine(
      ([low, high, leagueLow, leagueHigh]) =>
        low <= leagueLow && leagueLow <= leagueHigh && leagueHigh <= high,
    )
    .optional(),
  brackets: z.array(bracket).max(8).optional(),
  // The ranking, winner first and the first three the podium (→PLAYER-27): ten distinct players at
  // most; a season closed before the top ten keeps its three.
  ballonDor: z
    .array(
      z
        .strictObject({
          id,
          name: text,
          club: id,
          position,
          goals: z.number().int().nonnegative(),
          assists: z.number().int().nonnegative(),
          appearances: z.number().int().min(1).max(200),
          points: z.number().int().nonnegative(),
          honours: z
            .array(z.enum(['europe', 'europe-final', 'continental', 'league', 'cup']))
            .max(5),
          rating: z
            .strictObject({
              averageTenths: scoreTenths,
              ratedMinutes: z.number().int().positive(),
              points: z.number().int().nonnegative(),
            })
            .optional(),
        })
        .refine(
          (place) =>
            !place.rating ||
            (place.rating.points <= place.points &&
              place.rating.ratedMinutes <= place.appearances * 120),
        ),
    )
    .min(1)
    .max(10)
    .refine((places) => new Set(places.map((place) => place.id)).size === places.length)
    .refine((places) => places.every((place) => !!place.rating === !!places[0]?.rating))
    .optional(),
});
const knockoutRound = z.strictObject({
  label: text,
  round: z.number().int().min(0).max(100),
  legs: z.union([z.literal(1), z.literal(2)]),
  ties: z
    .array(
      z.strictObject({
        home: id,
        away: id,
        winner: id.optional(),
        decided: z.enum(['away', 'pens']).optional(),
      }),
    )
    .max(128),
  byes: z.array(id).max(128).optional(),
});
const domesticCup = z.strictObject({
  country: text,
  name: text,
  clubs: z.array(id).max(256),
  rounds: z.array(knockoutRound).max(12),
  fixtures: z.array(fixture).max(600),
  winner: id.optional(),
});
const tournament = z.object({
  key: text,
  name: text,
  field: number,
  format: z.enum(['knockout', 'groups', 'double-groups', 'league']),
  games: number,
  stage: text,
  clubs: z.array(id).max(100),
  fixtures: z.array(fixture).max(1000),
  standings: z.record(id, table),
  winner: id.optional(),
  ownExit: text.optional(),
  ownQualification: text.optional(),
  firstStandings: z.array(z.array(number).length(6)).max(100).optional(),
  secondStandings: z.array(z.array(number).length(6)).max(100).optional(),
  rounds: z.array(knockoutRound).max(12).optional(),
});
/** The seven coaching departments, as every save before rules 1.22 knew the staff. */
const coachingDepartments = [
  'assistant',
  'attack',
  'defense',
  'goalkeeping',
  'fitness',
  'youth',
  'scout',
] as const;
/** The 단장 (→STAFF-20) and the coaching departments. */
const staffRole = z.enum(['director', ...coachingDepartments]);
const staffTrait = z.enum([
  'developer',
  'specialist',
  'recovery',
  'spotter',
  'negotiator',
  'closer',
]);
const managerStyle = z.enum([
  'positional',
  'gegenpress',
  'counter',
  'organizer',
  'motivator',
  'developer',
  'firefighter',
  'headcoach',
]);
const staff = z.strictObject({
  id,
  person: id.optional(),
  role: staffRole,
  name: text,
  ability: rating,
  trait: staffTrait.optional(),
  wage: money,
  since: z.number().int(),
  until: z.number().int(),
  born: z.number().int().optional(),
  potential: rating.optional(),
  term: term.optional(),
  // SAVE-25 legacy: the owner's withdrawn training orders strained a coach and timed suggestions
  // to him; read so an older save opens, then dropped by validateWorld.
  strain: z.strictObject({ year: season, count: z.number().int().min(1).max(40) }).optional(),
  asked: z.strictObject({ year: season, round: z.number().int().min(0).max(46) }).optional(),
});
/** A wage offer's step of the player's demand (→CLUB-53). */
export const wageStep = z.union([z.literal(1), z.literal(1.25), z.literal(1.5), z.literal(2)]);
const bid = z.strictObject({
  id,
  direction: z.enum(['out', 'in']),
  playerId: id,
  club: id.optional(),
  fee: money,
  loan: z.boolean().optional(),
  offer: z.strictObject({ player, fee: money, loanFee: money }).optional(),
  year: z.number().int(),
  day: z.number().int().min(0).max(400),
  due: z.number().int().min(0).max(800),
  status: z.enum(['pending', 'accepted', 'rejected', 'countered', 'expired', 'completed']),
  counterFee: money.optional(),
  staff: z.enum(['short', 'replacement', 'upgrade']).optional(),
  wage: wageStep.optional(),
  refusedBy: z.enum(['club', 'player']).optional(),
});
const request = z.strictObject({
  line,
  kind: z.enum(['short', 'upgrade']),
  slot: z.number().int().min(0).max(10).optional(),
  position: position.optional(),
  pick: id.optional(),
});
/** The chief scout's shortlist and the manager's requests (→CLUB-33). */
const shortlist = z.strictObject({
  year: season,
  day: z.number().int().min(0).max(400),
  // At most five per line: an 80+ chief scout's four and a scouting card's one more (→CLUB-51).
  entries: z.array(z.strictObject({ playerId: id, line })).max(20),
  requests: z.array(request).max(3),
  window: z
    .strictObject({
      year: season,
      opening: z.number().int().min(0).max(400),
      manager: id,
      requests: z.array(request).max(3),
      met: z.literal(true).optional(),
    })
    .optional(),
});
const inboxItem = z.strictObject({
  id,
  year: z.number().int(),
  day: z.number().int().min(0).max(400),
  kind: z.enum([
    'match',
    'window-open',
    'window-close',
    'bid-response',
    'incoming-bid',
    'youth-intake',
    'staff-report',
    'staff-renewal',
    'cup',
    'finance',
    'contract-talk',
    'unhappy',
    'transfer-request',
    'sponsor-ending',
  ]),
  title: text,
  detail: z.string().max(1000),
  attention: z.boolean(),
  read: z.boolean().optional(),
  ref: id.optional(),
});
const sponsorSlot = z.enum(['local', 'kit', 'shirt', 'stadium', 'sleeve']);
export const sponsorContract = z
  .strictObject({
    slot: sponsorSlot,
    name: text,
    kind: z.enum(['stable', 'performance', 'exclusive', 'indexed']),
    annual: amount,
    bonus: amount,
    from: season,
    until: season,
    // An offer from the club's first season counts the season before as paid.
    lastPaid: z.number().int().min(1900).max(4000),
    index: z.number().finite().positive(),
  })
  .refine((contract) => contract.from <= contract.until);
const careerDate = z.strictObject({ year: season, day: seasonDay });
const qualities = z.strictObject({ understanding: grade, teaching: grade, judgement: grade });
const careerEmployment = z.strictObject({
  contractUntil: careerDate.optional(),
  wage: amount.optional(),
  currency: z.string().min(1).max(16).optional(),
  grownThrough: season.optional(),
  role: z.enum([
    'player',
    'manager',
    'director',
    'assistant',
    'attack',
    'defense',
    'goalkeeping',
    'fitness',
    'youth',
    'scout',
  ]),
  club: id,
  from: careerDate,
  to: careerDate.optional(),
});
const personCareer = z.strictObject({
  id,
  name: text,
  born: z.number().int(),
  position,
  professionalism: grade,
  qualities,
  origin: z.strictObject({ club: id, slot: z.number().int().min(0).max(25) }).optional(),
  loan: z.strictObject({ club: id.optional(), until: season }).optional(),
  formerOwn: z.boolean().optional(),
  ownCareer: metrics.optional(),
  playing: z.enum(['active', 'released', 'retired']),
  club: id.optional(),
  employment: z.array(careerEmployment),
  mentors: z.array(
    z.strictObject({
      manager: id,
      name: text,
      school: managerStyle.optional(),
      club: id,
      from: careerDate,
      to: careerDate.optional(),
    }),
  ),
  intention: z
    .strictObject({
      at: careerDate,
      draw: z.number().finite().min(0).lt(1),
      willing: z.boolean(),
      // SAVE-25 legacy: the owner's withdrawn coaching encouragement (→STAFF-29) was kept with the
      // intention; read so an older save opens, then dropped by validateWorld.
      encouraged: z.strictObject({ at: careerDate, changed: z.boolean() }).optional(),
    })
    .optional(),
  retirement: z
    .strictObject({ announced: careerDate, year: season, at: careerDate.optional() })
    .optional(),
  coaching: z
    .strictObject({
      role: z.enum(['assistant', 'attack', 'defense', 'goalkeeping', 'fitness', 'youth']),
      ability: rating,
      potential: rating,
      at: careerDate,
    })
    .optional(),
  management: z
    .strictObject({ ability: rating, potential: rating, school: managerStyle, at: careerDate })
    .optional(),
  historic: z.literal(true).optional(),
});
export const personCareerSchema = personCareer;
/** A digest's club: identity, name and association, so the start needs no world (→WEB-115). */
const digestClub = z.strictObject({ id, name: text, country: text });
/** The feats of WEB-115, greatest first. */
export const GENERATION_FEAT_KINDS = [
  'war',
  'treble',
  'europe-three',
  'ballon-three',
  'europe-two',
  'europe-first',
  'league-run',
] as const satisfies readonly GenerationFeatKind[];
/** One season reached while the world is generated (→WEB-115, WORLD-13). */
export const generationDigestSchema: z.ZodType<GenerationDigest> = z
  .strictObject({
    season: z.number().int().min(1930).max(2100),
    closed: z.number().int().min(1930).max(2100),
    elo: z
      .array(z.strictObject({ ...digestClub.shape, elo: z.number().int().min(0).max(4000) }))
      .max(10),
    champions: z
      .array(z.strictObject({ country: text, club: digestClub, ovr: z.number().int().optional() }))
      .max(8),
    europe: z.array(z.strictObject({ kind: text, name: text, club: digestClub })).max(8),
    ballonDor: z.strictObject({ name: text, club: digestClub }).optional(),
    feat: z
      .strictObject({
        kind: z.enum(GENERATION_FEAT_KINDS),
        club: digestClub.optional(),
        player: text.optional(),
        competition: text.optional(),
        count: z.number().int().min(2).max(100).optional(),
      })
      .optional(),
  })
  .refine((digest) => digest.closed < digest.season);
const competitionKey = z.union([
  z.literal(['league', 'europe']),
  z.templateLiteral(['cup:', z.string().min(1).max(90)]),
]);
/** Yellow cards, bans and NPC injuries of every club (→MATCH-19, →LEAGUE-15). */
const discipline = z.strictObject({
  year: z.number().int(),
  yellows: z.record(id, z.partialRecord(competitionKey, z.number().int().min(0).max(60))),
  bans: z
    .array(
      z.strictObject({
        player: id,
        club: id,
        matches: z.number().int().min(1).max(10),
        scope: z.union([z.literal('domestic'), competitionKey]),
        reason: z.enum([
          'reckless',
          'tactical',
          'dissent',
          'dogso',
          'serious',
          'violent',
          'secondYellow',
          'yellows',
        ]),
      }),
    )
    .max(5000),
  out: z
    .array(
      z.strictObject({
        player: id,
        club: id,
        until: z.strictObject({ year: z.number().int(), day: z.number().int().min(0).max(800) }),
      }),
    )
    .max(20000),
});
/** Our club's fee transfers (→HIST-20). */
const transferRecords = z.strictObject({
  ledgerBefore: z.number().int().min(0).max(100000),
  facts: z
    .array(
      z.strictObject({
        direction: z.enum(['in', 'out']),
        loan: z.boolean(),
        player: id,
        person: id.optional(),
        name: text,
        club: id.optional(),
        fee: amount,
        currency: text.optional(),
        year: season,
        day: seasonDay,
      }),
    )
    .max(100000),
});
/** The owner (→OWNER, SAVE-27): tier, traits, money, standing, crises and the takeover's facts. */
const ownerState = z.strictObject({
  tier: z.enum(WEALTH_TIER_IDS),
  traits: z
    .array(z.enum(OWNER_TRAIT_IDS))
    .max(OWNER_TRAIT_LIMIT)
    .refine((traits) => new Set(traits).size === traits.length),
  fortune: money,
  stake: z.number().int().min(0).max(100),
  dividendShare: z.literal(DIVIDEND_SHARES),
  fanMood: rating,
  fanDisposition: z
    .strictObject({
      results: z.number().int().min(10).max(45),
      identity: z.number().int().min(10).max(45),
      finance: z.number().int().min(10).max(45),
      stars: z.number().int().min(10).max(45),
    })
    .refine((mix) => Object.values(mix).reduce((sum, share) => sum + share, 0) === 100)
    .optional(),
  starSaleWindow: z.strictObject({ year: season, kind: z.enum(['summer', 'winter']) }).optional(),
  ownerCrisis: z.strictObject({ since: careerDate }).optional(),
  fanCrisis: z.strictObject({ rounds: z.number().int().min(1).max(100) }).optional(),
  ffpInjections: z.array(z.strictObject({ season, amount })).max(100),
  takeover: z.strictObject({
    year: season,
    clubId: id,
    price: amount,
    debt: amount,
    fortune: amount,
    currency: text,
    lastIncome: amount.optional(),
  }),
  seasonRecords: z
    .array(
      z.strictObject({
        year: season,
        currency: text,
        fortune: money,
        business: money,
        living: amount,
        injected: amount,
        dividend: amount,
        fanMood: rating,
      }),
    )
    .max(2200),
});
/** The club's debt at the takeover as a loan (→ECON-38). */
const takeoverLoan = z.strictObject({
  balance: amount,
  installment: amount,
  seasonsLeft: z.number().int().min(0).max(100),
});
export const facilityPartSchema = z.enum(['stadium', 'training', 'academy']);
/** The stadium's top step (→ECON-32): ten steps above the founding ground, 120,000 seats. */
const STADIUM_TOP = 10;
/** A work under way and the step it builds; the other parts keep their earlier target bound. */
const facilityWork = (top: number) =>
  z.strictObject({ to: z.number().int().min(1).max(top), year: season, day: seasonDay });

export const worldSchema: z.ZodType<World> = z.object({
  schema: z.literal(1),
  engine: text,
  catalog: text,
  catalogHash: z.string().regex(/^[a-f0-9]{64}$/),
  id,
  seed: text,
  year: z.number().int().min(1901).max(4000),
  round: z.number().int().min(0).max(100),
  revision: z.number().int().nonnegative(),
  calendar: z.object({ day: z.number().int().min(0).max(365) }).optional(),
  rankHistory: z.array(snapshot).max(470).optional(),
  scorerSeason: scorerSeason.optional(),
  replacementNeeds: z
    .array(
      z.strictObject({
        line,
        playerId: id,
        year: z.number().int().min(1901).max(4000),
        window: z.enum(['summer', 'winter']),
        day: z.number().int().min(0).max(365),
      }),
    )
    .max(200)
    .optional(),
  recruitmentArrivals: z
    .array(z.strictObject({ player: id, name: text, position, positions, at: careerDate }))
    .optional(),
  promises: z
    .array(
      z.strictObject({
        id,
        mediation: id,
        manager: z.strictObject({ id, name: text }),
        director: z.strictObject({ id, name: text }),
        target: request,
        created: careerDate,
        deadline: careerDate,
        status: z.enum(['pending', 'fulfilled', 'unfulfilled', 'cancelled']),
        resolved: careerDate.optional(),
        arrival: z.strictObject({ player: id, at: careerDate }).optional(),
        reason: z.string().max(1000).optional(),
        reaction: z.string().max(1000).optional(),
      }),
    )
    .optional(),
  mediations: z
    .array(
      z.strictObject({
        id,
        key: text,
        created: careerDate,
        window: z.enum(['summer', 'winter']),
        manager: z.strictObject({ id, name: text }),
        director: z.strictObject({ id, name: text }),
        target: request,
        candidate: z.strictObject({ id, name: text, fee: amount, wage: amount }),
        managerReason: z.string().min(1).max(1000),
        directorReason: z.string().min(1).max(1000),
        support: z.enum(['director', 'balanced', 'manager']),
        status: z.enum(['pending', 'resolved']),
        resolution: z
          .strictObject({
            at: careerDate,
            support: z.enum(['director', 'balanced', 'manager']),
            result: text,
            promise: id.optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  coachingMarketAt: careerDate.optional(),
  people: z.record(id, personCareer).optional(),
  playingCoachProposals: z
    .record(
      id,
      z.strictObject({
        person: id,
        role: z.enum(['assistant', 'attack', 'defense', 'goalkeeping', 'fitness', 'youth']),
        years: z.literal([1, 2]),
        term,
        created: careerDate,
        playingEnd: season,
        playerUntil: season,
        coachUntil: season,
        playerWage: amount,
        coachWage: amount,
        totalWage: amount,
        fee: amount,
        replacement: amount,
        upfront: amount,
        replacing: id.optional(),
        stamp: z.string().max(8000),
        status: z.enum(['pending', 'accepted', 'declined']),
        settled: careerDate.optional(),
      }),
    )
    .optional(),
  playerClub: id,
  clubs: z.array(club).min(10).max(1000),
  players: z.array(player).max(20000),
  squads: z.record(id, z.array(player).max(20000)).optional(),
  playerRecords: z
    .record(
      id,
      z.strictObject({
        moves: z.array(
          z.strictObject({
            year: season,
            day: seasonDay,
            from: id,
            to: id,
            fee: amount,
            loan: z.boolean().optional(),
          }),
        ),
        lines: z
          .array(
            z.strictObject({
              year: season,
              club: id,
              appearances: z.number().int().positive().max(10000),
              goals: z.number().int().nonnegative(),
              assists: z.number().int().nonnegative(),
              saves: z.number().int().nonnegative().optional(),
              cleanSheets: z.number().int().nonnegative().optional(),
            }),
          )
          .max(100000)
          .optional(),
        linked: z.boolean().optional(),
        retired: z.strictObject({ year: season, club: id.optional(), profile: player }).optional(),
        loan: z
          .strictObject({
            club: id,
            until: season,
            wage: amount,
            contractUntil: season,
            year: season,
            graduate: z.literal(true).optional(),
            joined: season.optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  npcMarketAt: careerDate.optional(),
  npcGrowthAt: z.strictObject({ year: season, round: z.number().int().min(0).max(46) }).optional(),
  npcRetirementAt: season.optional(),
  npcSummerAt: season.optional(),
  hardStreak: z.number().int().nonnegative().optional(),
  trainingAt: z
    .string()
    .regex(/^\d{4}:\d{1,3}$/)
    .optional(),
  policy: z
    .strictObject({
      support: policyLevel,
      recruitment: policyLevel,
      academy: policyLevel.optional(),
      localInvest: policyLevel.optional(),
      // Accepted only to read earlier saves; the retired investment is discarded on decode.
      grassroots: policyLevel.optional(),
      globalMarketing: policyLevel.optional(),
      globalScouting: policyLevel.optional(),
      tour: z.literal([1, 2, 3]).optional(),
    })
    .transform((saved) => {
      const policy = { ...saved };
      delete policy.grassroots;
      return policy;
    })
    .optional(),
  localBase: z.number().finite().min(0).max(100).optional(),
  globalReach: z.number().finite().min(0).max(100).optional(),
  staff: z.array(staff).max(20).optional(),
  academy: z
    .strictObject({ players: z.array(player).max(60), intakeYear: z.number().int().optional() })
    .optional(),
  settings: gameSettingsSchema.optional(),
  decisionChoices: z.array(z.string().max(300)).max(10000).optional(),
  approvalWaits: z
    .record(z.string().max(300), z.number().int().min(1).max(100000))
    .refine((waits) => Object.keys(waits).length <= 500)
    .optional(),
  academyReviews: z
    .array(
      z.strictObject({
        id: z.string().max(300),
        year: z.number().int(),
        kind: z.enum(['promote', 'release']),
      }),
    )
    .max(100)
    .optional(),
  bids: z.array(bid).max(200).optional(),
  shortlist: shortlist.optional(),
  freeAgents: z
    .array(freeAgent)
    .max(FREE_AGENT_CAP)
    .refine(
      (pool) => new Set(pool.map((p) => p.id)).size === pool.length,
      sourceMessage('copy.schema.c2f02333c7'),
    )
    .optional(),
  morale: z.number().finite().min(0).max(100).optional(),
  build: clubBuildSchema.optional(),
  // Written only by rules 1.13–1.15; writer activation drops it (→SAVE-10).
  buildNext: z
    .strictObject({
      build: clubBuildSchema,
      name: z.string().trim().min(1).max(STRATEGY_NAME_LIMIT).optional(),
    })
    .optional(),
  // The free agents hold at most 8, 마당발's 9 (→STAFF-17, OWNER-5).
  managerMarket: z
    .strictObject({
      year: z.number().int().min(1901).max(4000),
      round: z.number().int().min(0).max(46),
      free: z.array(manager).max(9),
      clubs: z.record(id, z.tuple([z.number().int().min(0).max(10000), z.number().int()])),
      serial: z.number().int().min(0),
    })
    .optional(),
  // Each post's free agents hold at most 6, 마당발's 7 (→STAFF-49, OWNER-5).
  staffMarket: z
    .strictObject({
      year: z.number().int().min(1901).max(4000),
      round: z.number().int().min(0).max(46),
      free: z.partialRecord(
        staffRole,
        z
          .array(staff)
          .max(7)
          .refine(
            (pool) => new Set(pool.map((m) => m.id)).size === pool.length,
            sourceMessage('copy.schema.c3ba820ef6'),
          ),
      ),
      clubs: z.record(
        id,
        z.partialRecord(staffRole, z.tuple([z.number().int().min(0).max(10000), z.number().int()])),
      ),
    })
    .optional(),
  inbox: z.array(inboxItem).max(200).optional(),
  manager,
  tactic,
  fixtures: z.array(fixture).max(20000),
  recentResults: z.record(id, z.array(fixture).max(RECENT_RESULT_LIMIT)).optional(),
  tables: z.record(id, table),
  kitChoice: fixtureKitChoiceSchema.optional(),
  designCommission: designCommissionSchema.optional(),
  ownMatchesBase: z.number().int().nonnegative().optional(),
  ownMatches: z.array(matchRecordSchema).max(100000),
  newsJournal: newsJournalSchema.optional(),
  careerReads: z.preprocess((value) => {
    const format =
      typeof value === 'object' && value !== null && !Array.isArray(value) && 'format' in value
        ? value.format
        : undefined;
    // Only the known derived cache is retired; unknown formats retain SAVE-11 protection.
    if (value === undefined || format === OBSOLETE_CAREER_READS_FORMAT) return undefined;
    if (format !== CAREER_READS_FORMAT) throw new SaveCompatibilityError();
    return value;
  }, careerReadsSchema.optional()),
  matchModel: matchModelStateSchema.optional(),
  npcSeason: npcSeasonSchema.optional(),
  managerHistory: managerHistoryFactsSchema.optional(),
  transfers: transferRecords.optional(),
  historyBase: z.number().int().nonnegative().optional(),
  history: z.array(seasonArchiveSchema).max(2200),
  eventsBase: z.number().int().nonnegative().optional(),
  events: z.array(event).max(100000),
  managerDepartures: z.number().int().nonnegative().optional(),
  cash: money,
  income: money,
  expense: money,
  operatingExpenses: amount.optional(),
  currency: text,
  priceIndex: number,
  stadium: z.number().int().min(0).max(STADIUM_TOP),
  trainingGround: z.number().int().min(0).max(5),
  academyFacility: z.number().int().min(0).max(5),
  facilityWorks: z
    .strictObject({
      stadium: facilityWork(STADIUM_TOP).optional(),
      training: facilityWork(8).optional(),
      academy: facilityWork(8).optional(),
    })
    .optional(),
  facilityAutoUpgrade: z
    .partialRecord(facilityPartSchema, z.enum(['armed', 'awaiting-funds']))
    .optional(),
  ticket: z.number().finite().min(0.01).max(10),
  campaigns: z
    .array(
      z.object({
        id,
        kind: text,
        cost: money,
        started: number,
        remaining: number,
        income: money,
        fans: number,
      }),
    )
    .max(50),
  // Rules before 1.16 kept one sponsor; validateWorld moves it into its slot.
  sponsor: z
    .object({
      name: text,
      kind: z.enum(['stable', 'performance', 'exclusive', 'indexed']),
      annual: money,
      bonus: money,
      until: number,
      lastPaid: number,
      index: number,
    })
    .optional(),
  sponsors: z.array(sponsorContract).max(5).optional(),
  direction: z
    .strictObject({
      recruitmentSupport: z.enum(['director', 'manager']).optional(),
      renewal: z.enum(['keepAll', 'coreOnly', 'frugal', 'youngFirst']).optional(),
      school: managerStyle.optional(),
      manager: z.enum(['developer', 'proven', 'young', 'cheap']).optional(),
      coaches: z.enum(['volunteer', 'cheap', 'elite']).optional(),
      youthGoal: z.enum(['firstTeam', 'sell', 'minimal']).optional(),
      debut: z.enum(['early', 'ready', 'late']).optional(),
    })
    .optional(),
  delegationRequests: z.partialRecord(budgetResponsibilitySchema, spendRequestSchema).optional(),
  delegationWarningSeason: season.optional(),
  budgetPlan: z.strictObject({ year: season, revenue: amount, sales: amount }).optional(),
  cupWinners: z.record(id, id),
  cups: z.array(domesticCup).max(10).optional(),
  europe: z.array(tournament).max(10),
  lastChampions: champions,
  critical: text.optional(),
  insolvent: z.number().int().min(1).optional(),
  distress: distress.optional(),
  bankrupt: z
    .strictObject({
      year: z.number().int(),
      round: z.number().int().min(0).max(46),
      day: z.number().int().min(0).max(800),
    })
    .optional(),
  receiptIds: z.array(id).max(200),
  discipline: discipline.optional(),
  owner: ownerState.optional(),
  loan: takeoverLoan.optional(),
  ended: z.enum(['club', 'owner', 'fans']).optional(),
});
export { validateWorld, type LoadCatalog } from './world-validation';
