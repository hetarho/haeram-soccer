import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  message as sourceMessage,
  type SourceMessageId,
} from '../../../../../../packages/contracts/src/messages';
import type {
  Command,
  DirectionKey,
  PolicyKey,
  PolicyLevel,
  SpendRequest,
  World,
} from '../../../../../../packages/contracts/src/types';
import { BUILD_SLOT_INFO, buildPreset, buildOf } from '../../../../../../packages/engine/src/build';
import {
  decisionGuide,
  decisionGuideTitle,
  delegateOf,
  requestLabel,
  requestOf,
  RESPONSIBILITY_NAMES,
  settingDelegate,
  settingPerson,
  SPEND_REQUESTS,
} from '../../../../../../packages/engine/src/delegation-info';
import {
  DIRECTION_DEFAULT,
  DIRECTION_INFO,
  directionOf,
} from '../../../../../../packages/engine/src/direction';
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
  settingsOf,
} from '../../../../../../packages/engine/src/responsibilities';
import { TOP_TICKET, topTicketSummary } from '../../../../../../packages/engine/src/tickets';
import { takeBackPreferences } from '../../../adapters/progressionPreferences';
import {
  AREA_DELEGATIONS,
  AREA_DIRECTIONS,
  buildChoices,
  BuildSetting,
  DeskStats,
  directionChoices,
  DirectionSetting,
  directionSteps,
  effectsSummary,
  InvestmentSlider,
  OwnerFunds,
  StrategyRequest,
  PASSIVE_BUILDS,
  PASSIVE_POLICIES,
  responseLine,
  salePreview,
  SettingRadioGroup,
  settingLock,
  TicketSetting,
  useClubSettingAction,
} from '../../../entities/office';
import { decimal, number, percent, signed } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import type { OfficeRead } from '../../../runtime/officeRead';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import { useStoppedRead } from '../../../shared/lib/useStoppedRead';
import { rowInForce } from '../../../shared/routing/areas';
import { INVESTMENT_AREAS, type InvestmentArea } from '../../../shared/routing/investmentAreas';
import { TICKET_LEVELS } from '../../../shared/routing/ticketLevels';
import { openStrategyBoard, strategySelection } from '../../../shared/routing/state';
import { Card } from '../../../shared/ui/Card';
import { Dialog } from '../../../shared/ui/Dialog';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { Money } from '../../../shared/ui/Money';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';
import s from '../../../shared/ui/styles/InvestmentView.module.css';
import { boardChange, type BoardChange, type BoardRow } from '../lib/boardChange';
import { spendingRound, stepCostChange, stepFigures, type StepFigures } from '../lib/stepCost';
import { AREA_FACILITY, FacilityCardValue, FacilityUpgrade } from './FacilityWork';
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
  const figures = stepFigures(office.policyCosts, policyKey, level, spendingRound(w));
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
              <SupportEffects effects={effects} />
            </dl>
          ) : (
            <>
              <b>{localizeValue(option.name)}</b>
              <p>{localizeValue(option.summary)}</p>
              {localizeValue(
                figures?.perRound !== undefined && (
                  <DeskStats
                    label={displayMessage('copy.InvestmentView.767f615ef4', { p0: info.label })}
                    stats={[
                      {
                        label: sourceMessage('copy.InvestmentView.0cdfeb52d0'),
                        value: <Amount w={w} value={figures.annual} />,
                      },
                      {
                        label: sourceMessage('copy.InvestmentView.131f0bd98f'),
                        value: <Amount w={w} value={figures.perRound} />,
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

/** What a 선수단 투자 level does, as its editor lists it under its running costs. */
function SupportEffects({ effects }: { effects: ReturnType<typeof policyEffects> }) {
  useTextLocale();
  const multiplier = effects.developmentMultiplier;
  return (
    <>
      <div>
        <dt>{richMessage('copy.InvestmentTotals.4d46fe50b9')}</dt>
        <dd>{signed(effects.goodwill)}%</dd>
      </div>
      <div>
        <dt>{richMessage('copy.InvestmentTotals.f5d5d839bb')}</dt>
        <dd>
          ×
          {decimal(
            multiplier,
            Number.isInteger(multiplier) ? 0 : Number.isInteger(multiplier * 10) ? 1 : 2,
          )}
        </dd>
      </div>
      <div>
        <dt>{richMessage('copy.InvestmentTotals.2aa2ff71ea')}</dt>
        <dd>{signed(effects.recoveryBonus)}</dd>
      </div>
    </>
  );
}

const GROUPS = INVESTMENT_AREAS.filter(({ id }) => id !== 'identity');

/** The board's groups: the owner-finance group exists only in a career with an owner (→WEB-114). */
export function strategyGroups(w: Pick<World, 'owner'>) {
  return w.owner
    ? [...GROUPS, { id: 'owner' as const, title: sourceMessage('owner.money.title') }]
    : GROUPS;
}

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

/** Who decides a responsibility: the owner's own choices in accent, delegated ones dashed gold. */
function AuthorityChip({ delegated, count }: { delegated: boolean; count?: number }) {
  useTextLocale();
  return (
    <span className={s.authority} data-authority={delegated ? 'delegated' : 'direct'}>
      <PixelIcon name={delegated ? 'people' : 'check'} size={12} />
      {displayMessage(delegated ? 'delegation.badge.delegated' : 'delegation.badge.direct')}
      {count !== undefined && <b>{number(count)}</b>}
    </span>
  );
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
  // Back from the board refocuses what opened it on this page: an applied choice's link or the
  // page's 구단주 사무실로 › (OfficeLink), so it runs before any rows are known.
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
  const linkedLabel = (control: string, label: string) => {
    return linked ? (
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
    );
  };

  return (
    <dl className={s.strategyFacts}>
      {choices.map(({ control, label, value, owner }) => (
        <div key={control} data-strategy-fact={control}>
          <dt>{linkedLabel(control, label)}</dt>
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
            <dt>{linkedLabel(`request:${key}`, RESPONSIBILITY_NAMES[key])}</dt>
            <dd>
              <AuthorityChip delegated={delegated} />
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
  const facility = AREA_FACILITY[area];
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
      {/* The area's facility works and their continuation are set here alone (→WEB-116, ECON-43). */}
      {facility && <FacilityUpgrade w={w} client={client} part={facility} office={office} />}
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

type ControlValue = string | number;
/** One owner control as its topic card shows it: a row that opens just its slider or choices. */
interface CardControl {
  id: string;
  label: string;
  /** The control's own name for its slider, when it differs from the row's label. */
  detail?: string;
  /** Steps on one scale (a slider); otherwise named alternatives (choice buttons). */
  steps: boolean;
  options: readonly { value: ControlValue; name: string }[];
  value: ControlValue;
  /** Whether the owner or the delegated person decides this work (requests only). */
  delegated?: boolean;
  /** Who sets it while delegated. */
  lock?: string;
  /** While delegated, the work a change takes back from its person, and how (→WEB-116). */
  takeBack?: TakeBack;
  command: (value: ControlValue) => Command;
  success: (value: ControlValue, name: string) => string;
  /** What a drafted step does and costs against the applied one, as its topic editor says. */
  preview: (office: OfficeRead, draft: ControlValue) => StepPreview;
}
/** The popover's statement for a drafted step (→WEB-116); a cost only where the editor has one. */
interface StepPreview {
  words: ReactNode[];
  /** Effect figures the editor lists for the step (선수단 투자). */
  facts?: ReactNode;
  cost?: { change: StepFigures; annualLabel: SourceMessageId };
}

/**
 * A delegated dial or row's work: changing it takes that work back to the owner. In automatic mode
 * no work can be taken back (→WEB-120), so there is no command and the warning names manual mode.
 */
export interface TakeBack {
  area: string;
  post: string;
  name: string;
  command?: Command;
}
export function takeBackOf(
  w: World,
  setting: { policy: PolicyKey } | { direction: DirectionKey },
): TakeBack | undefined {
  const key = settingDelegate(w, setting);
  if (!key) return undefined;
  const person = settingPerson(w, setting);
  const settings = settingsOf(w);
  const work = { area: RESPONSIBILITY_NAMES[key], post: person.postLabel, name: person.name };
  if (settings.mode === 'automatic') return work;
  return {
    ...work,
    command: {
      type: 'settings',
      settings: {
        ...settings,
        responsibilities: { ...settings.responsibilities, [key]: 'direct' },
      },
    },
  };
}

/** Every control a topic holds, in the card's order: budgets, rules, tickets, cards, requests. */
function cardControls(w: World, area: InvestmentArea): CardControl[] {
  const policy = policyOf(w);
  const changed = (label: string) => (_: ControlValue, name: string) =>
    sourceMessage('copy.ClubSettingControl.a37d577f75', { p0: label, p1: name });
  const ticketLabel = sourceMessage('copy.ClubSettingControl.9cf728a837');
  return [
    ...PASSIVE_POLICIES[area].map((key): CardControl => {
      const info = POLICY_INFO[key];
      const support = key === 'support';
      return {
        id: `policy:${key}`,
        label: info.label,
        steps: true,
        options: info.levels.map((one) => ({ value: one.level, name: one.name })),
        value: policy[key],
        lock: settingLock(w, { policy: key }),
        takeBack: takeBackOf(w, { policy: key }),
        command: (level) => ({ type: 'club-policy', key, level: level as PolicyLevel }),
        success: () => sourceMessage('copy.InvestmentView.3d07a90bf0', { p0: info.label }),
        preview: (office, draft) => {
          const level = draft as PolicyLevel;
          const change = stepCostChange(
            office.policyCosts,
            key,
            policy[key],
            level,
            spendingRound(w),
          );
          return {
            // 선수단 투자's editor lists its effects instead of the step's words.
            words: support ? [] : [info.levels.find((one) => one.level === level)!.summary],
            facts: support && (
              <SupportEffects effects={policyEffects({ ...policy, [key]: level })} />
            ),
            cost: change && {
              change,
              annualLabel: support
                ? 'copy.InvestmentTotals.d9eefc91be'
                : 'copy.InvestmentView.0cdfeb52d0',
            },
          };
        },
      };
    }),
    ...AREA_DIRECTIONS[area].map((key): CardControl => ({
      id: `direction:${key}`,
      label: DIRECTION_INFO[key].label,
      steps: directionSteps(key),
      options: directionChoices(key).map((option) => ({ value: option.id, name: option.name })),
      value: directionOf(w, key),
      lock: settingLock(w, { direction: key }),
      takeBack: takeBackOf(w, { direction: key }),
      command: (choice) => ({ type: 'club-direction', key, choice: String(choice) }),
      success: changed(DIRECTION_INFO[key].label),
      preview: (_, choice) => ({
        words: [directionChoices(key).find((option) => option.id === choice)!.summary],
      }),
    })),
    ...(area === 'stadium'
      ? [
          {
            id: 'ticket',
            label: ticketLabel,
            steps: true,
            options: [
              ...(TICKET_LEVELS.some((option) => option.price === w.ticket)
                ? []
                : [{ value: w.ticket, name: sourceMessage('copy.ClubSettingControl.7b764778e0') }]),
              ...TICKET_LEVELS.map((option) => ({ value: option.price, name: option.name })),
            ],
            value: w.ticket,
            command: (price: ControlValue): Command => ({
              type: 'club-ticket',
              price: Number(price),
            }),
            success: changed(ticketLabel),
            // The step's summary alone: the gate forecast stays on the topic page.
            preview: (office: OfficeRead, price: ControlValue) => ({
              words: [
                price === TOP_TICKET
                  ? topTicketSummary(office.ticketGates[String(price)]!)
                  : (TICKET_LEVELS.find((option) => option.price === price)?.summary ??
                    sourceMessage('copy.ClubSettingControl.6c7b2b20c8')),
              ],
            }),
          } satisfies CardControl,
        ]
      : []),
    ...PASSIVE_BUILDS[area].map((slot): CardControl => ({
      id: `build:${slot}`,
      label: BUILD_SLOT_INFO[slot].label,
      steps: false,
      options: buildChoices(slot).map(({ value, name }) => ({ value, name })),
      value: w.build?.[slot] ?? 'standard',
      command: (choice) => ({ type: 'club-build', slot, choice: String(choice) }),
      success: changed(BUILD_SLOT_INFO[slot].label),
      preview: (_, choice) => ({
        words: [
          effectsSummary(buildChoices(slot).find((option) => option.value === choice)!.effects),
          ...(slot === 'market' ? [salePreview(String(choice))] : []),
        ],
      }),
    })),
    ...AREA_DELEGATIONS[area].map((key): CardControl => {
      const delegated = isDelegated(w, key);
      const sales = key === 'sales';
      return {
        id: `request:${key}`,
        label: RESPONSIBILITY_NAMES[key],
        detail: sourceMessage(
          delegated
            ? sales
              ? 'delegation.request.labelSales'
              : 'delegation.request.label'
            : sales
              ? 'office.strategy.salesGuide'
              : 'office.strategy.spendingGuide',
        ),
        steps: true,
        options: SPEND_REQUESTS.map((level) => ({ value: level, name: requestLabel(key, level) })),
        value: requestOf(w, key),
        delegated,
        command: (level) => ({
          type: 'delegation-request',
          responsibility: key,
          level: level as SpendRequest,
        }),
        success: (level) =>
          delegated
            ? sourceMessage('delegation.request.sent', {
                area: RESPONSIBILITY_NAMES[key],
                request: requestLabel(key, level as SpendRequest),
              })
            : decisionGuideTitle(key, level as SpendRequest),
        // The editor's words: the delegated person's answer to the request, or the saved guide.
        preview: (office, level) => {
          const plan = delegated
            ? office.delegation[key].previews[(level as SpendRequest) - 1]
            : undefined;
          return {
            words: [plan ? responseLine(plan) : decisionGuide(key, level as SpendRequest)],
          };
        },
      };
    }),
  ];
}

/** Every control row of the board's cards as it reads applied, in the board's order. */
export function boardRows(w: World): BoardRow[] {
  return strategyGroups(w)
    .flatMap(({ id }) => (id === 'owner' ? [] : cardControls(w, id)))
    .map(({ id, label, value, options }) => ({
      id,
      label,
      value,
      name: options.find((option) => option.value === value)?.name ?? '',
    }));
}

/**
 * A control's row on its topic card: its step (or its choice) reads at a glance, and pressing it
 * opens only its slider or choices in a popover beside the card (→ ControlEditor).
 */
function CardControlRow({
  client,
  control,
  w,
  office,
}: {
  client: GameClient;
  control: CardControl;
  w: World;
  office: OfficeRead | undefined;
}) {
  useTextLocale();
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<'start' | 'end'>('start');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    // A dialog the popover raised (its take-back warning) sits outside it and owns those keys.
    const modal = () => !!document.querySelector('[aria-modal="true"]');
    const outside = (event: PointerEvent) => {
      if (!modal() && !root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || modal()) return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const index = Math.max(
    0,
    control.options.findIndex((option) => option.value === control.value),
  );
  return (
    <div ref={root} className={s.requestControl} data-card-control={control.id}>
      <button
        ref={trigger}
        type="button"
        className={s.requestButton}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => {
          // The popover opens toward the board's wider side, measured on the board itself.
          const rect = event.currentTarget.getBoundingClientRect();
          const area = event.currentTarget
            .closest('[data-testid="strategy-board"]')
            ?.getBoundingClientRect();
          const middle = area ? area.left + area.width / 2 : window.innerWidth / 2;
          const right = rect.left + rect.width / 2 > middle;
          const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
          setAlign(right !== rtl ? 'end' : 'start');
          setOpen(!open);
        }}
      >
        <span className={s.requestName}>{localizeValue(control.label)}</span>
        {control.delegated !== undefined ? (
          <AuthorityChip delegated={control.delegated} />
        ) : (
          control.lock && <AuthorityChip delegated />
        )}
        <span className={s.requestLevel}>
          {control.steps ? (
            <>
              <span className={s.pips} aria-hidden="true">
                {control.options.map((option, step) => (
                  <i key={option.value} data-on={step <= index || undefined} />
                ))}
              </span>
              <b>{number(index + 1)}</b>
            </>
          ) : (
            <strong>{localizeValue(control.options[index]?.name)}</strong>
          )}
        </span>
      </button>
      {open && (
        <div
          id={id}
          className={s.requestPopover}
          data-align={align}
          role="group"
          aria-label={localizeValue(control.label)}
        >
          <ControlEditor client={client} control={control} w={w} office={office} />
        </div>
      )}
    </div>
  );
}

/** The steps sent from one settle until the last queued one settles, and the board before them. */
interface SendChain {
  world: string;
  before: BoardRow[];
  applied: boolean;
}

/**
 * The popover's one control. A step is sent as soon as a drag or key settles on it, a choice as
 * soon as it is pressed; a change made while one is still being sent follows it. A delegated
 * control's change first takes its work back, after a warning the owner can turn off. The
 * control's full page stays behind the card's details.
 *
 * Under the control it states what the drafted step does and costs against the applied one, and
 * once a change applies, the old and new value with every other board row it moved (→WEB-116).
 * That result lasts until another step is drafted or the popover closes; a world change or the
 * clock starting ends it and any send still waiting.
 */
function ControlEditor({
  client,
  control,
  w,
  office,
}: {
  client: GameClient;
  control: CardControl;
  w: World;
  office: OfficeRead | undefined;
}) {
  useTextLocale();
  const [draft, setDraft] = useState(control.value);
  useEffect(() => setDraft(control.value), [control.value]);
  const [asking, setAsking] = useState<{ value: ControlValue; takeBack: TakeBack }>();
  const [result, setResult] = useState<BoardChange>();
  const action = useClubSettingAction(client);
  const running = useStoppedRead('running');
  const latest = useRef(control);
  latest.current = control;
  const world = useRef(w);
  world.current = w;
  /** The step the owner last drafted himself; the world's own updates of the draft don't count. */
  const drafted = useRef<ControlValue | undefined>(undefined);
  const sending = useRef(false);
  const queued = useRef<ControlValue | undefined>(undefined);
  const chain = useRef<SendChain | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  // What this popover waits for belongs to its world and a stopped clock: either ending drops it.
  useEffect(() => {
    chain.current = undefined;
    queued.current = undefined;
    setResult(undefined);
  }, [w.id, running]);
  useEffect(() => {
    drafted.current = undefined;
    setAsking(undefined);
    setDraft(latest.current.value);
  }, [w.id]);
  const begin = () => {
    chain.current ??= {
      world: world.current.id,
      before: boardRows(world.current),
      applied: false,
    };
    return chain.current;
  };
  /** Once the last step settles: the board after the world it published, against before. */
  const finish = () => {
    const done = chain.current;
    chain.current = undefined;
    const after = client.state?.view?.world;
    if (!done?.applied || !after || after.id !== done.world) return;
    const rows = boardRows(after);
    const now = rows.find((row) => row.id === latest.current.id)?.value;
    // A step drafted meanwhile and not yet sent replaces the result.
    if (drafted.current !== undefined && drafted.current !== now) return;
    setResult(boardChange(done.before, rows, latest.current.id));
  };
  const send = async (value: ControlValue) => {
    if (sending.current) {
      begin();
      queued.current = value;
      return;
    }
    if (value === latest.current.value) return finish();
    const mine = begin();
    sending.current = true;
    const name = control.options.find((option) => option.value === value)?.name ?? '';
    let applied = false;
    try {
      applied = await action.apply(control.command(value), control.success(value, name), {
        quiet: true,
      });
    } finally {
      sending.current = false;
    }
    if (applied && chain.current === mine) mine.applied = true;
    const next = queued.current;
    queued.current = undefined;
    if (next !== undefined) void send(next);
    else finish();
  };
  const takeBack = async (value: ControlValue, release: TakeBack) => {
    begin();
    if (release.command && (await action.apply(release.command, '', { quiet: true })))
      await send(value);
    else {
      finish();
      setDraft(latest.current.value);
    }
  };
  const change = (value: ControlValue) => {
    const release = latest.current.takeBack;
    if (value === latest.current.value || !release) return void send(value);
    // In automatic mode the warning always shows: it names manual mode instead of taking back.
    if (release.command && takeBackPreferences.skipExplanation())
      return void takeBack(value, release);
    setAsking({ value, takeBack: release });
  };
  const cancel = () => {
    drafted.current = undefined;
    setAsking(undefined);
    setDraft(latest.current.value);
  };
  /** A drafted step replaces the last result. */
  const draftStep = (value: ControlValue) => {
    drafted.current = value;
    setDraft(value);
    setResult(undefined);
  };
  const stating = draft !== control.value;
  // The statements grow the popover: keep it in view, but never move the page under a drag.
  useEffect(() => {
    const reveal = () =>
      box.current?.closest(`.${s.requestPopover}`)?.scrollIntoView?.({ block: 'nearest' });
    const release = () => {
      if (!dragging.current) return;
      dragging.current = false;
      reveal();
    };
    if (!dragging.current) reveal();
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
    return () => {
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
    };
  }, [stating, result]);
  // Its own send keeps the control live; only another hold (the clock) disables it.
  const disabled = action.blocked && !action.busy;
  const label = control.detail ?? control.label;
  return (
    <div
      ref={box}
      className={s.requestSlider}
      onPointerDown={() => {
        dragging.current = true;
      }}
    >
      <span className={s.requestSliderHead}>
        <b>{localizeValue(control.label)}</b>
        {control.detail && <small>{localizeValue(control.detail)}</small>}
      </span>
      {control.steps ? (
        <InvestmentSlider
          label={localizeValue(label)}
          options={control.options}
          value={draft}
          disabled={disabled}
          onChange={draftStep}
          onCommit={change}
        />
      ) : (
        <div className={s.popoverChoices}>
          <SettingRadioGroup
            label={localizeValue(label)}
            options={control.options}
            value={draft}
            disabled={disabled}
            onChange={(value) => {
              draftStep(value);
              change(value);
            }}
          />
        </div>
      )}
      {stating && (
        // The step's figures are an office preview: dimmed and not computed while the clock runs.
        <RunningDimmer>
          {!running && office && (
            <StepStatement w={w} label={control.label} preview={control.preview(office, draft)} />
          )}
        </RunningDimmer>
      )}
      <div className={s.stepResult} role="status" data-testid="board-step-result">
        {result && <StepResult change={result} />}
      </div>
      {control.lock && (
        <p className={s.popoverLock}>
          <AuthorityChip delegated />
          <span>{localizeValue(control.lock)}</span>
        </p>
      )}
      {localizeValue(action.error && <p role="alert">{localizeValue(action.error)}</p>)}
      {asking && (
        <TakeBackWarning
          takeBack={asking.takeBack}
          blocked={action.blocked}
          onCancel={cancel}
          onConfirm={(remember) => {
            if (remember) takeBackPreferences.remember();
            setAsking(undefined);
            void takeBack(asking.value, asking.takeBack);
          }}
        />
      )}
    </div>
  );
}

/** A signed cost change as one sentence: more, less or none. */
function CostChange({ w, amount }: { w: World; amount: string }) {
  useTextLocale();
  const value = BigInt(amount);
  if (value === 0n) return displayMessage('office.strategy.costSame');
  return richMessage(value > 0n ? 'office.strategy.costMore' : 'office.strategy.costLess', {
    amount: (
      <Money value={value > 0n ? value : -value} code={clubOf(w).country} year={w.year} plain />
    ),
  });
}

/** The drafted step's words, effect figures and cost change against the applied step. */
function StepStatement({ w, label, preview }: { w: World; label: string; preview: StepPreview }) {
  useTextLocale();
  const { words, facts, cost } = preview;
  return (
    <div className={s.stepPreview} data-surface="inset" data-testid="board-step-preview">
      {words.map((line, index) => (
        <p key={index}>{localizeValue(line)}</p>
      ))}
      {facts && <dl className={s.supportFacts}>{facts}</dl>}
      {cost && (
        <dl
          className={s.stepCost}
          aria-label={displayMessage('office.strategy.stepCost', { setting: label })}
          data-testid="board-step-cost"
        >
          <div>
            <dt>{displayMessage(cost.annualLabel)}</dt>
            <dd>
              <CostChange w={w} amount={cost.change.annual} />
            </dd>
          </div>
          {cost.change.perRound !== undefined && (
            <div>
              <dt>{displayMessage('copy.InvestmentView.131f0bd98f')}</dt>
              <dd>
                <CostChange w={w} amount={cost.change.perRound} />
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

/** What the applied change set and every other row it moved, the changed control's own result. */
function StepResult({ change }: { change: BoardChange }) {
  useTextLocale();
  const { control, moved } = change;
  return (
    <>
      {control.from !== control.to && (
        <p>
          <b>{displayMessage('office.strategy.applied', { from: control.from, to: control.to })}</b>
        </p>
      )}
      {moved.length > 0 && (
        <>
          <p className={s.movedTitle}>{displayMessage('office.strategy.moved')}</p>
          <ul>
            {moved.map((row) => (
              <li key={row.id} data-moved={row.id}>
                {displayMessage('office.strategy.movedRow', {
                  setting: row.label,
                  from: row.from,
                  to: row.to,
                })}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * The warning before a delegated control changes (→WEB-116): it names the work and the person who
 * sets it, takes the work back on confirmation and can be turned off in this browser. In automatic
 * mode no work can be taken back (→WEB-120): it names manual mode instead and changes nothing.
 */
export function TakeBackWarning({
  takeBack,
  blocked,
  onCancel,
  onConfirm,
}: {
  takeBack: TakeBack;
  blocked: boolean;
  onCancel: () => void;
  onConfirm: (remember: boolean) => void;
}) {
  useTextLocale();
  const [remember, setRemember] = useState(false);
  const work = { post: takeBack.post, name: takeBack.name, area: takeBack.area };
  if (!takeBack.command)
    return (
      <Dialog
        label={displayMessage('delegation.takeBack.automaticTitle')}
        onClose={onCancel}
        actions={
          <button type="button" data-ui="primary" onClick={onCancel}>
            {displayMessage('copy.stories.1aacb54c49')}
          </button>
        }
      >
        <p className={s.takeBackNote} data-testid="take-back-automatic">
          {displayMessage('delegation.takeBack.automaticBody', work)}
        </p>
      </Dialog>
    );
  return (
    <Dialog
      label={displayMessage('delegation.takeBack.title')}
      onClose={onCancel}
      actions={
        <>
          <button type="button" onClick={onCancel}>
            {displayMessage('common.cancel')}
          </button>
          <button
            type="button"
            data-ui="primary"
            disabled={blocked}
            onClick={() => onConfirm(remember)}
          >
            {displayMessage('delegation.takeBack.confirm')}
          </button>
        </>
      }
    >
      <p className={s.takeBackNote}>
        {localizeValue(sourceMessage('delegation.takeBack.body', work))}
      </p>
      <label className={s.takeBackRemember}>
        {richMessage('copy.ProgressModeSwitch.17b0b8c9bc', {
          p0: (
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
          ),
        })}
      </label>
    </Dialog>
  );
}

export function StrategyBoard({ w, client }: { w: World; client: GameClient }) {
  useTextLocale();
  const search = useSyncExternalStore(
    subscribeAddress,
    () => location.search,
    () => '',
  );
  const { group, control, effects: effectsPage } = strategySelection(search);
  const groups = strategyGroups(w);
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
  const [effectsInfo, setEffectsInfo] = useState(false);
  const effectsLead = useId();

  useEffect(() => {
    // The effects page opens at its title; a factor's way back reopens its breakdown instead.
    if (effectsPage) {
      openedTopic.current = 'effects';
      if (history.state?.strategyFactor) return;
      const frame = requestAnimationFrame(() => {
        effects.current?.focus({ preventScroll: true });
        effects.current?.scrollIntoView({ block: 'start' });
      });
      return () => cancelAnimationFrame(frame);
    }
    if (!group) {
      focusedAddress.current = undefined;
      const previous = openedTopic.current;
      openedTopic.current = undefined;
      if (!previous || history.state?.strategyFactor) return;
      const frame = requestAnimationFrame(() => {
        const button = document.getElementById(
          previous === 'effects' ? 'strategy-effects-open' : `strategy-group-${previous}`,
        );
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
  }, [group, control, ready, search, effectsPage]);

  // Every effect in force reads on its own page over the board, never under the cards.
  if (effectsPage)
    return (
      <div ref={board} className={s.strategyBoard} data-testid="strategy-board">
        <section
          ref={effects}
          tabIndex={-1}
          aria-labelledby="strategy-effects-title"
          className={s.details}
        >
          <header className={s.topicPageHead}>
            <button
              type="button"
              data-ui="link"
              className={s.topicBack}
              onClick={() => openStrategyBoard()}
            >
              <PixelIcon name="chevronLeft" size={16} />
              {displayMessage('office.strategy.title')}
            </button>
            <div className={s.effectsHead}>
              <h2 id="strategy-effects-title">{displayMessage('office.strategy.effects')}</h2>
              {office && (
                <button
                  type="button"
                  className={s.infoButton}
                  aria-expanded={effectsInfo}
                  aria-controls={effectsLead}
                  aria-label={displayMessage('copy.managerHistoryView.a072ebb77d')}
                  onClick={() => setEffectsInfo(!effectsInfo)}
                />
              )}
            </div>
          </header>
          {office && (
            <p id={effectsLead} className={s.note} hidden={!effectsInfo}>
              {displayMessage('office.effects.lead')}
            </p>
          )}
          <RunningDimmer>{!running && <OfficeEffects w={w} />}</RunningDimmer>
        </section>
      </div>
    );

  // A topic opens as its own page over the board; back returns to the cards.
  if (selectedTopic)
    return (
      <div ref={board} className={s.strategyBoard} data-testid="strategy-board">
        <section
          id={`strategy-editor-${selectedTopic.id}`}
          aria-labelledby={`strategy-title-${selectedTopic.id}`}
          className={s.details}
          tabIndex={-1}
        >
          <header className={s.topicPageHead}>
            <button
              type="button"
              data-ui="link"
              className={s.topicBack}
              onClick={() => openStrategyBoard()}
            >
              <PixelIcon name="chevronLeft" size={16} />
              {displayMessage('office.strategy.title')}
            </button>
            <h2 id={`strategy-title-${selectedTopic.id}`}>{localizeValue(selectedTopic.title)}</h2>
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
      </div>
    );

  return (
    <div ref={board} className={s.strategyBoard} data-testid="strategy-board">
      <header className={s.boardHeader}>
        <div>
          <h2>{displayMessage('office.strategy.title')}</h2>
          {preset && <p>{displayMessage('office.strategy.cardPreset', { name: preset.label })}</p>}
        </div>
        <div className={s.boardResponsibility}>
          <AuthorityChip delegated={false} count={RESPONSIBILITY_KEYS.length - delegatedCount} />
          <AuthorityChip delegated count={delegatedCount} />
          <button
            id="strategy-effects-open"
            type="button"
            data-ui="link"
            onClick={() => openStrategyBoard('effects')}
          >
            {displayMessage('office.area.all')}
          </button>
        </div>
      </header>
      <div className={s.strategyGroups}>
        {groups.map(({ id, title }) => {
          const owner =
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
              : undefined;
          const controls = id === 'owner' ? [] : cardControls(w, id);
          const facility = id === 'owner' ? undefined : AREA_FACILITY[id];
          return (
            <div key={id} className={s.strategyGroup} data-surface="tile">
              {/* Only the › opens the topic's page; the rest of the card is its reading. */}
              <h3 className={s.topicHead}>
                <strong id={`strategy-group-${id}-title`}>{localizeValue(title)}</strong>
                <button
                  id={`strategy-group-${id}`}
                  type="button"
                  data-ui="secondary"
                  className={s.topicOpen}
                  aria-labelledby={`strategy-group-${id}-title`}
                  onClick={() => openStrategyBoard(id)}
                >
                  <PixelIcon name="chevronRight" size={16} />
                </button>
              </h3>
              {controls.map((item) => (
                <CardControlRow
                  key={item.id}
                  client={client}
                  control={item}
                  w={w}
                  office={office}
                />
              ))}
              {facility && <FacilityCardValue w={w} part={facility} />}
              {owner && (
                <span className={s.topicValue}>
                  <small>{localizeValue(owner.label)}</small>
                  <b>{localizeValue(owner.value)}</b>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
