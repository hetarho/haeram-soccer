import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import type { PolicyKey, PolicyLevel, World } from '../../../../../../packages/contracts/src/types';
import { buildPreset, buildOf } from '../../../../../../packages/engine/src/build';
import {
  DEFAULT_REQUEST,
  delegateOf,
  requestLabel,
  requestOf,
  RESPONSIBILITY_NAMES,
} from '../../../../../../packages/engine/src/delegation-info';
import { DIRECTION_DEFAULT, directionOf } from '../../../../../../packages/engine/src/direction';
import { roundShare } from '../../../../../../packages/engine/src/finance-read';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import {
  POLICY_DEFAULTS,
  POLICY_INFO,
  policyEffects,
  policyOf,
} from '../../../../../../packages/engine/src/policy';
import {
  isDelegated,
  RESPONSIBILITY_KEYS,
} from '../../../../../../packages/engine/src/responsibilities';
import {
  AREA_DELEGATIONS,
  AREA_DIRECTIONS,
  BuildSetting,
  DeskStats,
  DirectionSetting,
  InvestmentSlider,
  OwnerFunds,
  StrategyRequest,
  PASSIVE_BUILDS,
  PASSIVE_POLICIES,
  settingLock,
  TicketSetting,
  useClubSettingAction,
} from '../../../entities/office';
import { number, percent } from '../../../presentation/format';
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
import { PixelIcon } from '../../../shared/ui/PixelIcon';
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
  const policy = policyOf(w);
  return [
    ...PASSIVE_POLICIES[area].map((key) => ({
      ...rowInForce(w, key),
      control: `policy:${key}`,
      changed: policy[key] !== POLICY_DEFAULTS[key],
      owner: settingLock(w, { policy: key }),
    })),
    ...AREA_DIRECTIONS[area].map((key) => ({
      ...rowInForce(w, key),
      control: `direction:${key}`,
      changed: directionOf(w, key) !== DIRECTION_DEFAULT[key],
      owner: settingLock(w, { direction: key }),
    })),
    ...PASSIVE_BUILDS[area].map((slot) => ({
      ...rowInForce(w, slot),
      control: `build:${slot}`,
      changed: !!w.build?.[slot],
      owner: undefined,
    })),
    ...(area === 'stadium'
      ? [{ ...rowInForce(w, 'ticket'), control: 'ticket', owner: undefined, changed: true }]
      : []),
  ];
}

// Choose a distinctive applied choice to read on the topic button. A saved request also
// distinguishes a topic when its ordinary settings still match their defaults.
function topicPriority(w: World, area: InvestmentArea) {
  const choices = strategyChoices(w, area);
  const active = choices.find((choice) => choice.changed);
  if (active) return active;
  for (const key of AREA_DELEGATIONS[area]) {
    const request = requestOf(w, key);
    if (request !== DEFAULT_REQUEST)
      return { label: RESPONSIBILITY_NAMES[key], value: requestLabel(key, request) };
  }
  return choices[0];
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
  useEffect(() => {
    if (!linked || history.state?.strategyAreaFocus?.world !== w.id) return;
    const { id } = history.state.strategyAreaFocus;
    const frame = requestAnimationFrame(() => {
      const source = document.getElementById(id);
      if (source) {
        source.focus({ preventScroll: true });
        source.scrollIntoView({ block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [linked, area, w.id]);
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
                id={`strategy-fact-${control}`}
                onClick={(event) => {
                  history.replaceState(
                    {
                      ...history.state,
                      strategyAreaFocus: { world: w.id, id: event.currentTarget.id },
                    },
                    '',
                  );
                  openStrategyBoard(area, control);
                }}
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
            <dt>
              {linked ? (
                <button
                  type="button"
                  data-ui="link"
                  onClick={() => openStrategyBoard(area, `request:${key}`)}
                >
                  {richMessage('office.strategy.open', { setting: RESPONSIBILITY_NAMES[key] })}
                </button>
              ) : (
                localizeValue(RESPONSIBILITY_NAMES[key])
              )}
            </dt>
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
                {displayMessage('copy.InvestmentTotals.4cc8a528aa', {
                  p0: requestLabel(key, requestOf(w, key)),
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
  useTextLocale();
  return (
    <>
      {AREA_DELEGATIONS[area].map((key) => (
        <StrategyRequest key={key} responsibility={key} w={w} client={client} />
      ))}
      {PASSIVE_POLICIES[area].map((key) => (
        <BudgetSetting key={key} w={w} client={client} policyKey={key} office={office} />
      ))}
      {AREA_DIRECTIONS[area].length > 0 && (
        <Card
          surface="sheet"
          className={s.panel}
          title={displayMessage('delegation.rules.title')}
          meta={displayMessage('delegation.rules.meta')}
        >
          {AREA_DIRECTIONS[area].map((key) => (
            <DirectionSetting key={key} w={w} client={client} directionKey={key} />
          ))}
        </Card>
      )}
      {PASSIVE_BUILDS[area].length > 0 && (
        <Card
          surface="sheet"
          className={s.panel}
          title={displayMessage('copy.InvestmentView.2155a52da0')}
        >
          {PASSIVE_BUILDS[area].map((slot) => (
            <BuildSetting key={slot} w={w} client={client} slot={slot} />
          ))}
        </Card>
      )}
      {area === 'stadium' && (
        <Card
          surface="sheet"
          className={s.panel}
          title={displayMessage('copy.InvestmentView.e2b01b5f19')}
        >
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
  const groups = w.owner
    ? [...GROUPS, { id: 'owner' as const, title: sourceMessage('owner.money.title') }]
    : GROUPS;
  const selectedTopic = groups.find(({ id }) => id === group);
  const delegatedCount = RESPONSIBILITY_KEYS.filter((key) => isDelegated(w, key)).length;
  const preset = buildPreset(buildOf(w));
  const office = useOfficeRead(w);
  const running = useStoppedRead('running');
  const ready = group === 'owner' || !!office;
  const board = useRef<HTMLDivElement>(null);
  const focusedAddress = useRef<string | undefined>(undefined);
  const effects = useRef<HTMLElement>(null);
  const openedTopic = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!group) {
      focusedAddress.current = undefined;
      const previous = openedTopic.current;
      openedTopic.current = undefined;
      if (!previous || history.state?.strategyFactor) return;
      const frame = requestAnimationFrame(() => {
        const button = document.getElementById(`strategy-group-${previous}`);
        button?.focus({ preventScroll: true });
        button?.scrollIntoView({ block: 'nearest' });
      });
      return () => cancelAnimationFrame(frame);
    }
    openedTopic.current = group;
    if (focusedAddress.current === search) return;
    const frame = requestAnimationFrame(() => {
      const panel = board.current?.querySelector<HTMLElement>(`#strategy-editor-${group}`);
      const target =
        control && panel && ready
          ? panel.querySelector<HTMLElement>(`[data-control="${CSS.escape(control)}"]`)
          : undefined;
      const element = target ?? panel;
      if (!element) return;
      if (target || !control || ready) focusedAddress.current = search;
      if (target) target.tabIndex = -1;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: target ? 'center' : 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [group, control, ready, search]);

  return (
    <div ref={board} className={s.strategyBoard} data-testid="strategy-board">
      <header className={s.boardHeader}>
        <div>
          <h2>{displayMessage('office.strategy.title')}</h2>
          {preset && <p>{displayMessage('office.strategy.cardPreset', { name: preset.label })}</p>}
          <dl className={s.boardResponsibility}>
            <div>
              <dt>{displayMessage('delegation.badge.direct')}</dt>
              <dd>{number(RESPONSIBILITY_KEYS.length - delegatedCount)}</dd>
            </div>
            <div>
              <dt>{displayMessage('delegation.badge.delegated')}</dt>
              <dd>{number(delegatedCount)}</dd>
            </div>
          </dl>
        </div>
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
        {groups.map(({ id, title }) => {
          const selected = group === id;
          const priority =
            id === 'owner'
              ? w.owner!.stake === 0 && w.owner!.dividendShare > 0
                ? {
                    label: sourceMessage('copy.influences.9ecab69458'),
                    value: percent(w.owner!.dividendShare, 100),
                  }
                : {
                    label: sourceMessage('copy.influences.db4838080d'),
                    value: percent(w.owner!.stake, 100),
                  }
              : topicPriority(w, id);
          const responsibilities = id === 'owner' ? [] : AREA_DELEGATIONS[id];
          const authority = [
            ...new Set(
              responsibilities.map((key) =>
                displayMessage(
                  isDelegated(w, key) ? 'delegation.badge.delegated' : 'delegation.badge.direct',
                ),
              ),
            ),
          ].join(' · ');
          return (
            <h3 key={id} className={s.strategyGroup}>
              <button
                id={`strategy-group-${id}`}
                type="button"
                data-ui={selected ? 'primary' : 'secondary'}
                aria-expanded={selected}
                aria-controls={selected ? `strategy-editor-${id}` : undefined}
                onClick={() => openStrategyBoard(selected ? undefined : id)}
              >
                <span className={s.topicHead}>
                  <strong>{localizeValue(title)}</strong>
                  <PixelIcon name={selected ? 'chevronDown' : 'chevronRight'} size={16} />
                </span>
                {authority && <span className={s.topicAuthority}>{localizeValue(authority)}</span>}
                {priority && (
                  <span className={s.topicValue}>
                    <small>{localizeValue(priority.label)}</small>
                    <b>{localizeValue(priority.value)}</b>
                  </span>
                )}
              </button>
            </h3>
          );
        })}
      </div>
      {selectedTopic && (
        <section
          id={`strategy-editor-${selectedTopic.id}`}
          aria-labelledby={`strategy-title-${selectedTopic.id}`}
          className={s.details}
          tabIndex={-1}
        >
          <header className={s.topicTitle}>
            <h3 id={`strategy-title-${selectedTopic.id}`}>{localizeValue(selectedTopic.title)}</h3>
            <button data-ui="link" type="button" onClick={() => openStrategyBoard()}>
              {displayMessage('copy.ClubListing.f9a249aaf3')}
            </button>
          </header>
          {selectedTopic.id === 'owner' ? (
            <OwnerFunds key={w.id} client={client} strategy />
          ) : (
            <>
              <StrategyFacts w={w} area={selectedTopic.id} />
              <RunningDimmer>
                {office ? (
                  <StrategyEditors area={selectedTopic.id} client={client} office={office} w={w} />
                ) : (
                  !running && (
                    <p role="status">{displayMessage('copy.InvestmentView.d6008342de')}</p>
                  )
                )}
              </RunningDimmer>
            </>
          )}
        </section>
      )}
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
