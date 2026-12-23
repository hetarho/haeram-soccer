import { describe, expect, it } from 'vitest';
import { profileTimes, type CpuProfile, type ProfileNode } from './profile-times';

const node = (id: number, functionName: string, children: number[] = []): ProfileNode => ({
  id,
  callFrame: functionName.startsWith('(')
    ? { functionName, url: '', lineNumber: -1 }
    : { functionName, url: 'file:///tmp/w.mjs', lineNumber: functionName === 'a' ? 9 : 19 },
  children,
});

// (root) → a → b → a (a recursion), and (root) → (idle).
const nodes = [
  node(1, '(root)', [2, 5]),
  node(2, 'a', [3]),
  node(3, 'b', [4]),
  node(4, 'a'),
  node(5, '(idle)'),
];
const sum = (m: Map<string, number>) => [...m.values()].reduce((x, y) => x + y, 0);

describe('CPU profile times', () => {
  it('weights each sample by the time until the next one', () => {
    // Stamps 1100 a, 1300 b, 1350 a→b→a, 1750 idle, 2750 a→b→a, 2450 b (out of order), end 3000.
    const profile: CpuProfile = {
      nodes,
      startTime: 1000,
      endTime: 3000,
      samples: [2, 3, 4, 5, 4, 3],
      timeDeltas: [100, 200, 50, 400, 1000, -300],
    };
    const t = profileTimes(profile);
    // In time order: a 200, b 50, a 400, idle 700 (left out), b 300, a 250 up to the end.
    expect([...t.self]).toEqual([
      ['a w.mjs:10', 850],
      ['b w.mjs:20', 350],
    ]);
    // a is on every non-idle stack and counts once where it recurs; b is under all but the first.
    expect(Object.fromEntries(t.inclusive)).toEqual({ 'a w.mjs:10': 1200, 'b w.mjs:20': 1000 });
    expect(t.total).toBe(1200);
    expect(sum(t.self)).toBe(t.total);
    expect(t.total).toBe(3000 - 1100 - 700);
    expect(t.samples).toBe(5);
  });

  it('gives a last sample stamped after the end no time', () => {
    const t = profileTimes({
      nodes,
      startTime: 0,
      endTime: 250,
      samples: [2, 3],
      timeDeltas: [100, 200],
    });
    expect(Object.fromEntries(t.self)).toEqual({ 'a w.mjs:10': 200, 'b w.mjs:20': 0 });
    expect(t.total).toBe(200);
  });

  it('refuses a profile whose deltas do not match its samples', () => {
    expect(() =>
      profileTimes({ nodes, startTime: 0, endTime: 10, samples: [2, 3], timeDeltas: [1] }),
    ).toThrow(/2 samples but 1 time deltas/);
  });
});
