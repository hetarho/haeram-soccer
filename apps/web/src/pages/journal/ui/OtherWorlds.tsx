import type { MatchPlayback } from '../../../../../../packages/contracts/src/types';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { otherWorldsView } from '../../../entities/match';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { Panel } from '../../../shared/ui/Panel';
import s from '../../../shared/ui/styles/App.module.css';
import o from './OtherWorlds.module.css';

const OUTCOMES = [
  ['win', 'result.win.label'],
  ['draw', 'result.draw.label'],
  ['loss', 'result.loss.label'],
] as const;

function Score({ own, other }: { own: number; other: number }) {
  return (
    <bdi dir="ltr" className={o.score}>
      {number(own)}–{number(other)}
    </bdi>
  );
}

/**
 * Was it luck? The verdict on a finished watched match from the same match in a hundred other
 * worlds (→MULTI-1/4). Its caller shows it only once the result is out.
 */
export function OtherWorlds({
  playback,
  playerClub,
}: {
  playback: MatchPlayback;
  playerClub: string;
}) {
  useTextLocale();
  const { record } = playback;
  const view = otherWorldsView(playback, record.home === playerClub ? 0 : 1);
  if (!view) return null;
  const { counts, real, scores } = view;
  const common = scores[0]!;
  return (
    <Panel title={sourceMessage('otherWorlds.title')}>
      <div className={`${s.panelBody} ${o.body}`} data-testid="other-worlds">
        {/* Extra time may have changed the result just seen, so what is compared comes first. */}
        {localizeValue(record.regulation && <p>{richMessage('otherWorlds.regulation')}</p>)}
        <p className={o.verdict}>{richMessage(view.verdict)}</p>
        <div className={o.bar} aria-hidden="true">
          {OUTCOMES.map(([outcome]) => (
            <span key={outcome} data-outcome={outcome} style={{ flexGrow: counts[outcome] }} />
          ))}
        </div>
        <dl className={o.counts}>
          {OUTCOMES.map(([outcome, label]) => (
            <div key={outcome} data-outcome={outcome}>
              <dt>{displayMessage(label)}</dt>
              <dd>{number(counts[outcome])}</dd>
            </div>
          ))}
        </dl>
        <p>
          {richMessage(real.count ? 'otherWorlds.real' : 'otherWorlds.never', {
            score: <Score {...real} />,
            count: number(real.count),
          })}
        </p>
        <details data-ui="disclosure" className={o.common}>
          <summary>
            {richMessage('otherWorlds.common', {
              score: <Score {...common} />,
              count: number(common.count),
            })}
          </summary>
          <p className={s.muted}>{richMessage('otherWorlds.note')}</p>
          <ol className={o.scores}>
            {scores.map((row) => (
              <li key={`${row.own}-${row.other}`} data-real={row.real || undefined}>
                <Score own={row.own} other={row.other} />
                <span>{row.real ? displayMessage('otherWorlds.ours') : null}</span>
                <b>{number(row.count)}</b>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </Panel>
  );
}
