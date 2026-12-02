/**
 * Named player lines from one aggregate match (→MATCH-11, MATCH-13, MATCH-26, MATCH-27): every
 * group of the ledger is split among the players who were on the pitch for it, by their slot's
 * line, role and play traits and the attribute the action reads. Shots are credited first, at
 * their minute, to a shooter present then and — for a chance a pass made — a key passer who holds
 * one of that pass group's completions, so goals, assists, shots, key passes, xG and xA are the
 * same chances. Every split is of an exact count, so player lines add up to the team row under
 * each definition; nothing is drawn independently of the team facts.
 */
import { PD, PLAYER_DETAIL_SIZE } from '../../../contracts/src/detail';
import type { Line } from '../../../contracts/src/player';
import { cellBand } from '../match/pitch';
import { OFFSIDE_CONFIG } from '../match/config';
import { COUNTER_ZONES, M, mirrorBand } from '../match/record';
import type { MatchAction } from '../match';
import { zeroMetrics } from '../primitives';
import { exp, pow } from '../portable-math';
import { AGGREGATE_ATTRIBUTION_CONFIG as AC, AGGREGATE_CONFIG } from './config';
import { inBoxCell, isPassKind, looseBalls } from './ledger';
import {
  PLACE_ROWS,
  clearPlaceTables,
  fitPlaceWeights,
  opposingCell,
  placeKey,
  placeRow,
  placeTable,
  type PlaceGroup,
  type PlaceTable,
} from './place';
import {
  binomialDraw,
  exposures,
  multinomialDraw,
  multinomialInto,
  playedMinutes,
  recordLines,
  sideDraw,
  weightedIndex,
  type AggregateExposure,
} from './participation';
import { creditMove, creditShot, creditWin, creditCard, moveTraits } from './count';
import { canPairInLineOrder, commonSpan, pairParticipants, playingSpan } from './timeline';
import type {
  AggregateAttribute,
  AggregateAttributionTrace,
  AggregateInput,
  AggregateLine,
  AggregateMove,
  AggregateParticipation,
  AggregatePeriod,
  AggregatePlan,
  AggregatePlayerFacts,
  AggregateShot,
  AggregateShotCredit,
  AggregateSide,
  AggregateStreams,
  AggregateTeamFacts,
  AggregateTraceFouls,
  AggregateTraceMove,
} from './types';

type Rng = () => number;
type Table = Readonly<Record<Line, number>>;

/** MATCH-13's zones as the ledger reads them (ledger.ts `sideCounters`). */
const FINAL_THIRD_BAND = COUNTER_ZONES.finalThird;
const LAST_BAND = 7;

/** What makes a line do an action: his slot's line, a flank bonus, the attribute and the action. */
interface Role {
  /** Its index among the roles built here: weights are cached by it (T612). */
  id: number;
  table: Table;
  /** `table`'s values by `LINE_INDEX`, read by index instead of by the line's name (T612). */
  byLine: readonly number[];
  attribute: AggregateAttribute;
  /** Weighs by the grid's offside call on the participant's own attribute (`offsideCall`). */
  call: true | undefined;
  action: MatchAction | undefined;
  wide: number | undefined;
}
/** A role as written below; `makeRole` gives every role the same fields in one order (T612). */
interface RoleSpec {
  table: Table;
  attribute: AggregateAttribute;
  call?: true;
  action?: MatchAction;
  wide?: number;
}
const byBand = (rows: Readonly<Record<Line, readonly number[]>>, band: number): Table => ({
  GK: rows.GK[band]!,
  DF: rows.DF[band]!,
  MF: rows.MF[band]!,
  FW: rows.FW[band]!,
});
/**
 * Offsides go where the grid's call falls (→MATCH-18 r21, T384): a receiver weighs
 * e^(−(own 판단력 − pivot) / spread) with the candidate call's pivot and spread (restarts.ts).
 */
const OFFSIDE_CALL = OFFSIDE_CONFIG.candidate;
const BANDS = Array.from({ length: LAST_BAND + 1 }, (_, band) => band);
let roleCount = 0;
/** A line's index in a role's `byLine`. */
const LINE_INDEX: Readonly<Record<Line, number>> = { GK: 0, DF: 1, MF: 2, FW: 3 };
const makeRole = (r: RoleSpec): Role => ({
  id: roleCount++,
  table: r.table,
  byLine: [r.table.GK, r.table.DF, r.table.MF, r.table.FW],
  attribute: r.attribute,
  call: r.call,
  action: r.action,
  wide: r.wide,
});
/** Build the cached role tables from the current configuration, without a random draw. */
function buildRoles() {
  roleCount = 0;
  const PASS_ROLES = BANDS.map((band) =>
    [false, true].map((long) =>
      makeRole({
        table: byBand(AC.pass, band),
        attribute: 'passing',
        ...(long
          ? { action: 'long' as const }
          : band >= FINAL_THIRD_BAND
            ? { action: 'key' as const }
            : {}),
      }),
    ),
  );
  const CROSS_ROLES = BANDS.map((band) =>
    makeRole({
      table: byBand(AC.pass, band),
      attribute: 'crossing',
      action: 'cross',
      wide: AC.wide,
    }),
  );
  const CARRY_ROLES = BANDS.map((band) =>
    makeRole({ table: byBand(AC.pass, band), attribute: 'dribbling', action: 'run' }),
  );
  const TAKE_ON_ROLES = BANDS.map((band) =>
    makeRole({
      table: {
        GK: 0,
        DF: AC.takeOn.DF * AC.pass.DF[band]!,
        MF: AC.takeOn.MF * AC.pass.MF[band]!,
        FW: AC.takeOn.FW * AC.pass.FW[band]!,
      },
      attribute: 'dribbling',
      action: 'dribble',
    }),
  );
  const DEFEND_ROLES = BANDS.map((band) =>
    (['tackling', 'positioning'] as const).map((attribute) =>
      makeRole({ table: byBand(AC.defend, band), attribute, action: 'press' }),
    ),
  );
  return {
    pass: (band: number, long: boolean) => PASS_ROLES[band]![long ? 1 : 0]!,
    cross: (band: number) => CROSS_ROLES[band]!,
    through: makeRole({ table: AC.through, attribute: 'vision', action: 'key' }),
    carry: (band: number) => CARRY_ROLES[band]!,
    takeOn: (band: number) => TAKE_ON_ROLES[band]!,
    shot: makeRole({ table: AC.shot, attribute: 'finishing', action: 'box' }),
    outsideShot: makeRole({ table: AC.outsideShot, attribute: 'finishing', action: 'long' }),
    header: makeRole({ table: AC.header, attribute: 'heading', action: 'aerial' }),
    offside: makeRole({ table: AC.offside, attribute: 'decisions', call: true, action: 'run' }),
    defend: (band: number, attribute: 'tackling' | 'positioning') =>
      DEFEND_ROLES[band]![attribute === 'tackling' ? 0 : 1]!,
  };
}
let ROLES = buildRoles();
/**
 * Lab-only tuning refresh; ordinary play builds these once, as before. The process's place tables
 * read the attribution (and staging) configuration too, so they are dropped with the roles (T941).
 */
export function refreshAttributionRoles() {
  ROLES = buildRoles();
  clearPlaceTables();
}

/** The shot a chance of this kind is taken with, by place and foot or head. */
const shooterRole = (shot: AggregateShot) =>
  shot.header ? ROLES.header : inBoxCell(shot.cell) ? ROLES.shot : ROLES.outsideShot;
/** The role that plays a move group (corners and free kicks are their taker's). */
function moveRole(move: AggregateMove): Role {
  const band = cellBand(move.from);
  switch (move.kind) {
    case 'cross':
    case 'cutBack':
      return ROLES.cross(band);
    case 'through':
      return ROLES.through;
    case 'carry':
      return ROLES.carry(band);
    case 'takeOn':
      return ROLES.takeOn(band);
    default:
      return ROLES.pass(band, move.kind === 'long');
  }
}

/** Set-piece takers' keys (match/bench.ts `takersFor`), read from effective skills at the minute. */
type TakerKey = 'penalty' | 'freeKick' | 'corner';
const TAKER: Record<TakerKey, readonly (readonly [AggregateAttribute, number])[]> = {
  penalty: [
    ['finishing', 0.6],
    ['composure', 0.4],
  ],
  freeKick: [
    ['finishing', 0.5],
    ['crossing', 0.5],
  ],
  corner: [['crossing', 1]],
};

type Row = Omit<AggregateLine, 'line'>;

/** One side's lines, their exposures and cached weights while the match is attributed. */
class SideLines {
  readonly rows: Row[];
  private readonly cache = new Map<string, Map<TakerKey, number[]>>();
  /** Per period (regulation, extra), each role's weights by its `id` (T612). */
  private readonly byRole: (number[] | undefined)[][] = [
    Array<number[] | undefined>(roleCount).fill(undefined),
    Array<number[] | undefined>(roleCount).fill(undefined),
  ];
  private readonly expo = new Map<AggregatePeriod, AggregateExposure[]>();
  /** Per period, by attribute (and `:call` for the offside call's weight). */
  private readonly terms = new Map<AggregatePeriod, Map<string, number[]>>();
  /** Each line-slot pair's action weight, read once per action (T326): `plan` is fixed here. */
  private readonly actions = new Map<MatchAction, number[]>();
  private readonly slotCount: number;
  /** Each slot's line as `LINE_INDEX` numbers it (T612). */
  private readonly slotLines: number[];
  /** Lines present in each minute asked for, in line order (T326): the stints are fixed here. */
  private readonly presence = new Map<number, readonly { line: number; slot: number }[]>();
  /** The process's place terms for this match's shapes and side, shared by all action roles. */
  private places: PlaceTable | undefined;
  /** Per period, each role's placed weights by its `id`, then by `placeKey` (T941). */
  private readonly placedByRole: ((readonly number[] | undefined)[] | undefined)[][] = [
    Array<(readonly number[] | undefined)[] | undefined>(roleCount).fill(undefined),
    Array<(readonly number[] | undefined)[] | undefined>(roleCount).fill(undefined),
  ];
  /**
   * Per period, each role's `share` of every exposure by its `id` (T983): a share does not depend
   * on the cell, so `weights` and every cell's `weightsAt` read the same values once computed.
   */
  private readonly sharesByRole: (number[] | undefined)[][] = [
    Array<number[] | undefined>(roleCount).fill(undefined),
    Array<number[] | undefined>(roleCount).fill(undefined),
  ];
  /** One split's buffers of the side's line count, reused by every move group (T326). */
  readonly attempts: number[];
  readonly completed: number[];
  readonly broke: number[];
  readonly split: number[];

  constructor(
    readonly side: AggregateSide,
    private readonly input: AggregateInput,
    private readonly plan: AggregatePlan,
    private readonly participation: AggregateParticipation,
  ) {
    this.rows = input.sides[side].lines.map(() => ({
      metrics: zeroMetrics(),
      detail: Array<number>(PLAYER_DETAIL_SIZE).fill(0),
      boxDefensiveWins: 0,
    }));
    this.slotCount = input.sides[side].slots.length;
    this.slotLines = input.sides[side].slots.map((s) => LINE_INDEX[s.line]);
    const n = this.rows.length;
    this.attempts = Array<number>(n).fill(0);
    this.completed = Array<number>(n).fill(0);
    this.broke = Array<number>(n).fill(0);
    this.split = Array<number>(n).fill(0);
  }

  /** The plan's action weight of a line at a slot, the same value read once (T326). */
  private actionWeight(line: number, slot: number, action: MatchAction) {
    let byPair = this.actions.get(action);
    if (!byPair)
      this.actions.set(
        action,
        (byPair = Array<number>(this.rows.length * this.slotCount).fill(NaN)),
      );
    const at = line * this.slotCount + slot;
    let w = byPair[at]!;
    if (Number.isNaN(w)) {
      w = this.plan.sides[this.side].actionWeight(line, slot, action);
      byPair[at] = w;
    }
    return w;
  }

  private exposuresOf(period: AggregatePeriod) {
    let list = this.expo.get(period);
    if (!list) {
      const { from, to } = AGGREGATE_CONFIG.periods[period];
      list = exposures(this.participation, this.side, from, to);
      this.expo.set(period, list);
    }
    return list;
  }

  /** The line an incident names by his stable ID. */
  lineOf(id: string): number {
    return this.input.sides[this.side].lines.findIndex((l) => l.id === id);
  }

  spans(period: AggregatePeriod) {
    const bounds = AGGREGATE_CONFIG.periods[period];
    return this.rows.map((_, line) =>
      commonSpan(
        bounds,
        playingSpan(this.participation.stints[this.side].filter((s) => s.line === line)),
      ),
    );
  }

  /**
   * A line's share of a role over one exposure of `minutes` around `mid`. `terms[at]`, when
   * given, keeps the exposure's skill factor for the role's attribute: roles that read the same
   * attribute over the same exposure reuse it instead of reading the skill again (T285).
   */
  private share(
    line: number,
    slot: number,
    minutes: number,
    mid: number,
    role: Role,
    terms?: number[],
    at = 0,
  ) {
    let w = role.byLine[this.slotLines[slot]!]! * minutes;
    if (!(w > 0)) return 0;
    if (role.wide && this.input.sides[this.side].slots[slot]!.wide) w *= role.wide;
    if (role.action) w *= this.actionWeight(line, slot, role.action);
    let term = terms ? terms[at]! : NaN;
    if (Number.isNaN(term)) {
      if (role.call && OFFSIDE_CALL.spread > 0) {
        const own =
          this.input.access.own?.(this.side, line, role.attribute) ??
          this.input.access.skill(this.side, line, role.attribute, mid);
        term = exp((-(own - OFFSIDE_CALL.pivot) / OFFSIDE_CALL.spread) * AC.offsideCall);
      } else {
        const value = Math.max(1, this.input.access.skill(this.side, line, role.attribute, mid));
        term = pow(value / AC.attributeScale, AC.attributePower);
      }
      if (terms) terms[at] = term;
    }
    return w * term;
  }

  /** Per period and attribute: each exposure's skill factor, filled as roles read it. */
  private termsOf(period: AggregatePeriod, key: string, size: number) {
    let byAttribute = this.terms.get(period);
    if (!byAttribute) this.terms.set(period, (byAttribute = new Map()));
    let terms = byAttribute.get(key);
    if (!terms) byAttribute.set(key, (terms = Array<number>(size).fill(NaN)));
    return terms;
  }

  private cacheOf(period: AggregatePeriod) {
    let cache = this.cache.get(period);
    if (!cache) this.cache.set(period, (cache = new Map()));
    return cache;
  }

  /** A role's `share` of each of the period's exposures, in exposure order, computed once. */
  private sharesOf(period: AggregatePeriod, role: Role): readonly number[] {
    const cache = this.sharesByRole[period === 'regulation' ? 0 : 1]!;
    let out = cache[role.id];
    if (!out) {
      const list = this.exposuresOf(period);
      const terms = this.termsOf(
        period,
        role.call ? `${role.attribute}:call` : role.attribute,
        list.length,
      );
      out = Array<number>(list.length);
      for (let at = 0; at < list.length; at++) {
        const e = list[at]!;
        out[at] = this.share(e.line, e.slot, e.minutes, e.mid, role, terms, at);
      }
      cache[role.id] = out;
    }
    return out;
  }

  /** Each line's weight for a role over a period: its minutes there, by slot, role and skill. */
  weights(period: AggregatePeriod, role: Role): number[] {
    const cache = this.byRole[period === 'regulation' ? 0 : 1]!;
    let out = cache[role.id];
    if (!out) {
      // Plain doubles: the same sums as a Float64Array, without its costly creation (T326).
      out = Array<number>(this.rows.length).fill(0);
      const list = this.exposuresOf(period);
      const shares = this.sharesOf(period, role);
      for (let at = 0; at < list.length; at++) out[list[at]!.line]! += shares[at]!;
      // Nobody of the role's lines played: whoever was on the pitch, by his minutes.
      if (!out.some((w) => w > 0)) for (const e of list) out[e.line]! += e.minutes;
      cache[role.id] = out;
    }
    return out;
  }

  /** Every slot's place term in this cell, on or off the ball. */
  private placesAt(cell: number, inPossession: boolean): readonly number[] {
    this.places ??= placeTable(
      [this.plan.sides[0].shape, this.plan.sides[1].shape],
      this.side,
      this.slotCount,
    );
    return placeRow(this.places, cell, inPossession);
  }

  /**
   * The same exposure weights, bent by the role's place in this cell; each is computed once per
   * match and shared, so callers only read it.
   */
  weightsAt(
    period: AggregatePeriod,
    role: Role,
    cell: number,
    inPossession: boolean,
  ): readonly number[] {
    const base = this.weights(period, role);
    if (!this.plan.placed) return base;
    const byRole = this.placedByRole[period === 'regulation' ? 0 : 1]!;
    const byCell = (byRole[role.id] ??= Array<readonly number[] | undefined>(PLACE_ROWS).fill(
      undefined,
    ));
    const key = placeKey(cell, inPossession);
    const cached = byCell[key];
    if (cached) return cached;
    const places = this.placesAt(cell, inPossession);
    const list = this.exposuresOf(period);
    const shares = this.sharesOf(period, role);
    const out = Array<number>(this.rows.length).fill(0);
    let total = 0;
    for (let at = 0; at < list.length; at++) {
      const e = list[at]!;
      const w = shares[at]!;
      total += w;
      out[e.line]! += w * places[e.slot]!;
    }
    // Preserve `weights`' minutes-only fallback when none of the role's lines played.
    if (!(total > 0)) for (const e of list) out[e.line]! += e.minutes * places[e.slot]!;
    byCell[key] = out;
    return out;
  }

  /** Fits one class at a time; set-piece actors keep their taker, pinned feeds their passer. */
  fitMoves(
    period: AggregatePeriod,
    moves: readonly AggregateMove[],
    pinned: ReadonlyMap<number, readonly number[]>,
    winning = false,
  ): ReadonlyMap<number, readonly number[]> {
    const fitted = new Map<number, readonly number[]>();
    if (!this.plan.placed) return fitted;
    const classes = new Map<string, { index: number; group: PlaceGroup }[]>();
    moves.forEach((move, index) => {
      if (move.period !== period || (!winning && move.setPiece)) return;
      const pass = isPassKind(move.kind);
      const count = winning
        ? pass
          ? move.intercepted
          : move.attempts - move.completed
        : move.attempts - (pinned.get(index)?.length ?? 0);
      if (count <= 0) return;
      const at = pass ? cellBand(move.to) : cellBand(move.from);
      const role = winning
        ? ROLES.defend(LAST_BAND - at, pass ? 'positioning' : 'tackling')
        : moveRole(move);
      const key = winning
        ? pass
          ? 'interception'
          : 'tackle'
        : move.kind === 'cutBack'
          ? 'cross'
          : move.kind;
      const cell = winning ? opposingCell(pass ? move.to : move.from) : move.from;
      const group = {
        count,
        weights: this.weights(period, role),
        placed: this.weightsAt(period, role, cell, !winning),
      };
      const list = classes.get(key) ?? [];
      list.push({ index, group });
      classes.set(key, list);
    });
    for (const list of classes.values()) {
      const weights = fitPlaceWeights(list.map((g) => g.group));
      list.forEach((g, i) => fitted.set(g.index, weights[i]!));
    }
    return fitted;
  }

  /** Lines present in a minute, with their slot. */
  present(minute: number): readonly { line: number; slot: number }[] {
    let out = this.presence.get(minute);
    if (!out) {
      const list: { line: number; slot: number }[] = [];
      for (const s of this.participation.stints[this.side])
        if (s.from < minute && s.to >= minute) list.push({ line: s.line, slot: s.slot });
      out = list.sort((a, b) => a.line - b.line);
      this.presence.set(minute, out);
    }
    return out;
  }

  /** A line present in `minute` drawn by a role, never one of `except`. */
  pickAt(
    r: Rng,
    minute: number,
    role: Role,
    except: readonly number[] = [],
    cell?: number,
    inPossession = true,
  ): number {
    const here = this.present(minute).filter((p) => !except.includes(p.line));
    const places =
      this.plan.placed && cell !== undefined ? this.placesAt(cell, inPossession) : undefined;
    const weights = here.map(
      (p) => this.share(p.line, p.slot, 1, minute - 0.5, role) * (places ? places[p.slot]! : 1),
    );
    let i = weightedIndex(r, weights);
    if (i < 0) i = Math.floor(r() * here.length);
    return here[i]!.line;
  }

  /** The best taker present in `minute`: outfielders first, the keeper only when alone. */
  takerAt(minute: number, key: TakerKey): number {
    const here = this.present(minute);
    const outfield = here.filter((p) => p.slot !== 0);
    const pool = outfield.length ? outfield : here;
    let best = pool[0]!.line,
      value = -Infinity;
    for (const p of pool) {
      let v = 0;
      for (const [attribute, w] of TAKER[key])
        v += w * this.input.access.skill(this.side, p.line, attribute, minute - 0.5);
      if (v > value || (v === value && p.line < best)) [best, value] = [p.line, v];
    }
    return best;
  }

  /** Each line's minutes as the period's taker: the set-piece groups' weights. */
  takerWeights(period: AggregatePeriod, key: TakerKey): number[] {
    const cache = this.cacheOf(period);
    let out = cache.get(key);
    if (!out) {
      out = Array<number>(this.rows.length).fill(0);
      const { from, to } = AGGREGATE_CONFIG.periods[period];
      const bounds = [
        ...new Set([
          from,
          to,
          ...this.participation.stints[this.side].flatMap((s) => [s.from, s.to]),
        ]),
      ]
        .filter((b) => b >= from && b <= to)
        .sort((a, b) => a - b);
      for (let i = 1; i < bounds.length; i++) {
        const a = bounds[i - 1]!,
          b = bounds[i]!;
        if (b > a) out[this.takerAt(a + 1, key)]! += b - a;
      }
      cache.set(key, out);
    }
    return out;
  }

  /** The keeper in goal in a minute; anyone present if nobody keeps it. */
  keeperAt(minute: number): number {
    const here = this.present(minute);
    return (here.find((p) => p.slot === 0) ?? here[0]!).line;
  }
}

/**
 * Splits `k` over `counts` so that no part exceeds its count: a hypergeometric draw, unit by unit
 * when there are few units, otherwise by clamped sequential binomials.
 */
function within(r: Rng, k: number, counts: readonly number[], out: number[]): number[] {
  // Into a buffer built like multinomialDraw's result, so both arrays this splits share one
  // element kind; zeroed first, the same draws as a fresh array (T326).
  let total = 0;
  for (let i = 0; i < counts.length; i++) {
    out[i] = 0;
    total += counts[i]!;
  }
  if (k <= 0) return out;
  if (k <= 4) {
    for (let unit = 0; unit < k; unit++) {
      let u = Math.floor(r() * total);
      for (let i = 0; i < counts.length; i++) {
        const free = counts[i]! - out[i]!;
        if (u < free) {
          out[i]!++;
          break;
        }
        u -= free;
      }
      total--;
    }
    return out;
  }
  for (let i = 0; i < counts.length && k > 0; i++) {
    const c = counts[i]!;
    if (c === 0) continue;
    const low = Math.max(0, k - (total - c)),
      high = Math.min(c, k);
    const x = Math.min(high, Math.max(low, binomialDraw(r, c, k / total)));
    out[i] = x;
    k -= x;
    total -= c;
  }
  return out;
}

/** A move group without pinned completions. */
const NO_PINS: readonly number[] = [];

/**
 * Player lines of one match from its team facts and participation (→MATCH-26/27): shots and their
 * key passes at their minutes, every move group, the ball won from the opponent, saves, fouls
 * committed and won, cards and minutes — each counted for players present, adding up exactly to
 * the side's row. Returns each side's lines in record order and the shot credits. A `trace`, when
 * given, receives a copy of every split drawn (T819); it changes no draw and no fact.
 */
export function attributePlayerFacts(
  input: AggregateInput,
  plan: AggregatePlan,
  participation: AggregateParticipation,
  facts: AggregateTeamFacts,
  streams: AggregateStreams,
  trace?: AggregateAttributionTrace,
): AggregatePlayerFacts {
  const sides = [
    new SideLines(0, input, plan, participation),
    new SideLines(1, input, plan, participation),
  ] as const;
  const credits: AggregateShotCredit[] = [];
  if (trace)
    for (const side of [0, 1] as const) {
      const ledger = facts.ledger.sides[side];
      if (trace.moves[side].length === 0)
        for (let i = 0; i < ledger.moves.length; i++) trace.moves[side].push(emptyTraceMove());
      if (trace.fouls[side].length === 0)
        for (let i = 0; i < ledger.fouled.length; i++)
          trace.fouls[side].push({ booked: [], fouled: [], fouler: [] });
    }
  for (const period of facts.ledger.periods)
    for (const side of [0, 1] as const)
      attributeSide(
        sideDraw(streams, 'attribution', side, period),
        period,
        side,
        sides,
        facts,
        participation,
        credits,
        trace,
        plan.placed,
        plan.placed ? sideDraw(streams, 'fouls', side, period) : undefined,
      );
  for (const x of participation.incidents) {
    const d = sides[x.side].rows[sides[x.side].lineOf(x.player)]!.detail;
    creditCard(d, x.kind);
  }
  if (trace) {
    if (participation.incidents.length)
      trace.incidents = participation.incidents.map((x) => ({
        line: sides[x.side].lineOf(x.player),
        ...(x.other !== undefined && { other: sides[x.side].lineOf(x.other) }),
      }));
    // setPieceShots creates penalties in foul-group order, within each period. No draw is added.
    const penalties: NonNullable<AggregateAttributionTrace['penalties']> = [];
    for (const side of [0, 1] as const) {
      const ledger = facts.ledger.sides[side];
      for (const period of facts.ledger.periods) {
        const shots = ledger.shots
          .map((shot, i) => ({ shot, i }))
          .filter((s) => s.shot.period === period && s.shot.kind === 'penalty');
        let at = 0;
        ledger.fouled.forEach((f, group) => {
          if (f.period !== period) return;
          for (let foul = 0; foul < f.penalties; foul++)
            penalties.push({ side, group, foul, shot: shots[at++]!.i });
        });
      }
    }
    if (penalties.length) trace.penalties = penalties;
  }
  const out: [AggregateLine[], AggregateLine[]] = [[], []];
  for (const side of [0, 1] as const) {
    const minutes = playedMinutes(participation, side);
    for (const line of recordLines(input, participation, side)) {
      const row = sides[side].rows[line]!;
      row.metrics[M.minutes] = minutes.get(line) ?? 0;
      out[side].push({ line, ...row });
    }
  }
  return { sides: out, shots: credits.sort((a, b) => a.side - b.side || a.shot - b.shot) };
}

function attributeSide(
  r: Rng,
  period: AggregatePeriod,
  side: AggregateSide,
  sides: readonly [SideLines, SideLines],
  facts: AggregateTeamFacts,
  participation: AggregateParticipation,
  credits: AggregateShotCredit[],
  trace: AggregateAttributionTrace | undefined,
  placed: boolean,
  causalDraw?: Rng,
) {
  const own = sides[side],
    opp = sides[side === 0 ? 1 : 0];
  const ledger = facts.ledger.sides[side];
  // A penalty's cause fixes its clock before the kick's participants are drawn. Other
  // fixtures retain the shots-first stream order, including the unplaced revisions.
  const earlyFouls =
    placed && ledger.shots.some((s) => s.period === period && s.kind === 'penalty');
  function attributeFouls(draw: Rng = r) {
    // Fouls the opponent committed on this side: a booked foul is his, then the rest by weight.
    const { from, to } = AGGREGATE_CONFIG.periods[period];
    const fouls = ledger.fouled.filter((f) => f.period === period);
    const left = fouls.map((f) => f.n);
    const bookedCounts = fouls.map(() => 0);
    const kicks = ledger.shots.filter((s) => s.period === period && s.kind === 'penalty');
    let kickAt = 0;
    const penaltyShots = fouls.map((f) => {
      const shots = kicks.slice(kickAt, kickAt + f.penalties);
      kickAt += f.penalties;
      return shots;
    });
    /** With a trace, each row's entry, found by its index in the ledger's `fouled`. */
    const foulTrace: AggregateTraceFouls[] | undefined =
      trace && fouls.map((f) => trace.fouls[side][ledger.fouled.indexOf(f)]!);
    const booked = participation.incidents.filter(
      (x) =>
        x.side !== side &&
        x.kind !== 'sub' &&
        x.kind !== 'injury' &&
        x.reason !== 'dissent' &&
        x.minute > from &&
        x.minute <= to,
    );
    for (const card of booked) {
      const i = weightedIndex(draw, left);
      if (i < 0) break;
      left[i]!--;
      const f = fouls[i]!;
      const kick = penaltyShots[i]![bookedCounts[i]!];
      if (placed && kick) kick.minute = card.minute;
      bookedCounts[i]!++;
      opp.rows[opp.lineOf(card.player)]!.detail[PD.fouls]!++;
      const fouled = own.pickAt(draw, card.minute, ROLES.carry(cellBand(f.cell)), [], f.cell);
      own.rows[fouled]!.detail[PD.foulsWon]!++;
      foulTrace?.[i]!.booked.push({
        fouler: opp.lineOf(card.player),
        fouled,
        incident: participation.incidents.indexOf(card),
      });
    }
    fouls.forEach((f, i) => {
      const k = left[i]!;
      if (k === 0) return;
      const band = cellBand(f.cell);
      const role = ROLES.defend(LAST_BAND - band, 'tackling');
      if (placed && f.penalties) {
        const fouledLines = own.rows.map(() => 0),
          foulerLines = opp.rows.map(() => 0);
        const pairs: { actor: number; other: number }[] = [];
        for (const kick of penaltyShots[i]!.slice(bookedCounts[i])) {
          const actor = own.pickAt(draw, kick.minute, ROLES.carry(band), [], f.cell);
          const other = opp.pickAt(draw, kick.minute, role, [], opposingCell(f.cell), false);
          fouledLines[actor]!++;
          foulerLines[other]!++;
          pairs.push({ actor, other });
        }
        fouledLines.forEach((x, line) => (own.rows[line]!.detail[PD.foulsWon]! += x));
        foulerLines.forEach((x, line) => (opp.rows[line]!.detail[PD.fouls]! += x));
        if (foulTrace)
          Object.assign(foulTrace[i]!, { fouled: fouledLines, fouler: foulerLines, pairs });
        return;
      }
      const fouledLines = multinomialDraw(
        draw,
        k,
        own.weightsAt(period, ROLES.carry(band), f.cell, true),
      );
      const foulerLines = multinomialDraw(
        draw,
        k,
        opp.weightsAt(period, role, opposingCell(f.cell), false),
      );
      if (placed) {
        const pairs = pairParticipants(
          fouledLines,
          foulerLines,
          own.spans(period),
          opp.spans(period),
          opp.weightsAt(period, role, opposingCell(f.cell), false),
          (weights) => weightedIndex(draw, weights),
        );
        foulerLines.fill(0);
        for (const pair of pairs) foulerLines[pair.other]!++;
        if (foulTrace) foulTrace[i]!.pairs = pairs;
      }
      fouledLines.forEach((x, line) => (own.rows[line]!.detail[PD.foulsWon]! += x));
      foulerLines.forEach((x, line) => (opp.rows[line]!.detail[PD.fouls]! += x));
      if (foulTrace) {
        foulTrace[i]!.fouled = fouledLines.slice();
        foulTrace[i]!.fouler = foulerLines.slice();
      }
    });
  }
  if (earlyFouls) attributeFouls(causalDraw);
  // Shots first: their minute fixes who could take them and who could have made them.
  const pinned = new Map<number, number[]>();
  ledger.shots.forEach((shot, index) => {
    if (shot.period !== period) return;
    const move = shot.source >= 0 ? ledger.moves[shot.source]! : undefined;
    let shooter: number, passer: number | undefined;
    if (shot.kind === 'penalty') shooter = own.takerAt(shot.minute, 'penalty');
    else if (!move) shooter = own.takerAt(shot.minute, 'freeKick');
    else if (!isPassKind(move.kind)) shooter = own.pickAt(r, shot.minute, shooterRole(shot));
    else {
      passer = move.setPiece
        ? own.takerAt(shot.minute, move.setPiece === 'corner' ? 'corner' : 'freeKick')
        : own.pickAt(r, shot.minute, moveRole(move));
      shooter = own.pickAt(r, shot.minute, shooterRole(shot), [passer]);
    }
    if (move) {
      const actor = passer ?? shooter;
      pinned.set(shot.source, [...(pinned.get(shot.source) ?? []), actor]);
    }
    creditShot(
      own.rows[shooter]!,
      passer === undefined ? undefined : own.rows[passer]!,
      shot.outcome === 'save' ? opp.rows[opp.keeperAt(shot.minute)]! : undefined,
      shot,
    );
    credits.push({
      side,
      shot: index,
      minute: shot.minute,
      shooter,
      ...(passer !== undefined && { passer }),
    });
  });
  // Every move group of the period: pinned completions, then the rest by weight.
  const n = own.rows.length;
  /** Loose balls the opponent recovered in its high-turnover zone: band played to, count. */
  const loose: number[] = [];
  /** With a trace, the move index of each pushed loose entry, beside `loose`. */
  const looseMoves: number[] | undefined = trace && [];
  const looseActors: number[][] = [];
  const ownSpans = placed ? own.spans(period) : [];
  const oppSpans = placed ? opp.spans(period) : [];
  const moveTrace = trace?.moves[side];
  const actorWeights = own.fitMoves(period, ledger.moves, pinned);
  const winnerWeights = opp.fitMoves(period, ledger.moves, pinned, true);
  // Revisions through 10 retain the original draws and order (T285).
  for (let index = 0; index < ledger.moves.length; index++) {
    const move = ledger.moves[index]!;
    if (move.period !== period) continue;
    const pins = pinned.get(index) ?? NO_PINS;
    const weights =
      actorWeights.get(index) ??
      (move.setPiece
        ? own.takerWeights(period, move.setPiece === 'corner' ? 'corner' : 'freeKick')
        : own.weights(period, moveRole(move)));
    const attempts = multinomialInto(r, move.attempts - pins.length, weights, own.attempts);
    const completed = within(r, move.completed - pins.length, attempts, own.completed);
    for (const line of pins) {
      attempts[line]!++;
      completed[line]!++;
    }
    const broke = within(r, move.lineBreaking, completed, own.broke);
    const traits = moveTraits(move);
    for (let line = 0; line < n; line++)
      if (attempts[line]! > 0)
        creditMove(own.rows[line]!, traits, attempts[line]!, completed[line]!, broke[line]!);
    const recorded = moveTrace?.[index];
    // Without a trace, only offside pairs are needed for the failed-attempt deductions below.
    let offsidePairs = recorded?.offsidePairs;
    if (recorded) {
      recorded.attempts = attempts.slice();
      recorded.completed = completed.slice();
      recorded.broke = broke.slice();
    }
    if (move.offside > 0) {
      let offside: number[];
      if (placed) {
        offside = own.split.fill(0);
        const failed = attempts.map((a, line) => a - completed[line]!);
        const receivers = own.weightsAt(period, ROLES.offside, move.to, true);
        offsidePairs = [];
        if (recorded) recorded.offsidePairs = offsidePairs;
        for (let k = 0; k < move.offside; k++) {
          const actor = weightedIndex(r, failed);
          failed[actor]!--;
          const eligible = receivers.map((w, line) => {
            const span = commonSpan(ownSpans[actor]!, ownSpans[line]!);
            return line !== actor && span.to > span.from ? w : 0;
          });
          const receiver = weightedIndex(r, eligible);
          offside[receiver]!++;
          offsidePairs.push({ actor, receiver });
        }
      } else {
        offside = multinomialInto(r, move.offside, own.weights(period, ROLES.offside), own.split);
      }
      for (let line = 0; line < offside.length; line++)
        own.rows[line]!.detail[PD.offsides]! += offside[line]!;
      if (recorded) recorded.offside = offside.slice();
    }
    // This is the same failed-attempt order the detail expands, after its explicit offsides.
    const failures = placed ? attempts.map((a, line) => a - completed[line]!) : [];
    if (offsidePairs) for (const pair of offsidePairs) failures[pair.actor]!--;
    // The failed attempts laid out line by line, `failures[line]` each: how many of positions
    // `offset`..`offset + count` fall on each line, read without building the layout (T983).
    const actorCounts = (offset: number, count: number) => {
      const counts = own.rows.map(() => 0);
      const end = offset + count;
      let start = 0;
      for (let line = 0; line < failures.length && start < end; line++) {
        const next = start + failures[line]!;
        const from = Math.max(start, offset),
          to = Math.min(next, end);
        if (to > from) counts[line]! += to - from;
        start = next;
      }
      return counts;
    };
    // The ball won from this group: interceptions where the pass was played to, tackles on a
    // failed carry or take-on where it started; in the winner's high-turnover zone (MATCH-13) each
    // starts a high turnover, as does a loose ball recovered there (ledger.ts `looseBalls`).
    const pass = traits.pass;
    if (pass && mirrorBand(traits.toBand) >= COUNTER_ZONES.highTurnover) {
      const k = looseBalls(move);
      if (k > 0) {
        loose.push(traits.toBand, k);
        looseMoves?.push(index);
        if (placed)
          looseActors.push(actorCounts(move.intercepted + move.outTouch + move.outByline, k));
      }
    }
    const won = pass ? move.intercepted : move.attempts - move.completed;
    if (won > 0) {
      const at = pass ? traits.toBand : traits.fromBand;
      const cell = pass ? move.to : move.from;
      const role = ROLES.defend(LAST_BAND - at, pass ? 'positioning' : 'tackling');
      const split = multinomialInto(
        r,
        won,
        winnerWeights.get(index) ?? opp.weights(period, role),
        opp.split,
      );
      if (placed) {
        const actors = actorCounts(0, won);
        if (recorded || !canPairInLineOrder(actors, split, ownSpans, oppSpans)) {
          const pairs = pairParticipants(
            actors,
            split,
            ownSpans,
            oppSpans,
            winnerWeights.get(index) ?? opp.weights(period, role),
            (weights) => weightedIndex(r, weights),
          );
          split.fill(0);
          for (const pair of pairs) split[pair.other]!++;
          if (recorded) recorded.wins = pairs;
        }
      }
      if (recorded) recorded.won = split.slice();
      for (let line = 0; line < split.length; line++) {
        const k = split[line]!;
        if (k === 0) continue;
        creditWin(opp.rows[line]!, pass, cell, k);
      }
    }
  }
  if (!earlyFouls) attributeFouls();
  // Who recovered the loose balls, drawn last so every split above keeps its draws (T327).
  for (let i = 0; i < loose.length; i += 2) {
    const role = ROLES.defend(LAST_BAND - loose[i]!, 'positioning');
    const recovered = multinomialDraw(r, loose[i + 1]!, opp.weights(period, role));
    if (
      placed &&
      (trace || !canPairInLineOrder(looseActors[i / 2]!, recovered, ownSpans, oppSpans))
    ) {
      const pairs = pairParticipants(
        looseActors[i / 2]!,
        recovered,
        ownSpans,
        oppSpans,
        opp.weights(period, role),
        (weights) => weightedIndex(r, weights),
      );
      recovered.fill(0);
      for (const pair of pairs) recovered[pair.other]!++;
      if (looseMoves) moveTrace![looseMoves[i / 2]!]!.recoveries = pairs;
    }
    recovered.forEach((x, line) => (opp.rows[line]!.detail[PD.highTurnovers]! += x));
    if (looseMoves) moveTrace![looseMoves[i / 2]!]!.recovered = recovered.slice();
  }
}

function emptyTraceMove(): AggregateTraceMove {
  return { attempts: [], completed: [], broke: [], offside: [], won: [], recovered: [] };
}
