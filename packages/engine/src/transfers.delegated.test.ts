import { describe, expect, it } from 'vitest';
import { prepareSaleBuyer, unreadAttention } from './testing';
import { activePlayers, isDelegated, operate, playerValue, saleBar } from './index';
import { incoming, on, world } from './transfers.testkit';

describe('incoming bids', () => {
  it('lets delegated staff answer quietly, as the selling club (→CLUB-18, CLUB-52)', () => {
    const w = on(world(), 8, 10);
    expect(isDelegated(w, 'sales')).toBe(false);

    // One funded bid at the asking fee and one below any reservation exercise both answers.
    const [sold, kept] = activePlayers(w).filter((player) => player.position !== 'GK');
    const bar = saleBar(w, sold).percent;
    const fee = ((BigInt(playerValue(w, sold)) * BigInt(bar)) / 100n).toString();
    const buyer = prepareSaleBuyer(w, sold);
    const accepted = incoming(w, sold.id, fee);
    const refused = incoming(w, kept.id, '1');
    accepted.club = refused.club = buyer.id;

    const settings = structuredClone(w.settings!);
    settings.responsibilities.sales = 'delegated';
    operate(w, { type: 'settings', settings });

    expect(accepted.status).toBe('completed');
    expect(refused.status).toBe('rejected');
    expect(sold.status).toBe('sold');
    expect(kept.status).toBe('active');
    expect(activePlayers(w).length).toBeGreaterThanOrEqual(14);

    for (const bid of [accepted, refused]) {
      const report = w.inbox?.find((item) => item.ref === bid.id);
      expect(report).toMatchObject({ kind: 'staff-report', attention: false });
      expect(report?.title).toMatch(/^단장이 /);
      expect(report?.detail).toMatch(/평가 가치의 \d+%/);
      expect(report?.detail).toContain('구단이 버틴 선');
    }
    expect(
      unreadAttention(w).filter(
        (item) => item.kind === 'incoming-bid' || item.kind === 'staff-report',
      ),
    ).toEqual([]);
  });
});
