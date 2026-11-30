// The 단장's bid cycle with transfers delegated: free signings, staff bids, haggling and request pursuit.
import { financeProjection } from './projection';
import { distressArrivalAllowed } from './distress';
import { message as sourceMessage } from '../../contracts/src/messages';
import { openNeeds } from './replacements';
import { staffBidShare } from './director-bidding';
import { graduateIds, registration, registrationRoom } from './registration';
import { detectMediations, resolveDelegatedMediations } from './mediation';
import type {
  Player,
  SigningRequest,
  TransferBid,
  World,
  WorldMarketTarget,
} from '../../contracts/src/types';
import { currentDay } from './calendar';
import { hash, random, ratio } from './primitives';
import { activePlayers, lineOfPlayer, overall } from './player-state';
import { addEvent } from './events';
import { joinClub, ownStarters } from './world';
import { delegatePlan, floorTest, warnCashFloor, spendingStance } from './delegation';
import { termsAnswer } from './personal-terms';
import { moneyLabel } from './finance';
import { pushInbox } from './inbox';
import { isDelegated } from './responsibilities';
import { signFreeAgent, squadCommand } from './ops-squad';
import { isForeignCandidate, locateOffer, reachOffers, transferOffers } from './scout-search';
import { fittedDetail, namedTitle, placeBid, termsReport, transferStance } from './transfers';
import { transferWindow } from './transfer-window';
import {
  atSlot,
  isOpen,
  joinedThisWindow,
  SIGNING_CONFIG,
  windowBids,
  windowOpening,
  type Offer,
  type SigningNeed,
} from './signing-core';
import {
  needLine,
  pickNote,
  recruitmentLine,
  shortLines,
  stepWage,
  wageLine,
  wageOffer,
  type WageOffer,
} from './signing-needs';
import {
  haggles,
  heldStaffBids,
  makeRoom,
  moneyBar,
  pendingLimit,
  pendingStaffBids,
  raises,
  upgradeCapReached,
  upgradeNeeds,
} from './signing-money-bar';
import { candidates, requestCandidates, signingRequests } from './signings';

/**
 * The 단장 asks a free agent at once on his wage step (→CLUB-53, free agent +1.0), from the player's
 * own draw of that day, the one the owner's offer reads (→ARCH-5). Agreeing, he leaves the pool on
 * that wage (→CLUB-49); refusing, the approach is kept as a staff bid he refused, so the window's
 * count sees the move and he is not asked again in it, and the report names his factors. Returns
 * whether he signed.
 */
function directorSignsFreeAgent(w: World, offer: Offer, need: SigningNeed, terms: WageOffer) {
  const day = currentDay(w),
    id = offer.player.id,
    draw = random(`${w.seed}:terms:free:${w.year}:${day}:${id.length <= 80 ? id : hash(id)}`)(),
    agreed = termsAnswer(terms.context, draw).accept,
    // The approach is kept as a staff bid, so the window's count sees it.
    bid: TransferBid = {
      id: `out:${w.year}:${day}:staff:${id}`.slice(0, 100),
      direction: 'out',
      playerId: id,
      fee: '0',
      offer: { player: offer.player, fee: offer.fee, loanFee: offer.loanFee },
      year: w.year,
      day,
      due: day,
      status: agreed ? 'completed' : 'rejected',
      staff: need.kind,
      ...(terms.step !== 1 ? { wage: terms.step } : {}),
      ...(agreed ? {} : { refusedBy: 'player' as const }),
    };
  if (!agreed) {
    w.bids = [...(w.bids || []), bid];
    pushInbox(w, {
      kind: 'staff-report',
      title: namedTitle('market.answer.free.title', offer.player.name),
      detail: fittedDetail((room) =>
        sourceMessage('market.answer.free.detail', {
          wage: moneyLabel(w, terms.wage),
          percent: Math.round(terms.step * 100),
          terms: termsReport(terms.chance, terms.lines, room),
        }),
      ),
      attention: false,
    });
    return false;
  }
  const p = signFreeAgent(w, offer, terms.wage);
  warnCashFloor(w);
  w.bids = [...(w.bids || []), bid];
  addEvent(
    w,
    'transfer-in',
    sourceMessage('copy.ClubStaff.2d43ec39f3', { p0: p.name }),
    sourceMessage('copy.signings.2856924462', {
      p0: p.position,
      p1: w.year - p.born,
      p2: moneyLabel(w, p.wage),
      p3: p.until,
    }),
    '0',
  );
  pushInbox(w, {
    kind: 'staff-report',
    title: sourceMessage('copy.signings.ce393e327b', { p0: p.name }),
    detail: `${sourceMessage('copy.signings.b30a33d536', {
      p0: needLine(w, need),
      p1: pickNote(need, offer.player),
      p2: p.position,
      p3: w.year - p.born,
      p4: overall(p),
      p5: moneyLabel(w, p.wage),
      p6: recruitmentLine(w),
      p7: terms.reason,
    })} · ${wageLine(w, terms)}`.slice(0, 1000),
    attention: false,
  });
  return true;
}

/** Short roles first, then replacements, then upgrades (→CLUB-33). */
const NEED_ORDER = { short: 0, replacement: 1, upgrade: 2 } as const;
/** Where a bid for a candidate goes: his place on the list, else the player at his club. */
function targetOf(w: World, offer: Offer): number | WorldMarketTarget {
  const index = transferOffers(w).findIndex((one) => one.player.id === offer.player.id);
  if (index >= 0 || offer.source.kind !== 'club') return index;
  return { world: w.id, kind: 'club', clubId: offer.source.club, playerId: offer.player.id };
}
/**
 * The club as it stands once the window's bids go through (→CLUB-33): the player of every open bid,
 * the owner's as well as his, and of each of his haggles awaiting a raise, joined as a completed
 * move joins him (`noteSigning`). A look reads its needs there, since an arrival at once counts in
 * his line and the squad, closes a replacement need of his line (→CLUB-42) and stands in the XI or
 * as the measure of a slot he beats, on the wage the bid offers (→CLUB-53), so one pending player
 * covers every need his arrival would meet and no other, and the registration and money checks of
 * the next move read the squad, the wage bill and the cash they will be: his own open fees are
 * reserved already (→ECON-33), the owner's come out of the cash as his deals would pay them.
 * `raising`: a haggle left out, as its raise is checked as his move.
 */
export function recruitmentProjection(w: World, day = currentDay(w), raising?: TransferBid) {
  const graduates = graduateIds(w),
    bids = windowBids(w, day),
    open = bids.filter(isOpen),
    arriving = [...open, ...haggles(w, bids)].flatMap((bid) => {
      if (!bid.offer || bid === raising || !distressArrivalAllowed(w, bid)) return [];
      const p = structuredClone(bid.offer.player);
      p.wage = stepWage(p.wage, bid.wage ?? 1);
      if (bid.loan) p.loanUntil = w.year + 1;
      joinClub(
        p,
        isForeignCandidate(w, p.id, bid.club) ? 'abroad' : 'domestic',
        w.year,
        graduates.has(p.id),
      );
      return [p];
    }),
    // An owner's countered bid pays the counter if he accepts it (→CLUB-52).
    ownerFees = open.reduce(
      (total, bid) =>
        total +
        (bid.staff
          ? 0n
          : BigInt(bid.status === 'countered' ? (bid.counterFee ?? bid.fee) : bid.fee)),
      0n,
    );
  return {
    club: {
      ...w,
      cash: (BigInt(w.cash) - ownerFees).toString(),
      players: [...w.players, ...arriving],
    },
    arriving,
  };
}
/**
 * The replacement needs a look moves for (→CLUB-42): open since before today and not closed by an
 * arrival, each of which closes the earliest open need of his line as `closeNeedFor` does.
 */
function replacementNeeds(w: World, day: number, arriving: readonly Player[]): SigningNeed[] {
  const open = openNeeds(w);
  for (const p of arriving) {
    const i = open.findIndex((need) => need.line === lineOfPlayer(p));
    if (i >= 0) open.splice(i, 1);
  }
  return open
    .filter((need) => need.day < day)
    .map((need) => ({ kind: 'replacement', line: need.line, playerId: need.playerId }));
}

/**
 * The 단장's look (→CLUB-33): with transfers delegated and a window open, on its opening day and
 * every `lookDays`th day after it, every day while a replacement need no pending player would close
 * is open (plus a negotiator's next-day raises), he makes moves — a free agent signed or a
 * trait-priced bid — until the places his bids hold reach the step's count (`pendingLimit`), each
 * for the first need of the club as the window's bids would leave it (`recruitmentProjection`) that a
 * candidate meets within the floor test, each pending fee reserved (→ECON-33). A negotiator's
 * haggle keeps its place until its raise the day after the answer (→CLUB-41), which comes before a
 * mediation's move and the look's. Short roles come before replacements and upgrades, and the
 * manager's requested roles before the others.
 */
export function staffSignings(w: World) {
  const day = currentDay(w),
    window = transferWindow(w, day);
  if (!window.open) return;
  const regular = (day - windowOpening(w, day)) % SIGNING_CONFIG.lookDays === 0,
    delegated = isDelegated(w, 'recruitment'),
    // Today's moves are made: a second call on the same day changes nothing.
    moved = delegated && windowBids(w, day).some((bid) => bid.staff && bid.day === day);
  // His raises come first, so no other move spends the money a raise needs (→CLUB-41).
  const ended = delegated && !moved && raiseHaggles(w, day);
  if (regular) {
    detectMediations(w);
    // A mediation's decision is this look's move (→CLUB-39).
    if (resolveDelegatedMediations(w)) return;
  }
  if (!delegated) return;
  if (regular) makeRoom(w, day);
  const limit = pendingLimit(w);
  if (moved || heldStaffBids(w, day).length >= limit) return;
  // Off a regular look he looks while a replacement need no pending player would close is open
  // (→CLUB-42), or past a negotiator's ended haggle.
  const replacing = replacementNeeds(w, day, recruitmentProjection(w, day).arriving).length > 0;
  if (!regular && !replacing && !ended) return;
  // Every move records a bid for its player, who is never asked again in the window, so the look
  // ends when the places his bids hold reach the step's count or no candidate is left to move for.
  while (staffMove(w, day)) if (heldStaffBids(w, day).length >= limit) return;
}

/**
 * A negotiator's raises (→CLUB-41): each haggle answered on an earlier day is bid for again 5
 * points higher, outside the regular look gate and before any other move, into the place it held,
 * while his bids waiting for an answer stay under the step's count. Whether a haggle ended without a
 * raise, so he moves on to the next candidate.
 */
function raiseHaggles(w: World, day: number) {
  const bids = windowBids(w, day),
    limit = pendingLimit(w);
  let ended = false;
  for (const retry of haggles(w, bids).filter((bid) => bid.due < day)) {
    if (pendingStaffBids(w, day).length >= limit) break;
    const offers = transferOffers(w),
      index = offers.findIndex((offer) => offer.available && offer.player.id === retry.playerId),
      offer = index >= 0 ? offers[index] : locateOffer(w, retry.playerId, retry.club);
    if (!offer?.available) {
      retry.status = 'expired';
      ended = true;
      continue;
    }
    const previous = bids.filter((bid) => bid.staff && bid.playerId === retry.playerId).length;
    const fee = ratio(offer.fee, BigInt(staffBidShare(w, previous)), 100n);
    const { club } = recruitmentProjection(w, day, retry),
      terms = wageOffer(club, offer, fee);
    const room =
      registrationRoom(club, { ...offer.player, joined: w.year }) ??
      (retry.staff === 'upgrade' ? upgradeCapReached(w, day, retry) : undefined);
    if (terms.ok && !room) {
      placeBid(w, targetOf(w, offer), fee, false, retry.staff, terms.offer.step);
      pushInbox(w, {
        kind: 'staff-report',
        title: sourceMessage('copy.signings.6773850ac5', { p0: offer.player.name }),
        detail: `${sourceMessage('copy.signings.2bce8a2d24', {
          p0: staffBidShare(w, previous),
          p1: terms.offer.reason,
        })} · ${wageLine(w, terms.offer)}`,
        attention: false,
      });
    } else {
      retry.status = 'expired';
      ended = true;
      pushInbox(w, {
        kind: 'staff-report',
        title: sourceMessage('copy.signings.e773f7135a', { p0: offer.player.name }),
        detail: room ?? (terms.ok ? terms.offer.reason : terms.reason),
        attention: false,
      });
    }
  }
  return ended;
}

/**
 * One move of a look (→CLUB-33): the first need left once the window's bids go through that a
 * candidate meets — the manager's pick, the shortlist, then the players within the scout's reach,
 * an upgrade at 넉넉히 and 아낌없이 by slot gain — with a wage step and fee inside the money checks.
 * Whether a move was made.
 */
function staffMove(w: World, day: number) {
  // Every need, the registration ceiling and the step's room read the club as it stands once the
  // window's bids go through, so a pending player covers what his arrival would.
  const { club, arriving } = recruitmentProjection(w, day),
    players = activePlayers(club);
  if (players.length >= registration(club).ceiling) return false;
  const bids = windowBids(w, day),
    stance = spendingStance(w, 'recruitment'),
    unlisted = players.filter((p) => transferStance(p) !== 'listed').length,
    tried = new Set(bids.map((bid) => bid.playerId));
  const margin = stance.signing.margin,
    bar = margin !== undefined && stance.signing.bar ? moneyBar(club) : undefined,
    upgradeList =
      margin !== undefined && (stance.signing.room === undefined || unlisted <= stance.signing.room)
        ? upgradeNeeds(club, margin, [...joinedThisWindow(w, day), ...arriving], bar)
        : [];
  const requests = signingRequests(w),
    found: SigningNeed[] = [
      ...shortLines(club),
      ...replacementNeeds(w, day, arriving),
      ...(upgradeCapReached(w, day) ? [] : upgradeList),
    ];
  const needs = found
    .map((need) => {
      const requested = requests.find((request) =>
        need.kind !== 'upgrade'
          ? request.kind === 'short' && request.line === need.line
          : request.slot === need.slot,
      );
      return requested ? { ...need, requested } : need;
    })
    .map((need, order) => ({ need, order }))
    .sort(
      (a, b) =>
        NEED_ORDER[a.need.kind] - NEED_ORDER[b.need.kind] ||
        Number(!a.need.requested) - Number(!b.need.requested) ||
        a.order - b.order,
    )
    .map(({ need }) => need);
  if (!needs.length) return false;
  const offers = reachOffers(w),
    projection = financeProjection(club),
    plan = delegatePlan(club, 'recruitment', undefined, undefined, projection);
  for (const need of needs)
    for (const { offer } of candidates(
      w,
      offers,
      need,
      tried,
      need.kind === 'upgrade' && !!stance.signing.bar,
      club,
    )) {
      const fee = offer.freeAgent ? '0' : ratio(offer.fee, BigInt(staffBidShare(w)), 100n);
      // His lowest wage step already failing the floor test rules out every higher one.
      if (
        !(need.kind === 'short' && offer.freeAgent) &&
        !floorTest(club, plan, { fee: BigInt(fee), wage: BigInt(offer.player.wage) }, projection).ok
      )
        continue;
      const terms = wageOffer(club, offer, fee, need.kind);
      if (!terms.ok) continue;
      if (offer.freeAgent) directorSignsFreeAgent(w, offer, need, terms.offer);
      else {
        placeBid(w, targetOf(w, offer), fee, false, need.kind, terms.offer.step);
        const bid = w.bids!.findLast((one) => one.playerId === offer.player.id)!;
        pushInbox(w, {
          kind: 'staff-report',
          title: sourceMessage('copy.signings.0e14ee5884', { p0: offer.player.name }),
          detail: `${sourceMessage('copy.signings.8ca7bd666f', {
            p0: needLine(w, need),
            p1: pickNote(need, offer.player),
            p2: offer.player.position,
            p3: w.year - offer.player.born,
            p4: overall(offer.player),
            p5: moneyLabel(w, fee),
            p6: staffBidShare(w),
            p7: moneyLabel(w, offer.fee),
            p8: recruitmentLine(w),
            p9: terms.offer.reason,
          })} · ${wageLine(w, terms.offer)}`.slice(0, 1000),
          attention: false,
          ref: bid.id,
        });
      }
      return true;
    }
  return false;
}

/** Start one real ordinary move for a mediated request; owner decisions retain owner spending permissions. */
export function pursueRequest(
  w: World,
  request: SigningRequest,
  person: string,
  actor: 'owner' | 'delegated',
) {
  const picked = requestCandidates(w, request).find(({ offer }) => offer.player.id === person);
  if (!picked || !transferWindow(w).open) return sourceMessage('copy.signings.b38bc71204');
  const day = currentDay(w),
    { offer, index } = picked,
    // His pursuit is his move: it reads the squad and wage bill the window's bids will leave; the
    // owner's own move reads the club as it is (→CLUB-33).
    squad = actor === 'delegated' ? recruitmentProjection(w, day).club : w;
  const room = registrationRoom(squad, { ...offer.player, joined: w.year });
  if (room) return room;
  const fee = offer.freeAgent
    ? '0'
    : actor === 'owner'
      ? offer.fee
      : ratio(offer.fee, BigInt(staffBidShare(w)), 100n);
  if (actor === 'delegated') {
    if (
      (day - windowOpening(w, day)) % SIGNING_CONFIG.lookDays !== 0 ||
      // A free agent who refused our terms at once leaves the day's move open, so a mediation
      // can pursue its next alternative (→CLUB-39, →CLUB-53).
      heldStaffBids(w, day).length >= pendingLimit(w) ||
      // A negotiator's raise is made before the look's move and is not one (→CLUB-41).
      windowBids(w, day).some(
        (b, _, bids) => b.staff && b.refusedBy !== 'player' && b.day === day && !raises(bids, b),
      )
    )
      return sourceMessage('copy.signings.475daa54a3');
    // A mediated upgrade is one of the window's upgrades, whoever asked for it (→CLUB-33, CLUB-39).
    const capped = request.kind === 'upgrade' ? upgradeCapReached(w, day) : undefined;
    if (capped) return capped;
    const terms = wageOffer(squad, offer, fee);
    if (!terms.ok) return terms.reason;
    if (offer.freeAgent) {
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
      directorSignsFreeAgent(w, offer, need, terms.offer);
    } else placeBid(w, index, fee, false, request.kind, terms.offer.step);
  } else {
    if (BigInt(w.cash) < BigInt(fee)) return sourceMessage('copy.signings.e890653f5c');
    if (offer.freeAgent) squadCommand(w, { type: 'recruit', candidate: index });
    else placeBid(w, index, fee);
  }
  return undefined;
}
