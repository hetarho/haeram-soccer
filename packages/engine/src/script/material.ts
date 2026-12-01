/** Post-match facts from the script, independent of staging and observation (MATCH-25). */
import type { MatchMaterial } from '../../../contracts/src/types';
import { isCutBack, MaterialTally } from '../match/record';
import { EVENT_KINDS, EV, SH, SHOT_OUTCOMES } from './codes';
import { cellAt, toAttack } from './cells';
import type { MatchDetail } from './detail';
import type { Script, TeamId } from './types';
import { isPassLike } from './types';

/** The script uses the same player lines as the settled record. */
export function scriptMaterial(detail: MatchDetail, script: Script): MatchMaterial {
  const tally = new MaterialTally();
  let possession: number | undefined;
  for (const b of script.beats) {
    // An incident stop and the separate shoot-out are not ordinary on-ball actions.
    if (b.kind === 'stoppage' || b.kind === 'shootoutKick') continue;
    tally.possessionAt(b.side, b.phase, b.possession !== possession);
    possession = b.possession;
    if (b.event !== undefined) {
      const pass = isPassLike(b.kind);
      const completed = b.outcome === 'complete';
      const kind = EVENT_KINDS[detail.events[b.event]![EV.kind]!]!;
      if (pass) {
        if (kind === 'cross' || kind === 'through') tally.pass(b.side, kind, completed);
        if (completed && isCutBack(cellAt(b.side, b.from), cellAt(b.side, b.to)))
          tally.pass(b.side, 'cutBack');
      }
      if (completed && (pass || b.kind === 'carry' || b.kind === 'takeOn'))
        tally.entry(b.side, toAttack(b.side, b.from), toAttack(b.side, b.to));
      if (b.kind === 'takeOn') {
        tally.takeOn(b.side);
        if (completed) tally.dribble(b.side);
      }
      if (b.outcome === 'tackled' && b.creditedOpponent) tally.tackle((1 - b.side) as TeamId);
    }

    if (
      b.opponent !== undefined &&
      (b.outcome === 'tackled' || b.outcome === 'intercepted' || b.outcome === 'loose')
    ) {
      const winner = (1 - b.side) as TeamId;
      tally.regain(winner, toAttack(winner, b.to));
    }

    if (b.shot !== undefined) {
      const shot = detail.shots[b.shot]!;
      const from = toAttack(b.side, b.from);
      tally.shot(b.side, b.actor, SHOT_OUTCOMES[shot[SH.outcome]!]!, {
        x: from[0],
        y: from[1],
        xg: shot[SH.xg]! / 100,
        header: shot[SH.header] === 1,
        setPiece: shot[SH.kind] !== 0,
      });
    }
  }
  return tally.finish();
}
