import { M, PD } from '../../../contracts/src/detail';
import { MATCH_RATING_SCALE } from '../../../contracts/src/match-rating';
import { LINES, type Line } from '../../../contracts/src/player';
import type { Metrics } from '../../../contracts/src/types';
import { clamp } from '../primitives';

const MATCH_RATING_CONFIG = {
  base: 6.3,
  regulationMinutes: 90,
  ballUse: { cap: 1.6, dribble: 0.11, keyPass: 0.09, expectedAssist: 0.4, lineBreak: 0.04 },
  defence: { cap: 2, tackle: 0.12, interception: 0.14, boxWin: 0.25, save: 0.24 },
  finishing: {
    cap: 3.5,
    goal: 0.95,
    assist: 0.55,
    secondGoal: 0.4,
    otherShotOnTarget: 0.06,
  },
  errors: { cap: 0.4, failedTakeOn: 0.025, foul: 0.035, dismissal: 0.75, yellow: 0.15 },
  offBallCap: 0.35,
  line: {
    GK: { ballUse: 0.4, defence: 1.15, routine: 0.5, upperRange: 0.75 },
    DF: { ballUse: 0.75, defence: 1.55, routine: 0.5, upperRange: 0.75 },
    MF: { ballUse: 1, defence: 0.8, routine: 0.7, upperRange: 0.85 },
    FW: { ballUse: 1, defence: 0.6, routine: 0.45, upperRange: 0.5 },
  },
};

/** Evaluate a settled appearance in score tenths (MATCH-41/43). */
export function calculateMatchRating(
  m: Metrics,
  d: Metrics,
  boxDefensiveWins: number,
  minutesByLine: Partial<Record<Line, number>>,
  innateAnticipation: number,
): number | undefined {
  const minutes = m[M.minutes]!;
  if (minutes <= 0) return undefined;

  const c = MATCH_RATING_CONFIG;
  const exposure = Math.min(1, minutes / c.regulationMinutes);
  const ballUse = Math.min(
    c.ballUse.cap,
    m[M.dribbles]! * c.ballUse.dribble +
      d[PD.keyPasses]! * c.ballUse.keyPass +
      (d[PD.xa]! / 100) * c.ballUse.expectedAssist +
      d[PD.lineBreakingPasses]! * c.ballUse.lineBreak,
  );
  const defence = Math.min(
    c.defence.cap,
    m[M.tackles]! * c.defence.tackle +
      m[M.interceptions]! * c.defence.interception +
      boxDefensiveWins * c.defence.boxWin +
      m[M.saves]! * c.defence.save,
  );
  const finishing = Math.min(
    c.finishing.cap,
    m[M.goals]! * c.finishing.goal +
      m[M.assists]! * c.finishing.assist +
      Math.max(0, m[M.goals]! - 1) * c.finishing.secondGoal +
      (m[M.onTarget]! - m[M.goals]!) * c.finishing.otherShotOnTarget,
  );
  const errors = Math.min(
    c.errors.cap,
    (d[PD.takeOns]! - m[M.dribbles]!) * c.errors.failedTakeOn + d[PD.fouls]! * c.errors.foul,
  );
  const discipline =
    d[PD.redCards]! > 0 ? c.errors.dismissal : d[PD.yellowCards]! * c.errors.yellow;
  const offBall = c.offBallCap * clamp(2 * innateAnticipation - 1, 0, 1) * exposure;

  let weightedPlay = 0;
  for (const line of LINES) {
    const time = minutesByLine[line] ?? 0;
    const weight = c.line[line];
    weightedPlay +=
      time * (ballUse * weight.ballUse + defence * weight.defence - exposure * weight.routine);
  }

  const score = c.base + weightedPlay / minutes + finishing + offBall - errors - discipline;
  const upperRangeWeight = LINES.reduce(
    (weight, line) => weight + ((minutesByLine[line] ?? 0) / minutes) * c.line[line].upperRange,
    0,
  );
  const upperRangeLift = Math.min(1.2, Math.max(0, score - 6.8) * upperRangeWeight);
  const { minTenths, maxTenths, tenthsPerPoint } = MATCH_RATING_SCALE;
  return Math.round(clamp((score + upperRangeLift) * tenthsPerPoint, minTenths, maxTenths));
}
