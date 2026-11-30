// The signing config, need type and the helpers shared by the signing files; imports no orchestration module.
import { SQUAD_TARGET } from './squad-size';
import type {
  Line,
  Player,
  Position,
  ScoutOffer,
  SigningRequest,
  TransferBid,
  World,
} from '../../contracts/src/types';
import { LINE_MINIMUM, lineOf } from './player';
import { currentDay } from './calendar';
import { activePlayers, lineOfPlayer, formationOf, slotOvr, unhappyPenalty } from './player-state';
import { ownStarters } from './world';
import { transferWindowDays } from './transfer-window';
import { RECRUITMENT_LOOKS } from './delegation-info';

/**
 * The 단장's signings with transfers delegated (→CLUB-33, →STAFF-20): what a squad must hold before he
 * looks for upgrades, and how often he looks while a window is open.
 */
export const SIGNING_CONFIG = {
  /**
   * He looks on a window's opening day and every `lookDays`th day after it, and a look makes moves
   * until his pending bids reach `pendingByStep` by the 선수 영입 step he acts on (1–5): 1 at 적당히
   * and below, 2 at 넉넉히, 3 at 아낌없이 (→CLUB-33). The numbers live in the read leaf the pages
   * explaining them share.
   */
  ...RECRUITMENT_LOOKS,
  lineMinimum: LINE_MINIMUM,
  squadMinimum: SQUAD_TARGET,
  /**
   * Above this many players less the listed, a 단장 who makes room lists surplus players down to
   * it at a regular look (→CLUB-33); each step's upgrade room is its stance's (→ECON-33).
   */
  trimSquad: 24,
  /** The youngest a player he lists to make room may be. */
  trimAge: 24,
  /**
   * The money bar (→CLUB-33): the highest OVR whose market wage at our division for a player aged
   * `barAge`, for the step's loss runway plus one season, fits the capital the runway test leaves.
   */
  barAge: 27,
  /** A non-starter more than this far below the bar is listed to make room for a dearer one. */
  barGap: 8,
  /** A shortlisted candidate must beat a slot's starter there by this much to be requested. */
  requestMargin: 5,
  /** The level a candidate must play a slot's position at to fit it: 준수 (→PLAYER-4). */
  fitLevel: 2,
  requestLimit: 3,
  /** Trust a manager loses when a window closes with none of his requests met. */
  unmetTrust: 3,
  /**
   * The 단장's wage offer (→CLUB-41): the highest step of a player's demand he offers, by the
   * 선수 영입 step he acts on (1–5), and the player's chance the smallest step offered must reach.
   */
  wageCeiling: [1, 1, 1.25, 1.5, 2] as readonly number[],
  termsChance: 0.6,
};

export type Offer = ScoutOffer;
/**
 * Why the 단장 wants a player: a short role, or an upgrade over a slot's measure; `requested` when
 * the manager asked for the role (→CLUB-33).
 */
export type SigningNeed = (
  | { kind: 'short'; line: Line; count: number; minimum: number; squad: number }
  | { kind: 'replacement'; line: Line; playerId: string }
  | {
      kind: 'upgrade';
      line: Line;
      slot: number;
      position: Position;
      /** Who stands as the slot's measure: its starter, or a signing still settling in there. */
      measure: Player;
      /** What the measure is worth at the slot. */
      level: number;
      margin: number;
    }
) & { requested?: SigningRequest };
/** Whether a player fits a slot request: he plays its position at 준수 or better (→CLUB-33). */
export const playsAt = (p: Player, position: Position) =>
  (p.positions[position] ?? 0) >= SIGNING_CONFIG.fitLevel;
/** What a player would be worth at a formation slot: OVR there × his level, adaptation left out. */
export const atSlot = (w: World, p: Player, slot: number) =>
  slotOvr(p, formationOf(w.tactic)[slot]!);
/** Whether a joining player meets a request (→CLUB-33): his line for a short one, else the slot's position. */
export const meetsRequest = (request: SigningRequest, p: Player) =>
  request.position ? playsAt(p, request.position) : request.line === lineOfPlayer(p);

export const isOpen = (bid: TransferBid) => bid.status === 'pending' || bid.status === 'countered';
/** The opening day of the window open on `day`. */
export function windowOpening(w: World, day: number) {
  const d = transferWindowDays(w.year);
  return day <= d.summerClose ? d.summerOpen : d.winterOpen;
}
/** The bids of this window, the owner's and the 단장's. */
export function windowBids(w: World, day: number) {
  const opening = windowOpening(w, day);
  return (w.bids || []).filter(
    (bid) => bid.direction === 'out' && bid.year === w.year && bid.day >= opening,
  );
}
/**
 * Our players who joined in the window open on `day` and are still here, whoever signed them and
 * however (a fee, a free signing or a loan, →CLUB-33): every arrival since its opening.
 */
export function joinedThisWindow(w: World, day = currentDay(w)): Player[] {
  const opening = windowOpening(w, day),
    arrived = new Set(
      (w.recruitmentArrivals ?? [])
        .filter(({ at }) => at.year === w.year && at.day >= opening && at.day <= day)
        .map(({ player }) => player),
    );
  return activePlayers(w).filter((p) => arrived.has(p.id));
}

export type ShortNeed = Extract<SigningNeed, { kind: 'short' }>;
export type UpgradeNeed = Extract<SigningNeed, { kind: 'upgrade' }>;
/**
 * The XI with each starter's slot, line and OVR where he plays: the formation slot's position and
 * role, at his level there, adaptation left out (→CLUB-33).
 */
export function lineStarters(w: World) {
  const slots = formationOf(w.tactic);
  return ownStarters(w).map((p, i) => ({
    p,
    slot: i,
    line: lineOf(slots[i]!.position),
    value: slotOvr(p, slots[i]!) + unhappyPenalty(p),
  }));
}
/**
 * How an upgrade is measured (→CLUB-33). `signed`, in force: a player who joined in this window and
 * plays the slot's position stands as its measure when he beats its starter there, each such player
 * for one slot only, so a signing still settling in (→PLAYER-11) closes the slot he was bought for.
 * `starter`, the reading released before T804, measures a slot by its starter alone; it stays only
 * for measurement scripts (`scripts/seller-spread.ts --setting starter`).
 */
export const UPGRADE_MEASURE: { inForce: 'starter' | 'signed' } = { inForce: 'signed' };
