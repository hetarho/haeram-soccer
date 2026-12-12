import type { Event } from '../../contracts/src/types';

/**
 * Signed minor units for one line in one currency (→ARCH-9). A malformed amount fails its
 * line. Reading lines in the original report order then raises the same first conversion
 * error, even when another line's bad amount came earlier in the ledger.
 */
export class LedgerTotal {
  private sum: bigint | Error = 0n;

  add(amount: string) {
    if (typeof this.sum !== 'bigint') return;
    try {
      this.sum += BigInt(amount);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.sum = error;
    }
  }

  read() {
    if (typeof this.sum !== 'bigint') throw this.sum;
    return this.sum;
  }
}

/**
 * Read the supplied records once. The office supplies one indexed season. The close supplies
 * all held events and a year.
 */
export function ownerLedgerTotals(
  events: readonly Pick<Event, 'year' | 'currency' | 'kind' | 'amount'>[],
  currency: string,
  year?: number,
) {
  const business = new LedgerTotal(),
    living = new LedgerTotal(),
    injected = new LedgerTotal(),
    dividend = new LedgerTotal();
  for (const event of events) {
    if ((year !== undefined && event.year !== year) || event.currency !== currency) continue;
    const { amount } = event;
    if (!amount) continue;
    switch (event.kind) {
      case 'owner-business':
        business.add(amount);
        break;
      case 'owner-living':
        living.add(amount);
        break;
      case 'owner-injection':
        injected.add(amount);
        break;
      case 'owner-dividend':
        dividend.add(amount);
        break;
    }
  }
  return {
    business: business.read().toString(),
    living: living.read().toString(),
    injected: injected.read().toString(),
    dividend: dividend.read().toString(),
  };
}
