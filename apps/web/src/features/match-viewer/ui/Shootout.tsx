import type { Score } from '../../../../../../packages/contracts/src/types';
import { number } from '../../../presentation/format';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { SHOOTOUT_ROUNDS, type RecordedKick } from '../lib/shootout';
import t from './Pitch.module.css';

function tally(score: Score) {
  return (
    <bdi dir="ltr">
      {number(score.home)}–{number(score.away)}
    </bdi>
  );
}

/** Scores on the pitch and in the report, like the main scoreboard, run home to away. */
export function ShootoutVerdict({ score, winner }: { score: Score; winner?: string }) {
  useTextLocale();
  return richMessage('match.shootout.verdict', {
    score: tally(score),
    winner: (
      <bdi>
        {winner || displayMessage(score.home > score.away ? 'fixture.home' : 'fixture.away')}
      </bdi>
    ),
  });
}

const OUTCOME = {
  goal: 'match.shootout.scored',
  saved: 'match.shootout.saved',
  wide: 'copy.materialView.be09794bf9',
} as const;

function kicker(kick: RecordedKick) {
  const team = displayMessage(kick.side === 0 ? 'fixture.home' : 'fixture.away');
  return kick.player
    ? richMessage('match.shootout.kicker', { team, player: <bdi>{kick.player}</bdi> })
    : team;
}

/** The current five pairs only. The blanks never disclose how long a tie will last. */
function Marks({ kicks, side }: { kicks: readonly RecordedKick[]; side: 0 | 1 }) {
  const first = Math.max(0, Math.ceil(kicks.length / 2) - SHOOTOUT_ROUNDS);
  return (
    <span className={t.marks} aria-hidden="true">
      {Array.from({ length: SHOOTOUT_ROUNDS }, (_, i) => {
        const kick = kicks[(first + i) * 2 + side];
        return <i key={first + i} data-made={kick ? kick.outcome === 'goal' : undefined} />;
      })}
    </span>
  );
}

export function Shootout({
  kicks,
  shown,
  result,
  winner,
  advance,
}: {
  kicks: readonly RecordedKick[];
  shown: number;
  result?: Score;
  winner?: string;
  advance: () => void;
}) {
  useTextLocale();
  const exposed = kicks.slice(0, shown);
  const next = result ? undefined : kicks[shown];
  // A skipped or unavailable sequence has a verdict, without a made-up final kick.
  const last = result && shown !== kicks.length ? undefined : exposed.at(-1);
  return (
    <>
      <div
        className={t.penaltyPanel}
        data-surface="inset"
        role="status"
        aria-atomic="true"
        data-testid="shootout"
      >
        {result ? (
          <strong className={t.penaltyWinner}>
            <ShootoutVerdict score={result} winner={winner} />
          </strong>
        ) : (
          <>
            <div className={t.penaltyHeading}>
              <b>
                {richMessage(
                  shown >= 2 * SHOOTOUT_ROUNDS
                    ? 'match.shootout.sudden'
                    : 'copy.headToHead.16fa957ea6',
                )}
              </b>
              {next?.stakes && (
                <strong>
                  {richMessage(
                    next.stakes === 'matchPoint'
                      ? 'match.shootout.matchPoint'
                      : 'match.shootout.mustScore',
                  )}
                </strong>
              )}
            </div>
            <div className={t.penaltyScore} dir="ltr">
              <Marks kicks={exposed} side={0} />
              <strong>{tally(last?.score ?? { home: 0, away: 0 })}</strong>
              <Marks kicks={exposed} side={1} />
            </div>
          </>
        )}
        {last && (
          <div key={shown} className={t.penaltyKick}>
            {richMessage('match.shootout.kick', {
              kicker: <span>{kicker(last)}</span>,
              outcome: <strong>{richMessage(OUTCOME[last.outcome])}</strong>,
            })}
          </div>
        )}
      </div>
      {next && (
        <button
          type="button"
          className={t.nextKick}
          data-ui="primary"
          data-testid="next-kick"
          onClick={advance}
        >
          <b>{richMessage('match.shootout.next')}</b>
          <span>{kicker(next)}</span>
        </button>
      )}
    </>
  );
}
