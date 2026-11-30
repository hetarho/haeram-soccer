import { describe, expect, it } from 'vitest';
import { retiredFromFootball, STAFF_RETIREMENT_AGE, staffRetirementAge } from './coaching';
import { hireStaff, seasonStaff } from './index';
import { staffMember } from './staff';
import { staffAuthority } from './testing';
import { world } from './staff.testkit';

describe('the age a manager or coach retires at (→STAFF-16)', () => {
  it('is a triangular draw from 60 to 76, most often about 67', () => {
    const counts = new Map<number, number>();
    let sum = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const age = staffRetirementAge('retire-dist', `p${i}`);
      expect(Number.isInteger(age)).toBe(true);
      counts.set(age, (counts.get(age) ?? 0) + 1);
      sum += age;
    }
    const ages = [...counts.keys()].sort((a, b) => a - b);
    expect(ages[0]).toBe(STAFF_RETIREMENT_AGE.min);
    expect(ages.at(-1)).toBe(STAFF_RETIREMENT_AGE.max);
    const mode = [...counts].sort((a, b) => b[1] - a[1])[0]![0];
    expect(Math.abs(mode - STAFF_RETIREMENT_AGE.mode)).toBeLessThanOrEqual(1);
    // The triangular mean (60 + 67 + 76) / 3.
    expect(sum / n).toBeCloseTo((60 + 67 + 76) / 3, 0);
    // Nobody retires at exactly 70 by rule: 70 is one age among many.
    expect((counts.get(70) ?? 0) / n).toBeLessThan(0.15);
  });

  it('is keyed by the seed and his person alone', () => {
    const first = staffRetirementAge('retire-key', 'manager-a');
    for (let i = 0; i < 50; i++) staffRetirementAge('retire-key', `someone-${i}`);
    expect(staffRetirementAge('retire-key', 'manager-a')).toBe(first);
    const seeds = new Set(
      Array.from({ length: 40 }, (_, i) => staffRetirementAge(`seed-${i}`, 'manager-a')),
    );
    expect(seeds.size).toBeGreaterThan(1);
  });

  it('retires him at the first close at or after it; nobody without an age retires', () => {
    const at = staffRetirementAge('retire-close', 'coach');
    const w = { seed: 'retire-close', year: 1980 };
    expect(retiredFromFootball(w, 'coach', 1980 - at + 1)).toBe(false);
    expect(retiredFromFootball(w, 'coach', 1980 - at)).toBe(true);
    expect(retiredFromFootball(w, 'coach', undefined)).toBe(false);
  });
});

describe('an own coach reaching his retirement (→STAFF-16, STAFF-15)', () => {
  function retiring(seed: string) {
    const w = world(seed);
    hireStaff(w, 'attack', 0);
    const hired = staffMember(w, 'attack')!;
    w.staff = w.staff!.map((member) =>
      member.role === 'attack'
        ? {
            ...member,
            born: w.year + 1 - staffRetirementAge(w.seed, member.person ?? member.id),
            until: w.year + 3,
          }
        : member,
    );
    return { w, hired };
  }

  it('leaves the post vacant and tells the owner while staff appointments are his', () => {
    const { w, hired } = retiring('coach-retires');
    w.year += 1;
    seasonStaff(w);
    expect(staffMember(w, 'attack')).toBeUndefined();
    expect(w.inbox?.some((item) => item.kind === 'staff-renewal' && item.ref === hired.id)).toBe(
      true,
    );
    // The volunteer in the next post has no age and stays.
    expect(staffMember(w, 'defense')).toBeDefined();
    // A retired coach joins no pool.
    expect((w.staffMarket?.free.attack ?? []).some((m) => m.id === hired.id)).toBe(false);
  });

  it('is replaced by the staff when the department is delegated', () => {
    const { w, hired } = retiring('coach-retires-delegated');
    w.settings = staffAuthority(4);
    w.year += 1;
    seasonStaff(w);
    const now = staffMember(w, 'attack');
    expect(now).toBeDefined();
    expect(now!.id).not.toBe(hired.id);
  });

  it('keeps a coach a season short of his age', () => {
    const { w, hired } = retiring('coach-not-yet');
    seasonStaff(w);
    expect(staffMember(w, 'attack')?.id).toBe(hired.id);
  });
});
