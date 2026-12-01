import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useEffect, useState } from 'react';
import type {
  BudgetResponsibility,
  SpendRequest,
  World,
} from '../../../../../../packages/contracts/src/types';
import {
  decisionGuide,
  decisionGuideTitle,
  requestLabel,
  requestOf,
  RESPONSIBILITY_NAMES,
  SPEND_REQUESTS,
  TEMPERAMENT_INFO,
} from '../../../../../../packages/engine/src/delegation-info';
import type { GameClient } from '../../../runtime/client';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import { InvestmentSlider, useClubSettingAction } from './ClubSettingControl';
import { PlanPreview } from './DelegationPlan';
import { isDelegated } from '../../../../../../packages/engine/src/responsibilities';
import s from './StrategyRequest.module.css';

/** A saved guideline in direct mode or an instruction interpreted by the director when delegated. */
export function StrategyRequest({
  w,
  client,
  responsibility,
}: {
  w: World;
  client: GameClient;
  responsibility: BudgetResponsibility;
}) {
  useTextLocale();
  const current = requestOf(w, responsibility);
  const [draft, setDraft] = useState<SpendRequest>(current);
  const delegated = isDelegated(w, responsibility);
  useEffect(() => setDraft(current), [current, delegated, responsibility, w.id]);
  const action = useClubSettingAction(client);
  const office = useOfficeRead(w);
  if (delegated && !office) return null;
  const plan = delegated ? office?.delegation[responsibility].previews[draft - 1] : undefined;
  const temperament = plan && TEMPERAMENT_INFO[plan.delegate.temperament];
  const label = delegated
    ? displayMessage(
        responsibility === 'sales' ? 'delegation.request.labelSales' : 'delegation.request.label',
      )
    : displayMessage(
        responsibility === 'sales' ? 'office.strategy.salesGuide' : 'office.strategy.spendingGuide',
      );
  return (
    <section
      className={s.request}
      data-surface="sheet"
      data-control={`request:${responsibility}`}
      aria-label={localizeValue(RESPONSIBILITY_NAMES[responsibility])}
      data-testid={`delegation-request-${responsibility}`}
    >
      <header className={s.head}>
        <h4>
          {localizeValue(RESPONSIBILITY_NAMES[responsibility])} · {localizeValue(label)}
        </h4>
        <small>
          {richMessage('copy.InvestmentTotals.4cc8a528aa', {
            p0: requestLabel(responsibility, current),
          })}
        </small>
      </header>
      <InvestmentSlider
        label={localizeValue(label)}
        options={SPEND_REQUESTS.map((level) => ({
          value: level,
          name: requestLabel(responsibility, level),
        }))}
        value={draft}
        disabled={action.blocked}
        onChange={setDraft}
      />
      <div className={s.judgement} data-surface="inset">
        {plan && temperament ? (
          <>
            <p className={s.person}>
              <b>
                {richMessage('delegation.request.person', {
                  post: plan.delegate.postLabel,
                  name: plan.delegate.name,
                  temperament: temperament.label,
                })}
              </b>
              <small>{localizeValue(temperament.summary)}</small>
            </p>
            <PlanPreview w={w} plan={plan} />
          </>
        ) : (
          <p>{localizeValue(decisionGuide(responsibility, draft))}</p>
        )}
      </div>
      <footer className={s.footer}>
        {delegated && <small>{richMessage('delegation.request.note')}</small>}
        <button
          type="button"
          data-ui="primary"
          disabled={action.blocked || draft === current}
          onClick={() =>
            void action.apply(
              { type: 'delegation-request', responsibility, level: draft },
              delegated
                ? sourceMessage('delegation.request.sent', {
                    area: RESPONSIBILITY_NAMES[responsibility],
                    request: requestLabel(responsibility, draft),
                  })
                : decisionGuideTitle(responsibility, draft),
            )
          }
        >
          {localizeValue(
            action.busy
              ? sourceMessage('copy.ClubSettingControl.304d48a5d2')
              : sourceMessage(
                  delegated ? 'delegation.request.send' : 'copy.ClubSettingControl.120e27aa88',
                ),
          )}
        </button>
      </footer>
      {localizeValue(action.error && <p role="alert">{localizeValue(action.error)}</p>)}
      {localizeValue(
        action.message && (
          <p role="status" className={s.message}>
            {localizeValue(action.message)}
          </p>
        ),
      )}
    </section>
  );
}
