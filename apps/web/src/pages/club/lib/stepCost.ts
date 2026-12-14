import type { PolicyKey, PolicyLevel, World } from '../../../../../../packages/contracts/src/types';
import { roundShare } from '../../../../../../packages/engine/src/finance-read';
import type { OfficeRead } from '../../../runtime/officeRead';

/** A step's cost as its topic page's editor states it; `perRound` only where the editor shows it. */
export interface StepFigures {
  annual: string;
  perRound?: string;
}

/** The round whose spending the editor names: the next league round, none after the last. */
export const spendingRound = (w: Pick<World, 'round'>) => (w.round >= 46 ? 0 : w.round + 1);

/**
 * What the investment editor shows for one level of a policy (→`BudgetSetting`): 선수단 투자 its
 * running costs alone, 유소년 투자 its academy spend, the rows that spend their extra over the
 * lowest level with that amount's share of the next round. 선수 영입 기조 and 해외 투어 show none.
 */
export function stepFigures(
  costs: OfficeRead['policyCosts'],
  key: PolicyKey,
  level: PolicyLevel,
  round: number,
): StepFigures | undefined {
  const preview = costs[key][level]!;
  if (key === 'support') return { annual: preview.expenses };
  if (key === 'recruitment' || key === 'tour') return undefined;
  const annual =
    key === 'academy'
      ? preview.academy
      : (BigInt(preview.annual) - BigInt(costs[key][1]!.annual)).toString();
  return { annual, perRound: roundShare(annual, round) };
}

/** The drafted level's figures minus the applied level's, as the editor shows each of them. */
export function stepCostChange(
  costs: OfficeRead['policyCosts'],
  key: PolicyKey,
  applied: PolicyLevel,
  draft: PolicyLevel,
  round: number,
): StepFigures | undefined {
  const from = stepFigures(costs, key, applied, round);
  const to = stepFigures(costs, key, draft, round);
  if (!from || !to) return undefined;
  const minus = (a: string, b: string) => (BigInt(a) - BigInt(b)).toString();
  return {
    annual: minus(to.annual, from.annual),
    ...(to.perRound !== undefined && from.perRound !== undefined
      ? { perRound: minus(to.perRound, from.perRound) }
      : {}),
  };
}
