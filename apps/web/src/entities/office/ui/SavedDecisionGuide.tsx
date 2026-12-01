import { useContext } from 'react';
import { DialogContextNote } from '../../../shared/ui/Dialog';
import type { BudgetResponsibility, World } from '../../../../../../packages/contracts/src/types';
import {
  decisionGuide,
  decisionGuideTitle,
  requestOf,
  RESPONSIBILITY_NAMES,
} from '../../../../../../packages/engine/src/delegation-info';
import { isDelegated } from '../../../../../../packages/engine/src/responsibilities';
import { useTextLocale, localizeValue } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { openStrategyBoard } from '../../../shared/routing/state';
import { delegationArea } from '../lib/clubControls';
import s from './StrategyRequest.module.css';

/** Read the strategy in force beside the work it guides, without changing the decision. */
export function SavedDecisionGuide({
  w,
  responsibility,
  linked = false,
}: {
  w: World;
  responsibility: BudgetResponsibility;
  linked?: boolean;
}) {
  useTextLocale();
  const inForm = useContext(DialogContextNote) !== undefined;
  if (isDelegated(w, responsibility)) return null;
  const level = requestOf(w, responsibility);
  const area = delegationArea(responsibility);
  const title = decisionGuideTitle(responsibility, level);
  return (
    <div className={s.guide} data-surface="inset" data-strategy-guide={responsibility}>
      <strong>{localizeValue(title)}</strong>
      <p>{localizeValue(decisionGuide(responsibility, level))}</p>
      {linked && !inForm && area && (
        <button
          type="button"
          data-ui="link"
          onClick={() => openStrategyBoard(area, `request:${responsibility}`)}
        >
          {richMessage('office.strategy.open', { setting: RESPONSIBILITY_NAMES[responsibility] })}
        </button>
      )}
    </div>
  );
}
