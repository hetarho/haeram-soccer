import { describe, expect, it } from 'vitest';
import { canonical } from '../../contracts/src/index';
import { simulateSeason } from './season';
import { operate } from './operations';
import { advanceDays, advanceRound, prepareRound } from './season';
import { assertNextEvent } from './next-event';
import { careerEnded, ENDED_MESSAGE } from './owner';
import { careerWorld } from './career.testkit';
import { manualSettings } from './testing';

/** A founded career stepped manually, so the next-event step is open to it. */
const world = () => {
  const w = careerWorld({ seed: 'owner-foundation' });
  w.settings = manualSettings();
  return w;
};

describe('an ended career (→OWNER-16)', () => {
  it('preserves legacy facts on an already ended career', () => {
    const w = world();
    w.ended = 'club';
    w.bankrupt = { year: w.year, round: 1, day: 1 };
    expect(careerEnded(w)).toBe(true);
    operate(w, { type: 'read-inbox' });
    expect(w.ended).toBe('club');
    expect(w.bankrupt).toEqual({ year: w.year, round: 1, day: 1 });
  });
  it.each(['club', 'owner', 'fans'] as const)(
    'advances nothing and reads only the inbox after %s',
    (cause) => {
      const w = world();
      expect(careerEnded(w)).toBe(false);
      w.ended = cause;
      expect(careerEnded(w)).toBe(true);
      const before = canonical(w),
        revision = w.revision;
      expect(advanceDays(w, 3)).toBeUndefined();
      expect(advanceRound(w)).toBeUndefined();
      expect(prepareRound(w, () => undefined)).toBe(false);
      // A whole-season loop stops too, whether the career ended mid-season or at a close.
      expect(simulateSeason(w)).toBe(w);
      expect(() => assertNextEvent(w)).toThrow('중요한 구단 상태를 먼저 확인하세요.');
      expect(() =>
        operate(w, { type: 'transfer-stance', id: w.players[0]!.id, stance: 'listed' }),
      ).toThrow(ENDED_MESSAGE);
      expect(canonical(w)).toBe(before);
      operate(w, { type: 'read-inbox' });
      expect(w.revision).toBe(revision + 1);
    },
  );
});
