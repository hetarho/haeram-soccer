import { describe, expect, it } from 'vitest';
import { ownerLedgerTotals } from './ledger-totals';

const row = (kind: string, amount?: string, year = 2000, currency = 'GBP') => ({
  year,
  currency,
  kind,
  amount,
});

describe('owner ledger totals', () => {
  it('reads each selected record once and returns exact signed strings, including zero', () => {
    const records = [
      row('owner-dividend', '0'),
      row('owner-injection', '9007199254740995'),
      row('owner-living', '40'),
      row('owner-living'),
      row('owner-business', '-9007199254740997'),
      row('owner-business', '+4'),
      row('owner-business', ''),
      row('owner-business', 'invalid', 2000, 'EUR'),
      row('owner-business-extra', 'invalid'),
      row('toString', 'invalid'),
    ];
    let reads = 0;
    const tracked = records.map((record) => ({
      ...record,
      get currency() {
        reads++;
        return record.currency;
      },
    }));
    expect(ownerLedgerTotals(tracked, 'GBP')).toEqual({
      business: '-9007199254740993',
      living: '40',
      injected: '9007199254740995',
      dividend: '0',
    });
    expect(reads).toBe(records.length);
    records[2].amount = '50';
    expect(ownerLedgerTotals(records, 'GBP').living).toBe('50');
  });

  it('applies the closing year to held events and validates amounts in account order', () => {
    const records = [row('owner-business', 'old', 1999), row('owner-business', '5')];
    expect(ownerLedgerTotals(records, 'GBP', 2000).business).toBe('5');
    expect(() =>
      ownerLedgerTotals(
        [
          row('owner-dividend', 'bad-dividend'),
          row('owner-business', 'bad-business'),
          row('owner-business', 'another'),
        ],
        'GBP',
      ),
    ).toThrow('bad-business');
  });
});
