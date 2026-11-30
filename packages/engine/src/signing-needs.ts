// What the 단장 wants to sign and why: short roles, the plan's verdict, his wage offer and the need in words.
import { financeProjection } from './projection';
import { distressSigningReason } from './distress';
import { message as sourceMessage } from '../../contracts/src/messages';
import type { Line, Player, World } from '../../contracts/src/types';
import { LINES } from '../../contracts/src/player';
import { LINE_NAME, POSITION_LABEL, requestLabel } from './player';
import { activePlayers, lineOfPlayer } from './player-state';
import { delegatePlan, insolvencyStop, planLabel, floorTest } from './delegation';
import { actedLevel, delegateOf, requestOf } from './delegation-info';
import { termsChance, termsContext, WAGE_STEPS, type TermsContext } from './personal-terms';
import { moneyLabel } from './finance';
import { POLICY_INFO, policyOf } from './policy';
import { SIGNING_CONFIG, type Offer, type ShortNeed, type SigningNeed } from './signing-core';

/**
 * Every short role in role order: fewer than its minimum, or, with the squad under 20 and every
 * role at its minimum, the role furthest below its share of a 20-player squad.
 */
export function shortLines(w: World): ShortNeed[] {
  const squad = activePlayers(w),
    count = (line: Line) => squad.filter((p) => lineOfPlayer(p) === line).length,
    need = (line: Line): ShortNeed => ({
      kind: 'short',
      line,
      count: count(line),
      minimum: SIGNING_CONFIG.lineMinimum[line],
      squad: squad.length,
    });
  const short = LINES.filter((line) => count(line) < SIGNING_CONFIG.lineMinimum[line]);
  if (short.length) return short.map(need);
  if (squad.length >= SIGNING_CONFIG.squadMinimum) return [];
  return [
    need(
      [...LINES].sort(
        (a, b) =>
          count(a) - SIGNING_CONFIG.lineMinimum[a] - (count(b) - SIGNING_CONFIG.lineMinimum[b]),
      )[0]!,
    ),
  ];
}

/**
 * The 단장's plan's checks on a signing (→`delegatePlan`, ECON-33): the runway test with his wage
 * and his fee — with his wage the players' wage bill stays within what the cash carries for the
 * step's runway, and the fee plus the planned loss after it, times the runway, fits available
 * capital — and the plain insolvency stop lets it through. A line the team cannot field (`need`
 * short) is filled with a free agent whatever the plan says, as any director must put out a side:
 * only the insolvency stop reads that one.
 */
export function signingVerdict(
  w: World,
  player: Player,
  fee: string,
  need?: SigningNeed['kind'],
  bidId?: string,
  facts: { freeAgent: boolean; loan?: boolean } = { freeAgent: false },
) {
  const distress = distressSigningReason(w, player, facts.freeAgent, facts.loan, bidId);
  if (distress) return { ok: false as const, reason: distress };
  // A bid being settled replaces its own reservation; other live bids still tie up cash.
  const planning = bidId ? { ...w, bids: w.bids?.filter((bid) => bid.id !== bidId) } : w;
  const projection = financeProjection(planning),
    plan = delegatePlan(planning, 'recruitment', undefined, undefined, projection),
    label = planLabel(w, 'recruitment'),
    wage = BigInt(player.wage);
  const no = (reason: string) => ({
    ok: false as const,
    reason: sourceMessage('delegation.verdict.wrap', { reason, plan: label }),
  });
  if (need === 'short' && facts.freeAgent && !facts.loan) {
    const stop = insolvencyStop(planning, 0n, wage, false, 'recruitment', projection);
    return stop
      ? no(stop)
      : {
          ok: true as const,
          reason: sourceMessage('delegation.verdict.shortFree', { plan: label }),
        };
  }
  const check = floorTest(planning, plan, { fee: BigInt(fee), wage }, projection);
  if (!check.ok)
    return no(
      sourceMessage('delegation.floor.refused', {
        projected: moneyLabel(w, check.projected.toString()),
        floor: moneyLabel(w, check.floor.toString()),
        loss: moneyLabel(w, check.loss.toString()),
      }),
    );
  const stop = insolvencyStop(planning, BigInt(fee), wage, false, 'recruitment', projection);
  if (stop) return no(stop);
  return {
    ok: true as const,
    reason: sourceMessage('delegation.verdict.wrap', {
      reason: sourceMessage('delegation.plan.signingRoom', {
        budget: moneyLabel(w, plan.budget),
        left: moneyLabel(w, plan.left),
      }),
      plan: label,
    }),
  };
}

/** The highest step of a player's demand the 단장 offers, by the 선수 영입 step he acts on (→CLUB-41). */
export function wageCeiling(w: World) {
  const level = actedLevel(requestOf(w, 'recruitment'), delegateOf(w).temperament);
  return SIGNING_CONFIG.wageCeiling[level - 1]!;
}
/** Our offer at a step of his demand, in whole minor units, as a bid reads it (→CLUB-53). */
export const stepWage = (demand: string, step: number) =>
  ((BigInt(demand) * BigInt(Math.round(step * 10000))) / 10000n).toString();
/** The 단장's wage offer for a candidate and the player's chance at it, with its money check. */
export interface WageOffer {
  step: (typeof WAGE_STEPS)[number];
  wage: string;
  chance: number;
  lines: ReturnType<typeof termsChance>['lines'];
  /** The money checks with that wage (→`signingVerdict`). */
  reason: string;
  /** What his answer reads: our offer at that step of his demand (→CLUB-53). */
  context: TermsContext;
}
/**
 * The 단장's wage offer (→CLUB-41, →CLUB-53): the smallest step of the player's demand whose chance
 * is at least `termsChance`, up to his acted 선수 영입 step's ceiling, that passes the money checks
 * with that wage and `fee`. When no step does, the reason says why, and he moves to the next candidate.
 */
export function wageOffer(
  w: World,
  offer: Offer,
  fee: string,
  need?: SigningNeed['kind'],
): { ok: true; offer: WageOffer } | { ok: false; reason: string } {
  const club = offer.source.kind === 'club' ? offer.source.club : undefined,
    context = termsContext(w, {
      playerId: offer.player.id,
      ...(club ? { clubId: club } : {}),
      step: 1,
    });
  if (!context) return { ok: false, reason: sourceMessage('copy.ops_squad.c94b14b4dc') };
  // His demand is the one the bid pins, the offer's quote (→CLUB-14), as his answer reads it.
  const demand = offer.player.wage,
    ceiling = wageCeiling(w);
  let refused: string | undefined;
  for (const step of WAGE_STEPS) {
    if (step > ceiling) break;
    const wage = stepWage(demand, step),
      asked = { ...context, demand, offer: wage },
      read = termsChance(asked);
    if (read.chance < SIGNING_CONFIG.termsChance) continue;
    const verdict = signingVerdict(w, { ...offer.player, wage }, fee, need, undefined, {
      freeAgent: offer.freeAgent,
    });
    if (verdict.ok)
      return {
        ok: true,
        offer: {
          step,
          wage,
          chance: read.chance,
          lines: read.lines,
          reason: verdict.reason,
          context: asked,
        },
      };
    refused ??= verdict.reason;
  }
  return {
    ok: false,
    reason:
      refused ??
      sourceMessage('market.staff.noTerms', {
        percent: Math.round(ceiling * 100),
        chance: Math.round(SIGNING_CONFIG.termsChance * 100),
      }),
  };
}
/** The wage he offered and the player's chance at it, for his reports. */
export const wageLine = (w: World, terms: WageOffer) =>
  sourceMessage('market.staff.wageOffer', {
    wage: moneyLabel(w, terms.wage),
    percent: Math.round(terms.step * 100),
    chance: Math.round(terms.chance * 100),
  });

/** The need in words, with the row behind it and the manager's request when it is one. */
export function needLine(w: World, need: SigningNeed) {
  const asked = need.requested
    ? sourceMessage('copy.signings.9a09ea9254', { p0: requestLabel(need.requested) })
    : '';
  if (need.kind === 'replacement')
    return sourceMessage('copy.signings.bf13cbb429', { p0: LINE_NAME[need.line] });
  if (need.kind === 'short')
    return (
      asked +
      (need.count < need.minimum
        ? sourceMessage('copy.signings.19d3170548', {
            p0: LINE_NAME[need.line],
            p1: need.count,
            p2: need.minimum,
          })
        : sourceMessage('copy.signings.a884ab54f9', {
            p0: need.squad,
            p1: SIGNING_CONFIG.squadMinimum,
          }))
    );
  return sourceMessage('delegation.need.upgrade', {
    asked,
    position: POSITION_LABEL[need.position],
    starter: need.measure.name,
    level: Math.round(need.level),
    margin: need.margin,
    plan: planLabel(w, 'recruitment'),
  });
}
/** " · 감독이 고른 선수" when the 단장 moves for the manager's pick. */
export const pickNote = (need: SigningNeed, player: Player) =>
  need.requested?.pick === player.id ? sourceMessage('copy.signings.12b34e9f78') : '';
export const recruitmentLine = (w: World) =>
  sourceMessage('copy.signings.3c1f7d75ad', {
    p0: POLICY_INFO.recruitment.levels[policyOf(w).recruitment - 1].name,
  });
