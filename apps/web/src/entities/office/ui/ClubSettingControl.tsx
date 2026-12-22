import {
  message as sourceMessage,
  type SourceMessageId,
} from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { BuildSlot } from '../../../../../../packages/contracts/src/build';
import { BUILD_OPTIONS } from '../../../../../../packages/contracts/src/build';
import type {
  Command,
  DirectionKey,
  PolicyKey,
  World,
} from '../../../../../../packages/contracts/src/types';
import {
  BUILD_CARDS,
  BUILD_SLOT_INFO,
  type BuildEffects,
} from '../../../../../../packages/engine/src/build';
import { DIRECTION_INFO, directionOf } from '../../../../../../packages/engine/src/direction';
import {
  settingDelegate,
  settingPerson,
} from '../../../../../../packages/engine/src/delegation-info';
import { SALE_BARS } from '../../../../../../packages/engine/src/transfer-policy';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import type { GameClient } from '../../../runtime/client';
import type { OfficeRead } from '../../../runtime/officeRead';
import { gameActionsBlocked, useGameState } from '../../../runtime/store';
import { TICKET_LEVELS } from '../../../shared/routing/ticketLevels';
import { TOP_TICKET, topTicketSummary } from '../../../../../../packages/engine/src/tickets';
import { Money } from '../../../shared/ui/Money';
import { decimal, number, signed } from '../../../presentation/format';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import s from './ClubSettingControl.module.css';

/** Translate editor prose first, then format its numeric facts for the selected locale. */
export function settingSummary(source: string) {
  return localizeValue(source).replace(/\d+(?:\.\d+)?/g, (value) => {
    const places = value.split('.')[1]?.length ?? 0;
    return decimal(Number(value), places);
  });
}

export function useClubSettingAction(client: GameClient) {
  const blocked = useGameState(gameActionsBlocked);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  /** `quiet`: the change shows where it was made, so no outcome card reports it. */
  const apply = async (command: Command, success: string, options: { quiet?: boolean } = {}) => {
    if (blocked || pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const reply = await client.command(command, { background: true, quiet: options.quiet });
      if (!reply?.ok)
        throw new Error(client.state.error || sourceMessage('copy.ClubSettingControl.4a3f0ec1a8'));
      setMessage(success);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return { blocked: blocked || busy, busy, error, message, apply };
}

export function InvestmentSlider<T extends string | number>({
  label,
  options,
  value,
  disabled,
  onChange,
  onCommit,
}: {
  label: string;
  options: readonly { value: T; name: string }[];
  value: T;
  disabled: boolean;
  onChange: (value: T) => void;
  /** Called once a drag or key press settles on a step (the range's native change). */
  onCommit?: (value: T) => void;
}) {
  useTextLocale();
  const input = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;
  const choices = useRef(options);
  choices.current = options;
  useEffect(() => {
    const node = input.current;
    if (!node) return;
    const settle = () => commit.current?.(choices.current[Number(node.value)].value);
    node.addEventListener('change', settle);
    return () => node.removeEventListener('change', settle);
  }, []);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[index];
  const stops = Math.max(1, options.length - 1);
  return (
    <label className={s.slider} data-disabled={disabled || undefined}>
      <span className={s.sliderHead}>
        <b key={String(selected.value)} className={s.sliderValue}>
          {localizeValue(selected.name)}
        </b>
        <small className={s.sliderStep}>
          {number(index + 1)}/{number(options.length)}
        </small>
      </span>
      <span className={s.rail} style={{ '--at': index / stops } as CSSProperties}>
        <input
          ref={input}
          className={s.rangeInput}
          type="range"
          min={0}
          max={options.length - 1}
          step={1}
          value={index}
          aria-label={localizeValue(label)}
          aria-valuetext={localizeValue(selected.name)}
          disabled={disabled}
          onChange={(event) => onChange(options[Number(event.currentTarget.value)].value)}
        />
        <span className={s.lane} aria-hidden="true">
          <span className={s.track} />
          <span className={s.fill} />
          {options.map((option, stop) => (
            <i
              key={option.value}
              className={s.stop}
              data-on={stop <= index || undefined}
              style={{ '--stop': stop / stops } as CSSProperties}
            />
          ))}
          <span className={s.thumb} />
        </span>
      </span>
    </label>
  );
}

/** Named alternatives have no numeric order; one checked button is the selected radio. */
export function SettingRadioGroup<T extends string | number>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: readonly { value: T; name: string }[];
  value: T;
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  useTextLocale();
  return (
    <div
      className={s.radioGroup}
      role="radiogroup"
      aria-label={localizeValue(label)}
      data-ui="choices"
    >
      {localizeValue(
        options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            data-ui={value === option.value ? 'secondary' : undefined}
            tabIndex={
              value === option.value ||
              (!options.some((item) => item.value === value) && index === 0)
                ? 0
                : -1
            }
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? options.length - 1
                    : event.key === 'ArrowRight' || event.key === 'ArrowDown'
                      ? (index + 1) % options.length
                      : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                        ? (index + options.length - 1) % options.length
                        : undefined;
              if (next === undefined) return;
              event.preventDefault();
              onChange(options[next].value);
              const buttons =
                event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                  '[role="radio"]',
                );
              buttons?.[next]?.focus();
            }}
          >
            {localizeValue(option.name)}
          </button>
        )),
      )}
    </div>
  );
}

type Choice<T> = { value: T; name: string; summary: string };
function ChoiceSetting<T extends string | number>({
  id,
  label,
  current,
  options,
  client,
  command,
  note,
  preview,
  applyLabel = sourceMessage('copy.ClubSettingControl.120e27aa88'),
  sequential = false,
  lock,
}: {
  id: string;
  label: string;
  current: T;
  options: readonly Choice<T>[];
  client: GameClient;
  command: (value: T) => Command;
  note?: string;
  applyLabel?: string;
  sequential?: boolean;
  preview?: (value: T) => ReactNode;
  /** Who sets this while its work is delegated (→`settingLock`): read only, without an apply. */
  lock?: string;
}) {
  useTextLocale();
  const [draft, setSelected] = useState(current);
  useEffect(() => setSelected(current), [current]);
  const selected = lock ? current : draft;
  const action = useClubSettingAction(client);
  const currentName =
    options.find((option) => option.value === current)?.name ??
    sourceMessage('copy.ClubSettingControl.e1f51d6620');
  const option = options.find((option) => option.value === selected) ?? options[0];
  return (
    <section
      className={s.setting}
      data-control={id}
      data-locked={lock ? '' : undefined}
      aria-label={localizeValue(label)}
    >
      <header>
        <h4>{localizeValue(label)}</h4>
        <small>{richMessage('copy.ClubSettingControl.49f6765faa', { p0: currentName })}</small>
      </header>
      {localizeValue(
        sequential ? (
          <InvestmentSlider
            label={localizeValue(label)}
            value={selected}
            options={options}
            disabled={action.blocked || !!lock}
            onChange={setSelected}
          />
        ) : (
          <SettingRadioGroup
            label={localizeValue(label)}
            value={selected}
            options={options}
            disabled={action.blocked || !!lock}
            onChange={setSelected}
          />
        ),
      )}
      <p className={s.summary}>{settingSummary(option.summary)}</p>
      {localizeValue(preview?.(selected))}
      {localizeValue(
        lock ? (
          <p className={s.locked}>
            <span data-ui="badge" data-compact="">
              {richMessage('delegation.badge.delegated')}
            </span>
            <span>{localizeValue(lock)}</span>
          </p>
        ) : (
          <SettingFooter
            note={note}
            disabled={action.blocked || selected === current}
            busy={action.busy}
            applyLabel={applyLabel}
            onApply={() =>
              void action.apply(
                command(selected),
                sourceMessage('copy.ClubSettingControl.a37d577f75', { p0: label, p1: option.name }),
              )
            }
          />
        ),
      )}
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
function SettingFooter({
  note,
  disabled,
  busy,
  applyLabel,
  onApply,
}: {
  note?: string;
  disabled: boolean;
  busy: boolean;
  applyLabel: string;
  onApply: () => void;
}) {
  useTextLocale();
  return (
    <footer>
      {localizeValue(note && <small>{localizeValue(note)}</small>)}
      <button type="button" data-ui="primary" disabled={disabled} onClick={onApply}>
        {localizeValue(busy ? sourceMessage('copy.ClubSettingControl.304d48a5d2') : applyLabel)}
      </button>
    </footer>
  );
}

/**
 * Who sets a dial or direction row now, when its work is delegated (→`DELEGATE_CONTROLS`):
 * "위임 중 · 단장 Mateus Teixeira 담당", the youth director for the academy's football rows;
 * undefined while the owner sets it.
 */
export function settingLock(
  w: World,
  setting: { policy: PolicyKey } | { direction: DirectionKey },
): string | undefined {
  if (!settingDelegate(w, setting)) return undefined;
  const person = settingPerson(w, setting);
  return sourceMessage('delegation.locked', { post: person.postLabel, name: person.name });
}

/** A direction's choices in the order they read: the debut timing runs from earliest to latest. */
export function directionChoices(directionKey: DirectionKey) {
  const info = DIRECTION_INFO[directionKey];
  return directionKey === 'debut'
    ? ['early', 'standard', 'ready', 'late'].map((id) =>
        info.options.find((option) => option.id === id)!,
      )
    : info.options;
}
/** Directions whose choices are steps on one scale, set on a slider. */
export const directionSteps = (directionKey: DirectionKey) =>
  directionKey === 'coaches' || directionKey === 'debut';

/** A build slot's cards after the standard one, each with its label. */
export function buildChoices(slot: BuildSlot) {
  const cards = BUILD_CARDS[slot] as Record<
    string,
    { label: string; effects: Partial<BuildEffects> }
  >;
  return [
    { value: 'standard', name: sourceMessage('copy.ClubSettingControl.54af05f0bf'), effects: {} },
    ...BUILD_OPTIONS[slot].map((value) => ({
      value,
      name: cards[value].label,
      effects: cards[value].effects,
    })),
  ];
}

export function DirectionSetting({
  w,
  client,
  directionKey,
}: {
  w: World;
  client: GameClient;
  directionKey: DirectionKey;
}) {
  useTextLocale();
  const info = DIRECTION_INFO[directionKey];
  const options = directionChoices(directionKey);
  return (
    <ChoiceSetting
      id={`direction:${directionKey}`}
      label={localizeValue(info.label)}
      current={directionOf(w, directionKey)}
      client={client}
      lock={settingLock(w, { direction: directionKey })}
      sequential={directionSteps(directionKey)}
      options={options.map((option) => ({
        value: option.id,
        name: option.name,
        summary: option.summary,
      }))}
      command={(choice) => ({ type: 'club-direction', key: directionKey, choice })}
      note={sourceMessage('copy.ClubSettingControl.f27e1608d6')}
    />
  );
}

/** Each effect's label by its message ID, so it resolves by ID in every locale. */
const EFFECT_LABELS: Record<keyof BuildEffects, SourceMessageId> = {
  academyIntake: 'copy.ClubSettingControl.5f570520eb',
  academyPotential: 'copy.ClubSettingControl.8b55b3cb94',
  youthGrowth: 'office.effect.youthGrowth',
  scoutPerLine: 'office.effect.scoutPerLine',
  scoutAbilityShift: 'office.effect.scoutAbility',
  scoutAbroadExtra: 'office.effect.scoutAbroad',
  scoutPotentialFirst: 'copy.ClubSettingControl.952388e36d',
  scoutNeverPotentialFirst: 'copy.ClubSettingControl.a13267f2f1',
  scoutNoAbroad: 'copy.ClubSettingControl.7ae6a08a93',
  incomingBids: 'copy.ClubSettingControl.9584df4fe3',
  saleFee: 'copy.ClubSettingControl.6463471d45',
  sponsor: 'copy.ClubSettingControl.1fff7e705f',
  campaignIncome: 'copy.ClubSettingControl.96c842807c',
  marketingFans: 'copy.ClubSettingControl.5d0a29b501',
  localBaseRate: 'copy.ClubSettingControl.978633c252',
  gateDemand: 'copy.ClubSettingControl.f8156d6a55',
  winFans: 'copy.ClubSettingControl.0c3a2e868a',
  homeStrength: 'copy.ClubSettingControl.ec30e2f1a4',
  wage: 'copy.ClubSettingControl.7d035efe34',
  moraleBaseline: 'copy.ClubSettingControl.6a3eb5782b',
};
const MULTIPLIERS = new Set<keyof BuildEffects>([
  'youthGrowth',
  'incomingBids',
  'saleFee',
  'sponsor',
  'campaignIncome',
  'marketingFans',
  'localBaseRate',
  'winFans',
  'wage',
]);
/** Effects that switch a rule on rather than add an amount: named without a number. */
const FLAGS = new Set<keyof BuildEffects>([
  'scoutPotentialFirst',
  'scoutNeverPotentialFirst',
  'scoutNoAbroad',
]);
/** Decimal places a figure needs, at most two: 1, 0.9, 1.12. */
function places(value: number) {
  const text = String(Number(value.toFixed(2)));
  const point = text.indexOf('.');
  return point < 0 ? 0 : text.length - point - 1;
}
/**
 * What a build card does, in the words its editor states under the choices: each effect's label
 * resolved in the current locale with its figure through the shared number formatters. Call it
 * while rendering a component that subscribes with `useTextLocale`.
 */
export function effectsSummary(effects: Partial<BuildEffects>) {
  return (
    (Object.entries(effects) as [keyof BuildEffects, number][])
      .map(([key, value]) => {
        if (FLAGS.has(key)) return displayMessage(EFFECT_LABELS[key]);
        const percent = Number((value * 100).toFixed(2));
        const figure = MULTIPLIERS.has(key)
          ? `×${decimal(value, places(value))}`
          : key === 'gateDemand'
            ? `${signed(percent, places(percent))}%`
            : signed(value, places(value));
        return displayMessage('office.strategy.effectValue', {
          effect: displayMessage(EFFECT_LABELS[key]),
          value: figure,
        });
      })
      .join(' · ') || sourceMessage('copy.ClubSettingControl.cbae18adeb')
  );
}
/** The sale bars a 매각 기조 card sets, as its editor states them under the choices. */
export function salePreview(value: string) {
  return richMessage('copy.ClubSettingControl.8121b862dd', {
    p0: number(SALE_BARS[value][0]),
    p1: ' ',
    p2: number(SALE_BARS[value][1]),
    p3: value === 'hold' ? sourceMessage('copy.ClubSettingControl.3918694a9e') : '',
  });
}
export function BuildSetting({
  w,
  client,
  slot,
}: {
  w: World;
  client: GameClient;
  slot: BuildSlot;
}) {
  useTextLocale();
  const options = buildChoices(slot).map(({ value, name, effects }) => ({
    value,
    name,
    summary: effectsSummary(effects),
  }));
  return (
    <ChoiceSetting
      id={`build:${slot}`}
      label={localizeValue(BUILD_SLOT_INFO[slot].label)}
      current={w.build?.[slot] ?? 'standard'}
      client={client}
      applyLabel={
        slot === 'market'
          ? sourceMessage('copy.ClubSettingControl.120e27aa88')
          : sourceMessage('copy.ClubSettingControl.55c1cc7a63')
      }
      options={options}
      command={(choice) => ({ type: 'club-build', slot, choice })}
      note={
        slot === 'market'
          ? sourceMessage('copy.ClubSettingControl.d151de2c37')
          : sourceMessage('copy.ClubSettingControl.4eb84c564a')
      }
      preview={
        slot === 'market' ? (value) => <p className={s.summary}>{salePreview(value)}</p> : undefined
      }
    />
  );
}

export function TicketGateRows({ gate, w }: { gate: OfficeRead['ticketGates'][string]; w: World }) {
  useTextLocale();
  if (!gate) return null;
  const club = clubOf(w);
  return (
    <>
      <div>
        <dt>{richMessage('copy.ClubSettingControl.02739c722e')}</dt>
        <dd>
          {richMessage('copy.ClubSettingControl.af70cdc2c5', {
            p0: number(gate.attendanceLow),
            p1: number(gate.attendanceHigh),
          })}
        </dd>
      </div>
      <div>
        <dt>{richMessage('copy.ClubSettingControl.34a401372c')}</dt>
        <dd>
          <Money value={gate.incomeLow} code={club.country} year={w.year} />–
          <Money value={gate.incomeHigh} code={club.country} year={w.year} />
        </dd>
      </div>
    </>
  );
}

export function TicketSetting({ w, client }: { w: World; client: GameClient }) {
  useTextLocale();
  const office = useOfficeRead(w);
  if (!office) return null;
  const custom = TICKET_LEVELS.some((option) => option.price === w.ticket)
    ? []
    : [
        {
          value: w.ticket,
          name: sourceMessage('copy.ClubSettingControl.7b764778e0'),
          summary: sourceMessage('copy.ClubSettingControl.6c7b2b20c8'),
        },
      ];
  return (
    <ChoiceSetting<number>
      id="ticket"
      label={displayMessage('copy.ClubSettingControl.9cf728a837')}
      current={w.ticket}
      client={client}
      applyLabel={sourceMessage('copy.ClubSettingControl.87fdf04129')}
      sequential
      options={[
        ...custom,
        ...TICKET_LEVELS.map((option) => ({
          value: option.price,
          name: option.name,
          // The highest preset explains its own forecast; the others keep their shared summary.
          summary:
            option.price === TOP_TICKET
              ? topTicketSummary(office.ticketGates[String(option.price)])
              : option.summary,
        })),
      ]}
      command={(price) => ({ type: 'club-ticket', price })}
      note={sourceMessage('copy.ClubSettingControl.984f8be4d1')}
      preview={(price) => {
        const gate = office.ticketGates[String(price)];
        return (
          gate && (
            <dl className={s.facts}>
              <TicketGateRows gate={gate} w={w} />
            </dl>
          )
        );
      }}
    />
  );
}
