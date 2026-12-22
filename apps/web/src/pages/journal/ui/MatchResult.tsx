import type { MatchRecord } from '../../../../../../packages/contracts/src/types';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useTextLocale } from '../../../presentation/text';
import t from '../../../shared/ui/styles/LiveSeason.module.css';
import s from './MatchResult.module.css';

/** The feedback strip is always from our perspective. Winning the leg may still mean going out. */
export function MatchResult({ record, playerClub }: { record: MatchRecord; playerClub: string }) {
  useTextLocale();
  const own = record.home === playerClub ? 'home' : 'away';
  const other = own === 'home' ? 'away' : 'home';
  const side = own === 'home' ? 0 : 1;
  const { score, shootout } = record;
  const result =
    score[own] > score[other]
      ? 'result.win.label'
      : score[own] === score[other]
        ? 'result.draw.label'
        : 'result.loss.label';
  return (
    <div
      className={shootout ? `${t.result} ${s.penalties}` : t.result}
      data-testid="match-result-summary"
    >
      <strong>
        {richMessage(result)}{' '}
        <bdi dir="ltr">
          {number(score[own])}–{number(score[other])}
        </bdi>
      </strong>
      {shootout && (
        <strong>
          {richMessage('match.shootout.own', {
            score: (
              <bdi dir="ltr">
                {number(shootout[own])}–{number(shootout[other])}
              </bdi>
            ),
            result: richMessage(
              shootout[own] > shootout[other] ? 'result.win.label' : 'result.loss.label',
            ),
          })}
        </strong>
      )}
      <span>
        {richMessage('copy.LiveSeason.5ebfe89271', {
          p0: record.metrics[side][4],
          p1: record.metrics[1 - side][4],
          p2: ' ',
          p3: record.metrics[side][5],
          p4: record.metrics[1 - side][5],
        })}
      </span>
    </div>
  );
}
