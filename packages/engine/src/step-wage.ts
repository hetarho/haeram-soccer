/** The offered share of a player's demand, truncated to whole minor units (→CLUB-53). */
export const stepWage = (demand: string, step: number) =>
  ((BigInt(demand) * BigInt(Math.round(step * 10000))) / 10000n).toString();
