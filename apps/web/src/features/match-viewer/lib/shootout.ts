import type { MatchPlayback, Score } from '../../../../../../packages/contracts/src/types';
import { sideLines } from '../../../entities/match/logic';

export const SHOOTOUT_ROUNDS = 5;

export interface RecordedKick {
  side: 0 | 1;
  player?: string;
  stakes?: 'matchPoint' | 'mustScore';
  outcome: 'goal' | 'saved' | 'wide';
  score: Score;
}

/** From the sixth pair on, both sides are always entitled to a kick. */
function decided(taken: number, home: number, away: number) {
  const pairs = Math.floor(taken / 2);
  if (pairs >= SHOOTOUT_ROUNDS) return taken % 2 === 0 && home !== away;
  return (
    home > away + SHOOTOUT_ROUNDS - pairs || away > home + SHOOTOUT_ROUNDS - Math.ceil(taken / 2)
  );
}

/** Only the tally already on display determines the stakes, never the next outcome. */
function stakes(taken: number, home: number, away: number): RecordedKick['stakes'] {
  if (decided(taken + 1, home, away)) return 'mustScore';
  const nextHome = taken % 2 === 0;
  if (decided(taken + 1, home + Number(nextHome), away + Number(!nextHome))) return 'matchPoint';
}

/** The shoot-out is usable only if it ends at the recorded deciding kick. */
export function shootoutKicks({
  record,
  script,
  squads,
  problems,
  staged,
}: MatchPlayback): RecordedKick[] {
  const result = record.shootout;
  if (!result || !script || problems?.length || staged?.error || !record.lineCounts) return [];
  if (record.lineCounts[0] + record.lineCounts[1] !== record.players.length) return [];
  const lines = [sideLines(record, 0), sideLines(record, 1)] as const;
  const kicks: RecordedKick[] = [];
  let home = 0,
    away = 0;
  for (const beat of script.beats) {
    if (beat.period !== 5 && beat.kind !== 'shootoutKick') {
      if (kicks.length) return [];
      continue;
    }
    const { side, outcome, actor } = beat;
    if (
      decided(kicks.length, home, away) ||
      beat.period !== 5 ||
      beat.kind !== 'shootoutKick' ||
      side !== kicks.length % 2 ||
      (outcome !== 'goal' && outcome !== 'saved' && outcome !== 'wide')
    )
      return [];
    const line = lines[side][actor];
    if (!line) return [];
    const player = squads[side].find((p) => p.id === line.id)?.name;
    const pressure = stakes(kicks.length, home, away);
    if (outcome === 'goal') {
      if (side === 0) home++;
      else away++;
    }
    kicks.push({ side, player, stakes: pressure, outcome, score: { home, away } });
  }
  return decided(kicks.length, home, away) && home === result.home && away === result.away
    ? kicks
    : [];
}
