import type {
  MatchPlayback,
  OtherWorldScore,
} from '../../../../../../packages/contracts/src/types';
import type { SourceMessageId } from '../../../../../../packages/contracts/src/messages';

/** When the other worlds call a result lucky, and what they show of their scores (→MULTI-4). */
export const OTHER_WORLDS_CONFIG = {
  /** Wins over defeats, of a hundred, from which the match counts as one side's to win. */
  edge: 20,
  /** The real score came up in at most this many worlds: a one-in-a-hundred score. */
  rare: 1,
  /** Common scores listed; the real one joins them when it is not among them. */
  listed: 5,
} as const;

type Outcome = 'win' | 'draw' | 'loss';
/** A score from our side, how many other worlds ended so, and whether it is the real one. */
export interface OtherWorldRow {
  own: number;
  other: number;
  count: number;
  outcome: Outcome;
  real: boolean;
}
export interface OtherWorldsView {
  /** One whole sentence on where the real result falls. */
  verdict: SourceMessageId;
  counts: Record<Outcome, number>;
  real: OtherWorldRow;
  /** The most common scores, most common first, with the real one. */
  scores: OtherWorldRow[];
}

const outcomeOf = (own: number, other: number): Outcome =>
  own > other ? 'win' : own < other ? 'loss' : 'draw';

/**
 * Luck answers first: a result against the run of the other worlds is fortunate or unlucky however
 * rare its score. Any other result with a one-in-a-hundred score says that instead.
 */
export function otherWorldsVerdict(
  outcome: Outcome,
  { win, loss }: Pick<Record<Outcome, number>, 'win' | 'loss'>,
  sameScore: number,
): SourceMessageId {
  const { edge, rare } = OTHER_WORLDS_CONFIG;
  const ours = win - loss >= edge,
    theirs = loss - win >= edge;
  if (ours && outcome === 'loss') return 'otherWorlds.unluckyLoss';
  if (ours && outcome === 'draw') return 'otherWorlds.unluckyDraw';
  if (theirs && outcome === 'win') return 'otherWorlds.luckyWin';
  if (theirs && outcome === 'draw') return 'otherWorlds.luckyDraw';
  if (sameScore <= rare) return 'otherWorlds.rareScore';
  if (outcome === 'draw') return 'otherWorlds.evenDraw';
  if (outcome === 'win') return ours ? 'otherWorlds.expectedWin' : 'otherWorlds.evenWin';
  return theirs ? 'otherWorlds.expectedLoss' : 'otherWorlds.evenLoss';
}

/** A watched match's other worlds seen from `side`; undefined when it carries none (→MULTI-2/3). */
export function otherWorldsView(
  { otherWorlds, record }: Pick<MatchPlayback, 'otherWorlds' | 'record'>,
  side: 0 | 1,
): OtherWorldsView | undefined {
  if (!otherWorlds?.length) return undefined;
  // Extra time never enters the comparison: every world is read after 90 minutes.
  const score = record.regulation ?? record.score;
  const row = ({ home, away, count }: OtherWorldScore): OtherWorldRow => {
    const [own, other] = side === 0 ? [home, away] : [away, home];
    const real = home === score.home && away === score.away;
    return { own, other, count, outcome: outcomeOf(own, other), real };
  };
  const rows = otherWorlds.map(row);
  const counts = { win: 0, draw: 0, loss: 0 };
  for (const { outcome, count } of rows) counts[outcome] += count;
  const real = rows.find((r) => r.real) ?? row({ ...score, count: 0 });
  const scores = rows.slice(0, OTHER_WORLDS_CONFIG.listed);
  if (!scores.includes(real)) scores.push(real);
  return { verdict: otherWorldsVerdict(real.outcome, counts, real.count), counts, real, scores };
}
