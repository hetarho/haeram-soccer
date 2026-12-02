import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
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
  settingsOf,
} from '../../../../../../packages/engine/src/responsibilities';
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
  InvestmentSlider,
  OwnerFunds,
  StrategyRequest,
  PASSIVE_BUILDS,
  PASSIVE_POLICIES,
  SettingRadioGroup,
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
import { TICKET_LEVELS } from '../../../shared/routing/ticketLevels';
import { openStrategyBoard, strategySelection } from '../../../shared/routing/state';
import { Card } from '../../../shared/ui/Card';
import { Dialog } from '../../../shared/ui/Dialog';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { Money } from '../../../shared/ui/Money';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';
import s from '../../../shared/ui/styles/InvestmentView.module.css';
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
      };
    }),
  ];
}

/**
 * A control's row on its topic card: its step (or its choice) reads at a glance, and pressing it
 * opens only its slider or choices in a popover beside the card (→ ControlEditor).
 */
function CardControlRow({ client, control }: { client: GameClient; control: CardControl }) {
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
          const rect = event.currentTarget.getBoundingClientRect();
          setAlign(rect.left + rect.width / 2 > window.innerWidth / 2 ? 'end' : 'start');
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
          <ControlEditor client={client} control={control} />
        </div>
      )}
    </div>
  );
}

/**
 * The popover's one control. A step is sent as soon as a drag or key settles on it, a choice as
 * soon as it is pressed; a change made while one is still being sent follows it. A delegated
 * control's change first takes its work back, after a warning the owner can turn off. The
 * control's full page stays behind the card's details.
 */
function ControlEditor({ client, control }: { client: GameClient; control: CardControl }) {
  useTextLocale();
  const [draft, setDraft] = useState(control.value);
  useEffect(() => setDraft(control.value), [control.value]);
  const [asking, setAsking] = useState<{ value: ControlValue; takeBack: TakeBack }>();
  const action = useClubSettingAction(client);
  const latest = useRef(control);
  latest.current = control;
  const sending = useRef(false);
  const queued = useRef<ControlValue | undefined>(undefined);
  const send = async (value: ControlValue) => {
    if (sending.current) {
      queued.current = value;
      return;
    }
    if (value === latest.current.value) return;
    sending.current = true;
    const name = control.options.find((option) => option.value === value)?.name ?? '';
    try {
      await action.apply(control.command(value), control.success(value, name), { quiet: true });
    } finally {
      sending.current = false;
    }
    const next = queued.current;
    queued.current = undefined;
    if (next !== undefined) void send(next);
  };
  const takeBack = async (value: ControlValue, release: TakeBack) => {
    if (release.command && (await action.apply(release.command, '', { quiet: true })))
      await send(value);
    else setDraft(latest.current.value);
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
    setAsking(undefined);
    setDraft(latest.current.value);
  };
  // Its own send keeps the control live; only another hold (the clock) disables it.
  const disabled = action.blocked && !action.busy;
  const label = control.detail ?? control.label;
  return (
    <div className={s.requestSlider}>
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
          onChange={setDraft}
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
              setDraft(value);
              change(value);
            }}
          />
        </div>
      )}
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
                <CardControlRow key={item.id} client={client} control={item} />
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
