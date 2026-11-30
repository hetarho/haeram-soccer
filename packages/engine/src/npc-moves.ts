/** Move recording: reasons, observers, a settled sale and the loan returns (→WORLD-16). */
import { message as sourceMessage } from '../../contracts/src/messages';
import type { Club, PlayerMove, World, Player } from '../../contracts/src/types';
import { currentDay } from './calendar';
import { currencyChange, recordNpcTransferFee } from './books';
import { addEvent } from './events';
import { npcContractTerm } from './free-agents';
import { movePerson, restoreLoanStint } from './npc-continuity';
import type { ListingReason } from './npc-listings';
import type { npcOffer } from './npc-market';
import { playerRecord } from './player-records';
import { moveSquadPlayer } from './persisted-squads';
import { clubById, joinClub } from './world';

/**
 * Why a move happened (→WORLD-16), reported to measurement only and never stored: a pull bid for an
 * unlisted player, one for a listed player under its listing's reason (`listed-down` when a lower
 * division's club pays a fee for a higher division's listed player), a loan, a loan's return, a
 * free agent's signing, or another club's accepted offer for our player.
 */
export type MoveReason =
  'pull' | ListingReason | 'listed-down' | 'loan' | 'loan-return' | 'free-signing' | 'offer';
/** Observation only for measurement; no observer changes settlement inputs or stores the reason. */
export const PLAYER_MOVE_FLOW: {
  observe?: (w: World, id: string, move: PlayerMove, reason: MoveReason) => void;
} = {};

export type BidRefusal = 'seller-refused' | 'player-refused' | 'buyer-refused';
type BidClub = Pick<Club, 'id' | 'country' | 'tier'>;

/** A counted bid's outcome. Candidate previews and unsubmitted offers do not emit. */
export const NPC_BID_FLOW: {
  observe?: (bid: {
    from: BidClub;
    to: BidClub;
    playerId: string;
    outcome: BidRefusal | 'completed';
  }) => void;
} = {};

let pendingReason: MoveReason | undefined;
/** Runs `act` with `reason` given to every move it records without one of its own. */
export function withMoveReason<T>(reason: MoveReason, act: () => T): T {
  const before = pendingReason;
  pendingReason = reason;
  try {
    return act();
  } finally {
    pendingReason = before;
  }
}
/** A move's reason when its caller names none: read from the move and his loan. */
function readReason(w: World, id: string, move: PlayerMove): MoveReason {
  if (move.loan) return 'loan';
  if (w.playerRecords?.[id]?.loan?.club === move.to) return 'loan-return';
  return move.fee === '0' ? 'free-signing' : 'offer';
}
export function recordPlayerMove(w: World, id: string, move: PlayerMove, reason?: MoveReason) {
  if (PLAYER_MOVE_FLOW.observe)
    PLAYER_MOVE_FLOW.observe(w, id, move, reason ?? pendingReason ?? readReason(w, id, move));
  const record = playerRecord(w, id);
  if (record.loan?.club === move.to && !move.loan) delete record.loan;
  record.moves.push(move);
  return record;
}

/** A settled sale: the seller, the player, whether it is a loan, and why it happened. */
export type Sale = { club: Club; player: Player; loan: boolean; reason: MoveReason };
export function settleMove(
  w: World,
  sale: Sale,
  offer: NonNullable<ReturnType<typeof npcOffer>>,
  fee: string,
) {
  const { player: p, club: seller, loan } = sale;
  const record = recordPlayerMove(
    w,
    p.id,
    {
      year: w.year,
      day: currentDay(w),
      from: seller.id,
      to: offer.club.id,
      fee,
      ...(loan ? { loan: true } : {}),
    },
    sale.reason,
  );
  if (loan) {
    record.loan = {
      club: seller.id,
      until: w.year + 1,
      wage: p.wage,
      contractUntil: p.until,
      year: w.year,
    };
    if (p.graduate) record.loan.graduate = true;
    if (p.joined !== undefined) record.loan.joined = p.joined;
    p.loanUntil = w.year + 1;
  } else {
    p.until = w.year + npcContractTerm(w.year - p.born) - 1;
  }
  p.wage = offer.wage;
  joinClub(p, seller.country === offer.club.country ? 'domestic' : 'abroad', w.year);
  delete p.clauses;
  recordNpcTransferFee(w, seller, fee, true);
  recordNpcTransferFee(w, offer.club, offer.paid, false);
  // Current-only: a player a club sells plays for it, so memory holds his person (T1014).
  if (w.people?.[p.id]) {
    movePerson(w, p, offer.club.id, false, p.loanUntil, seller.id);
    const job = w.people[p.id]!.employment.find((j) => j.role === 'player' && !j.to);
    if (job) job.contractUntil = { year: p.loanUntil ?? p.until, day: 365 };
  } else moveSquadPlayer(w, p, offer.club.id, seller.id);
}

/** The close returns the single live player before either side renews contracts. */
export function returnNpcLoans(w: World) {
  const held = new Map<string, { club: Club; player: Player }>();
  for (const c of w.clubs) {
    const players =
      c.id === w.playerClub
        ? w.players.filter((p) => p.status === 'active')
        : (w.squads?.[c.id] ?? []);
    for (const player of players) held.set(player.id, { club: c, player });
  }
  // Memory holds every record with a loan, in the order a world that never saved holds them
  // (`isColdPlayerRecord`, `restorePlayerRecord`, →SAVE-32).
  for (const [id, record] of Object.entries(w.playerRecords ?? {})) {
    const loan = record.loan;
    if (!loan || loan.until > w.year + 1) continue;
    const current = held.get(id),
      borrower = current?.club;
    const parent = clubById(w, loan.club);
    const p = current?.player;
    if (p && parent) {
      recordPlayerMove(
        w,
        id,
        { year: w.year, day: currentDay(w), from: borrower!.id, to: parent.id, fee: '0' },
        'loan-return',
      );
      delete p.loanUntil;
      p.wage = currencyChange(parent.country, loan.year, w.year)?.(loan.wage) ?? loan.wage;
      p.until = loan.contractUntil;
      // The borrower keeps its own history; only the returning copy resumes the parent's stint.
      const returning = borrower?.id === w.playerClub ? structuredClone(p) : p;
      restoreLoanStint(w, returning, parent.id, loan);
      // Current-only: a person on loan holds his loan, so memory holds him (T1014).
      if (w.people?.[id]) {
        movePerson(w, returning, parent.id, borrower?.id === w.playerClub, undefined, borrower?.id);
        delete w.people[id]!.loan;
      } else moveSquadPlayer(w, returning, parent.id, borrower?.id);
      if (borrower!.id === w.playerClub)
        addEvent(
          w,
          'loan-return',
          sourceMessage('copy.careers.a1549f3110', { p0: p.name }),
          sourceMessage('copy.season.f3d7a85a92'),
        );
    }
    delete record.loan;
  }
}
