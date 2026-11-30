// The scouted shortlist and the manager's signing requests (→CLUB-33), and the entry to the 단장's signings:
//   signing-core.ts        SIGNING_CONFIG, SigningNeed and the helpers the others share
//   signing-needs.ts       short roles, the plan's verdict, his wage offer, the need in words
//   signing-money-bar.ts   the money bar, upgrade needs, pending-bid caps, making room
//   director-signings.ts   his bid cycle: free signings, staff bids, haggles, request pursuit
// Every symbol of those files is re-exported here, so imports of './signings' keep working.
import { message as sourceMessage } from '../../contracts/src/messages';
import { closeNeedFor } from './replacements';
import { registrationRoom } from './registration';
import { careerDate, markHistoric, openEmployment, retainPerson } from './person-careers';
import { movePerson } from './npc-continuity';
import type { Player, SigningRequest, World } from '../../contracts/src/types';
import { lineOf, requestLabel } from './player';
import { currentDay, ROUND_INTERVAL_DAYS, SEASON_ROUNDS } from './calendar';
import { MARKET_REFRESH_ROUNDS } from './managerMarket';
import { clamp, compareIds } from './primitives';
import { activePlayers, lineOfPlayer, overall, formationOf } from './player-state';
import { joinClub, ownStarters } from './world';
import { pushInbox } from './inbox';
import { isForeignCandidate, transferOffers } from './scout-search';
import { transferWindowDays } from './transfer-window';
import {
  atSlot,
  lineStarters,
  meetsRequest,
  playsAt,
  SIGNING_CONFIG,
  windowBids,
  type Offer,
  type SigningNeed,
} from './signing-core';
import { shortLines } from './signing-needs';

export { requestLabel } from './player';
export * from './signing-core';
export * from './signing-needs';
export * from './signing-money-bar';
export * from './director-signings';

/** Ability and potential first, then free status and stable id. */
const byCandidate = (a: Offer, b: Offer) =>
  overall(b.player) - overall(a.player) ||
  b.player.potential - a.player.potential ||
  Number(b.freeAgent) - Number(a.freeAgent) ||
  compareIds(a.player.id, b.player.id);
/**
 * The candidates for a need (→CLUB-33): the manager's pick, then the rest of the shortlist, then
 * the others of `offers` (the players within the scout's reach), each by ability, potential, free
 * status and id. With `byGain` (an upgrade at 넉넉히 and 아낌없이) everyone after the manager's pick
 * comes by how far he beats the slot's measure there, then in that order.
 */
export function candidates(
  w: World,
  offers: Offer[],
  need: SigningNeed,
  tried: Set<string>,
  byGain = false,
  squad: World = w,
) {
  const listed = new Set(shortlistOffers(w).map(({ offer }) => offer.player.id)),
    pick = need.requested?.pick,
    rank = (offer: Offer) =>
      offer.player.id === pick ? 0 : byGain || listed.has(offer.player.id) ? 1 : 2;
  return offers
    .map((offer, index) => ({ offer, index }))
    .filter(
      ({ offer }) =>
        offer.available &&
        !offer.player.loanUntil &&
        !tried.has(offer.player.id) &&
        (need.kind !== 'upgrade'
          ? lineOfPlayer(offer.player) === need.line
          : playsAt(offer.player, need.position) &&
            atSlot(w, offer.player, need.slot) >= need.level + need.margin) &&
        !registrationRoom(squad, { ...offer.player, joined: w.year }),
    )
    .map((entry) => ({
      ...entry,
      gain:
        byGain && need.kind === 'upgrade'
          ? atSlot(w, entry.offer.player, need.slot) - need.level
          : 0,
    }))
    .sort(
      (a, b) => rank(a.offer) - rank(b.offer) || b.gain - a.gain || byCandidate(a.offer, b.offer),
    );
}

/** Existing suitability/availability ordering for a logical manager request. */
export function requestCandidates(w: World, request: SigningRequest) {
  const day = currentDay(w),
    tried = new Set(windowBids(w, day).map((bid) => bid.playerId));
  const starter = request.slot === undefined ? undefined : ownStarters(w)[request.slot];
  const need: SigningNeed =
    request.kind === 'upgrade' && starter && request.slot !== undefined && request.position
      ? {
          kind: 'upgrade',
          line: request.line,
          slot: request.slot,
          position: request.position,
          measure: starter,
          level: atSlot(w, starter, request.slot),
          margin: SIGNING_CONFIG.requestMargin,
          requested: request,
        }
      : {
          kind: 'short',
          line: request.line,
          count: 0,
          minimum: SIGNING_CONFIG.lineMinimum[request.line],
          squad: activePlayers(w).length,
          requested: request,
        };
  if (request.kind === 'upgrade' && need.kind !== 'upgrade') return [];
  return candidates(w, transferOffers(w), need, tried);
}
/** The market list's candidates that are still on it and free to join, best first per role. */
function listable(w: World) {
  return transferOffers(w)
    .map((offer, index) => ({ offer, index }))
    .filter(({ offer }) => offer.available && !offer.player.loanUntil);
}
/**
 * The shortlist as it stands (→CLUB-33): this season's entries still on the market list and free
 * to join, in their order, with their index in the list.
 */
export function shortlistOffers(w: World) {
  const s = w.shortlist;
  if (!s || s.year !== w.year) return [];
  const offers = listable(w);
  return s.entries.flatMap((entry) =>
    offers.filter(({ offer }) => offer.player.id === entry.playerId),
  );
}
/** This season's requests, each pick kept only while that player is still shortlisted. */
export function signingRequests(w: World): SigningRequest[] {
  const s = w.shortlist;
  if (!s || s.year !== w.year) return [];
  const listed = new Set(shortlistOffers(w).map(({ offer }) => offer.player.id));
  return s.requests.map(({ pick, ...request }) =>
    pick && listed.has(pick) ? { ...request, pick } : request,
  );
}
/**
 * The manager's pick among the shortlisted who fit a request (→CLUB-33): the ablest (at the slot,
 * for a slot request), then potential; a 육성형 manager or one with the youth trait the highest
 * potential aged 23 or under first.
 */
function managerPick(w: World, listed: Offer[], request: Omit<SigningRequest, 'pick'>) {
  const pool = listed.filter((offer) => meetsRequest(request, offer.player));
  const ability = (p: Player) =>
    request.slot === undefined ? overall(p) : Math.round(atSlot(w, p, request.slot));
  const youngFirst = w.manager.style === 'developer' || w.manager.trait === 'youth';
  const young = youngFirst
    ? pool
        .filter((offer) => w.year - offer.player.born <= 23)
        .sort(
          (a, b) =>
            b.player.potential - a.player.potential ||
            ability(b.player) - ability(a.player) ||
            compareIds(a.player.id, b.player.id),
        )[0]
    : undefined;
  return (
    young ??
    [...pool].sort(
      (a, b) =>
        ability(b.player) - ability(a.player) ||
        b.player.potential - a.player.potential ||
        compareIds(a.player.id, b.player.id),
    )[0]
  )?.player.id;
}
/**
 * The manager's requests (→CLUB-33): every short line, then the slot of his formation whose starter
 * a shortlisted candidate who plays its position at 준수 or better beats by the most there (OVR at
 * the slot × level, adaptation left out), when by 5 or more; at most three, each with his pick.
 * An interim asks for nothing.
 */
function managerRequests(w: World, listed: Offer[]): SigningRequest[] {
  if (w.manager.interim) return [];
  const requests: Omit<SigningRequest, 'pick'>[] = shortLines(w).map(({ line }) => ({
    line,
    kind: 'short',
  }));
  const slots = formationOf(w.tactic);
  let upgrade: { slot: number; by: number } | undefined;
  for (const starter of lineStarters(w)) {
    const position = slots[starter.slot]!.position;
    if (requests.some((request) => request.line === starter.line)) continue;
    for (const offer of listed) {
      if (!playsAt(offer.player, position)) continue;
      const by = atSlot(w, offer.player, starter.slot) - starter.value;
      if (by >= SIGNING_CONFIG.requestMargin && (!upgrade || by > upgrade.by))
        upgrade = { slot: starter.slot, by };
    }
  }
  if (upgrade) {
    const position = slots[upgrade.slot]!.position;
    requests.push({ line: lineOf(position), kind: 'upgrade', slot: upgrade.slot, position });
  }
  return requests.slice(0, SIGNING_CONFIG.requestLimit).map((request) => {
    const pick = managerPick(w, listed, request);
    return pick ? { ...request, pick } : request;
  });
}
/**
 * The chief scout's draw (→CLUB-33), on a window's opening day and after every 4th league round:
 * his list (→CLUB-51), his reach's count per line with its places abroad, by the sporting measures,
 * free status and id, as 영입's rows shape it, with the manager's requests. A window's
 * requests stay as they were at its opening.
 */
export function drawShortlist(w: World) {
  const listed = listable(w).map(({ offer }) => offer);
  const window = w.shortlist?.window;
  w.shortlist = {
    year: w.year,
    day: currentDay(w),
    entries: listed.map((offer) => ({
      playerId: offer.player.id,
      line: lineOfPlayer(offer.player),
    })),
    requests: managerRequests(w, listed),
    ...(window ? { window } : {}),
  };
}
/**
 * When the chief scout draws next (→CLUB-33): the winter window's opening or the next 4th league
 * round, whichever comes first, else the next season's first day.
 */
export function nextShortlistDraw(w: World): { year: number; day: number } {
  const day = currentDay(w),
    round = (Math.floor(w.round / MARKET_REFRESH_ROUNDS) + 1) * MARKET_REFRESH_ROUNDS,
    days = [
      transferWindowDays(w.year).winterOpen,
      ...(round <= SEASON_ROUNDS ? [round * ROUND_INTERVAL_DAYS] : []),
    ].filter((next) => next > day);
  return days.length ? { year: w.year, day: Math.min(...days) } : { year: w.year + 1, day: 0 };
}
/** A window opens: the chief scout draws, and the requests become the window's (→CLUB-33). */
export function openShortlistWindow(w: World) {
  drawShortlist(w);
  const s = w.shortlist!;
  delete s.window;
  if (s.requests.length)
    s.window = {
      year: w.year,
      opening: s.day,
      manager: w.manager.id,
      // The window keeps what was asked, not the picks.
      requests: s.requests.map((request) => {
        const asked = { ...request };
        delete asked.pick;
        return asked;
      }),
    };
}
/**
 * A player joined the squad: he starts to settle (→PLAYER-11), and a request he fits is met for the
 * window (→CLUB-33): a short line's, or a slot's whose position he plays at 준수 or better.
 */
export function noteSigning(w: World, player: Player, sourceClub?: string) {
  const source = sourceClub ? w.clubs.find((club) => club.id === sourceClub) : undefined;
  // Establish the real seller before moving a previously unretained player, including his loan
  // parent. Reads never enroll players; only the completed move opens this employment fact.
  if (source) {
    retainPerson(w, player, source.id);
    openEmployment(w, player.id, 'player', source.id);
  }
  const foreign = isForeignCandidate(w, player.id, source?.id);
  closeNeedFor(w, player);
  movePerson(w, player, w.playerClub, true, player.loanUntil);
  (w.recruitmentArrivals ??= []).push({
    player: player.id,
    name: player.name,
    position: player.position,
    positions: { ...player.positions },
    at: careerDate(w),
  });
  // The arrival is a retained recruitment record naming him (→HIST-25).
  markHistoric(w, player.id);
  joinClub(player, foreign ? 'abroad' : 'domestic', w.year, player.graduate === true);
  const window = w.shortlist?.window;
  if (
    window &&
    window.year === w.year &&
    window.requests.some((request) => meetsRequest(request, player))
  )
    window.met = true;
}
/**
 * The day after a window closes (→CLUB-33, →STAFF-5): the manager whose requests saw no player of
 * a requested role join in the window loses 3 trust, whoever held transfers, and the inbox says
 * so; a met request gains nothing.
 */
export function judgeRequests(w: World) {
  const s = w.shortlist,
    window = s?.window;
  if (!s || !window) return;
  delete s.window;
  const m = w.manager;
  if (window.year !== w.year || window.met || !window.requests.length || window.manager !== m.id)
    return;
  m.trust = clamp(m.trust - SIGNING_CONFIG.unmetTrust);
  pushInbox(w, {
    kind: 'staff-report',
    title: sourceMessage('copy.signings.ab7622ed62', { p0: m.name }),
    detail: sourceMessage('copy.signings.53e0647ca7', {
      p0: window.requests.map(requestLabel).join('·'),
      p1: SIGNING_CONFIG.unmetTrust,
      p2: m.trust,
    }),
    attention: false,
  });
}
