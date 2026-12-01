import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import type { PolicyKey, PolicyLevel, World } from '../../../../../../packages/contracts/src/types';
import { buildLabel, buildOf } from '../../../../../../packages/engine/src/build';
import {
  delegateOf,
  requestLabel,
  requestOf,
  RESPONSIBILITY_NAMES,
} from '../../../../../../packages/engine/src/delegation-info';
import { roundShare } from '../../../../../../packages/engine/src/finance-read';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import { POLICY_INFO, policyEffects, policyOf } from '../../../../../../packages/engine/src/policy';
import { isDelegated } from '../../../../../../packages/engine/src/responsibilities';
import {
  AREA_DELEGATIONS,
  AREA_DIRECTIONS,
  BuildSetting,
  DeskStats,
  DirectionSetting,
  InvestmentSlider,
  PASSIVE_BUILDS,
  PASSIVE_POLICIES,
  settingLock,
  TicketSetting,
  useClubSettingAction,
} from '../../../entities/office';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import type { OfficeRead } from '../../../runtime/officeRead';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import { useStoppedRead } from '../../../shared/lib/useStoppedRead';
import { rowInForce } from '../../../shared/routing/areas';
import { INVESTMENT_AREAS, type InvestmentArea } from '../../../shared/routing/investmentAreas';
import { openStrategyBoard, strategySelection } from '../../../shared/routing/state';
import { Card } from '../../../shared/ui/Card';
import { Money } from '../../../shared/ui/Money';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';
import s from '../../../shared/ui/styles/InvestmentView.module.css';
import { OfficeEffects } from './OfficeEffects';

function Amount({ w, value }: { w: World; value: string | bigint }) {
  return <Money value={value} code={clubOf(w).country} year={w.year} />;
}
function BudgetSetting({
  w,
  client,
  policyKey,
  office,
}: {
  w: World;
  client: GameClient;
  policyKey: PolicyKey;
  office: OfficeRead;
}) {
  useTextLocale();
  const policy = policyOf(w);
  const current = policy[policyKey];
  const [selected, setSelected] = useState<PolicyLevel>(current);
  useEffect(() => setSelected(current), [current]);
  const action = useClubSettingAction(client);
  const lock = settingLock(w, { policy: policyKey });
  const level = lock ? current : selected;
  const info = POLICY_INFO[policyKey];
  const option = info.levels.find((one) => one.level === level)!;
  const effects = policyEffects({ ...policy, [policyKey]: level });
  const preview = office.policyCosts[policyKey][level]!;
  const base = office.policyCosts[policyKey][1]!;
  const annual =
    policyKey === 'support'
      ? preview.expenses
      : policyKey === 'academy'
        ? preview.academy
        : policyKey === 'recruitment' || policyKey === 'tour'
          ? undefined
          : (BigInt(preview.annual) - BigInt(base.annual)).toString();
  return (
    <Card
      surface="sheet"
      title={localizeValue(info.label)}
      meta={
        policyKey === 'tour'
          ? sourceMessage('copy.InvestmentView.bd55bc0e4f')
          : sourceMessage('copy.InvestmentView.09710fcbef')
      }
      className={s.panel}
      aria-label={localizeValue(info.label)}
      data-control={`policy:${policyKey}`}
      data-locked={lock ? '' : undefined}
    >
      <p className={s.note}>
        {richMessage('copy.InvestmentTotals.4cc8a528aa', {
          p0: info.levels.find((level) => level.level === current)!.name,
        })}
      </p>
      <InvestmentSlider
        label={displayMessage('copy.InvestmentView.8740e5b543', { p0: info.label })}
        options={info.levels.map((one) => ({ value: one.level, name: one.name }))}
        value={level}
        disabled={action.blocked || !!lock}
        onChange={setSelected}
      />
      <div className={s.selection} data-surface="inset">
        {localizeValue(
          policyKey === 'support' ? (
            <dl className={s.supportFacts}>
              <div>
                <dt>{richMessage('copy.InvestmentTotals.d9eefc91be')}</dt>
                <dd>
                  <Amount w={w} value={preview.expenses} />
                </dd>
              </div>
              <div>
                <dt>{richMessage('copy.InvestmentTotals.4d46fe50b9')}</dt>
                <dd>
                  {localizeValue(effects.goodwill > 0 ? '+' : '')}
                  {localizeValue(effects.goodwill)}%
                </dd>
              </div>
              <div>
                <dt>{richMessage('copy.InvestmentTotals.f5d5d839bb')}</dt>
                <dd>×{localizeValue(effects.developmentMultiplier)}</dd>
              </div>
              <div>
                <dt>{richMessage('copy.InvestmentTotals.2aa2ff71ea')}</dt>
                <dd>
                  {localizeValue(effects.recoveryBonus > 0 ? '+' : '')}
                  {localizeValue(effects.recoveryBonus)}
                </dd>
              </div>
            </dl>
          ) : (
            <>
              <b>{localizeValue(option.name)}</b>
              <p>{localizeValue(option.summary)}</p>
              {localizeValue(
                annual !== undefined && (
                  <DeskStats
                    label={displayMessage('copy.InvestmentView.767f615ef4', { p0: info.label })}
                    stats={[
                      {
                        label: sourceMessage('copy.InvestmentView.0cdfeb52d0'),
                        value: <Amount w={w} value={annual} />,
                      },
                      {
                        label: sourceMessage('copy.InvestmentView.131f0bd98f'),
                        value: (
                          <Amount
                            w={w}
                            value={roundShare(annual, w.round >= 46 ? 0 : w.round + 1)}
                          />
                        ),
                      },
                      {
                        label: sourceMessage('copy.InvestmentView.d0bc06a2f8'),
                        value: <Amount w={w} value={preview.annual} />,
                      },
                    ]}
                  />
                ),
              )}
            </>
          ),
        )}
      </div>
      {localizeValue(
        lock ? (
          <p className={s.locked}>
            <span data-ui="badge" data-compact="">
              {richMessage('delegation.badge.delegated')}
            </span>
            <span>{localizeValue(lock)}</span>
          </p>
        ) : (
          <div className={s.apply}>
            <p className={s.note}>
              {localizeValue(
                policyKey === 'recruitment'
                  ? sourceMessage('copy.InvestmentView.3e9d654214')
                  : policyKey === 'support'
                    ? sourceMessage('copy.InvestmentView.a480936d6c')
                    : policyKey === 'tour'
                      ? sourceMessage('copy.InvestmentView.afb698d0e3')
                      : sourceMessage('copy.InvestmentView.fc0aadef44'),
              )}
            </p>
            <button
              type="button"
              data-ui="primary"
              disabled={action.blocked || selected === current}
              onClick={() =>
                void action.apply(
                  { type: 'club-policy', key: policyKey, level: selected },
                  sourceMessage('copy.InvestmentView.3d07a90bf0', { p0: info.label }),
                )
              }
            >
              {localizeValue(
                action.busy
                  ? sourceMessage('copy.ClubSettingControl.304d48a5d2')
                  : policyKey === 'tour'
                    ? sourceMessage('copy.InvestmentView.5ce3a5c330')
                    : sourceMessage('copy.InvestmentView.235d04c236'),
              )}
            </button>
          </div>
        ),
      )}
      {localizeValue(action.error && <p role="alert">{localizeValue(action.error)}</p>)}
      {localizeValue(
        action.message && (
          <p role="status" className={s.note}>
            {localizeValue(action.message)}
          </p>
        ),
      )}
    </Card>
  );
}

const GROUPS = INVESTMENT_AREAS.filter(({ id }) => id !== 'identity');

function strategyChoices(w: World, area: InvestmentArea) {
  return [
    ...PASSIVE_POLICIES[area].map((key) => ({
      ...rowInForce(w, key),
      control: `policy:${key}`,
      owner: settingLock(w, { policy: key }),
    })),
    ...AREA_DIRECTIONS[area].map((key) => ({
      ...rowInForce(w, key),
      control: `direction:${key}`,
      owner: settingLock(w, { direction: key }),
    })),
    ...PASSIVE_BUILDS[area].map((slot) => ({
      ...rowInForce(w, slot),
      control: `build:${slot}`,
      owner: undefined,
    })),
    ...(area === 'stadium'
      ? [{ ...rowInForce(w, 'ticket'), control: 'ticket', owner: undefined }]
      : []),
  ];
}

/** The same applied club choices read in the office and in their investment area. */
export function StrategyFacts({
  w,
  area,
  linked = false,
}: {
  w: World;
  area: InvestmentArea;
  linked?: boolean;
}) {
  useTextLocale();
  const choices = strategyChoices(w, area);
  if (!choices.length) return null;
  const director = delegateOf(w);
  return (
    <dl className={s.strategyFacts}>
      {choices.map(({ control, label, value, owner }) => (
        <div key={control} data-strategy-fact={control}>
          <dt>
            {linked ? (
              <button
                type="button"
                data-ui="link"
                aria-label={displayMessage('office.strategy.open', { setting: label })}
                onClick={() => openStrategyBoard(area, control)}
              >
                {localizeValue(label)}
              </button>
            ) : (
              localizeValue(label)
            )}
          </dt>
          <dd>
            <b>{localizeValue(value)}</b>
            {owner && <small>{localizeValue(owner)}</small>}
          </dd>
        </div>
      ))}
      {AREA_DELEGATIONS[area].map((key) => {
        const delegated = isDelegated(w, key);
        return (
          <div key={key} data-strategy-responsibility={key}>
            <dt>{localizeValue(RESPONSIBILITY_NAMES[key])}</dt>
            <dd>
              <b>
                {displayMessage(
                  delegated ? 'delegation.badge.delegated' : 'delegation.badge.direct',
                )}
              </b>
              {delegated && (
                <small>
                  {displayMessage('delegation.locked', {
                    post: director.postLabel,
                    name: director.name,
                  })}
                </small>
              )}
              <small>
                {displayMessage('delegation.request.current', {
                  request: requestLabel(key, requestOf(w, key)),
                })}
              </small>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function StrategyEditors({
  area,
  client,
  office,
  w,
}: {
  area: InvestmentArea;
  client: GameClient;
  office: OfficeRead;
  w: World;
}) {
  return (
    <>
      {PASSIVE_POLICIES[area].map((key) => (
        <BudgetSetting key={key} w={w} client={client} policyKey={key} office={office} />
      ))}
      {AREA_DIRECTIONS[area].length > 0 && (
        <Card surface="sheet" className={s.panel}>
          {AREA_DIRECTIONS[area].map((key) => (
            <DirectionSetting key={key} w={w} client={client} directionKey={key} />
          ))}
        </Card>
      )}
      {PASSIVE_BUILDS[area].length > 0 && (
        <Card surface="sheet" className={s.panel}>
          {PASSIVE_BUILDS[area].map((slot) => (
            <BuildSetting key={slot} w={w} client={client} slot={slot} />
          ))}
        </Card>
      )}
      {area === 'stadium' && (
        <Card surface="sheet" className={s.panel}>
          <TicketSetting w={w} client={client} />
        </Card>
      )}
    </>
  );
}

function subscribeAddress(change: () => void) {
  window.addEventListener('popstate', change);
  window.addEventListener('tasknavigate', change);
  return () => {
    window.removeEventListener('popstate', change);
    window.removeEventListener('tasknavigate', change);
  };
}

export function StrategyBoard({ w, client }: { w: World; client: GameClient }) {
  useTextLocale();
  const search = useSyncExternalStore(
    subscribeAddress,
    () => location.search,
    () => '',
  );
  const { group, control } = strategySelection(search);
  const office = useOfficeRead(w);
  const running = useStoppedRead('running');
  const ready = !!office;
  const board = useRef<HTMLDivElement>(null);
  const focusedAddress = useRef<string | undefined>(undefined);
  const effects = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!group) {
      focusedAddress.current = undefined;
      return;
    }
    if (focusedAddress.current === search) return;
    const frame = requestAnimationFrame(() => {
      const panel = board.current?.querySelector<HTMLElement>(`#strategy-editor-${group}`);
      const target =
        control && panel && ready
          ? panel.querySelector<HTMLElement>(`[data-control="${CSS.escape(control)}"]`)
          : undefined;
      const element =
        target ?? board.current?.querySelector<HTMLElement>(`#strategy-group-${group}`);
      if (!element) return;
      if (target || !control || ready) focusedAddress.current = search;
      if (target) target.tabIndex = -1;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: target ? 'center' : 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [group, control, ready, search]);

  return (
    <div ref={board} className={s.strategyBoard} data-testid="strategy-board">
      <header className={s.title}>
        <h2>{displayMessage('office.strategy.title')}</h2>
        <p>{displayMessage('copy.DirectionFacts.4c534c68df', { p0: buildLabel(buildOf(w)) })}</p>
        <button
          type="button"
          data-ui="link"
          onClick={() => {
            effects.current?.focus({ preventScroll: true });
            effects.current?.scrollIntoView({ block: 'start' });
          }}
        >
          {displayMessage('office.area.all')}
        </button>
      </header>
      <div className={s.strategyGroups}>
        {GROUPS.map(({ id, title }) => {
          const selected = group === id;
          return (
            <div key={id} className={s.strategyGroup} data-selected={selected || undefined}>
              <h3>
                <button
                  id={`strategy-group-${id}`}
                  type="button"
                  data-ui={selected ? 'secondary' : 'link'}
                  aria-expanded={selected}
                  aria-controls={selected ? `strategy-editor-${id}` : undefined}
                  onClick={() => {
                    if (selected) openStrategyBoard();
                    else openStrategyBoard(id);
                  }}
                >
                  {localizeValue(title)}
                </button>
              </h3>
              <StrategyFacts w={w} area={id} />
              {selected && (
                <div
                  id={`strategy-editor-${id}`}
                  role="region"
                  aria-labelledby={`strategy-group-${id}`}
                  className={s.details}
                >
                  <RunningDimmer>
                    {office ? (
                      <StrategyEditors area={id} client={client} office={office} w={w} />
                    ) : (
                      !running && (
                        <p role="status">{displayMessage('copy.InvestmentView.d6008342de')}</p>
                      )
                    )}
                  </RunningDimmer>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <section
        ref={effects}
        tabIndex={-1}
        aria-label={displayMessage('office.strategy.effects')}
        className={s.details}
      >
        <header className={s.title}>
          <h3>{displayMessage('office.strategy.effects')}</h3>
          {office && <p>{displayMessage('office.effects.lead')}</p>}
        </header>
        <RunningDimmer>{!running && <OfficeEffects w={w} />}</RunningDimmer>
      </section>
    </div>
  );
}
