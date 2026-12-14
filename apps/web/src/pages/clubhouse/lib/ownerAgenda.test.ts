import { describe, expect, it } from 'vitest';
import type { InboxItem, World } from '../../../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { currentDay, nextOwnFixture } from '../../../../../../packages/engine/src/calendar';
import { approvalRequests } from '../../../runtime/progression';
import { ownerAgenda } from './ownerAgenda';

const base = careerWorld({ country: 'ENG', seed: 'owner-agenda' });
/** A world in `mode`; the first own fixture is on day 7, so day 6 is its eve. */
function world(mode: 'automatic' | 'manual', day = 3) {
  const w = structuredClone(base);
  w.settings!.mode = mode;
  w.calendar = { day };
  return w;
}
/** Two mediations the owner holds directly in manual mode, waiting `waits` days each. */
function withApprovals(w: World, waits: number[]) {
  w.settings!.responsibilities.recruitment = 'direct';
  w.mediations = waits.map(
    (_, index) =>
      ({
        id: `mediation-${index}`,
        status: 'pending',
        manager: { name: 'Manager' },
        director: { name: 'Director' },
      }) as unknown as NonNullable<World['mediations']>[number],
  );
  w.approvalWaits = Object.fromEntries(
    approvalRequests(w).map((item, index) => [item.id, waits[index]]),
  );
  return w;
}
function withWindowReport(w: World) {
  w.settings!.observations.windowOpen = true;
  w.inbox = [
    ...(w.inbox ?? []),
    {
      id: 'window',
      kind: 'window-open',
      year: w.year,
      day: currentDay(w),
      title: '여름 이적시장 개장',
      detail: '',
      attention: true,
    } as InboxItem,
  ];
  return w;
}

describe('ownerAgenda (→WEB-11)', () => {
  it('states overdue approvals first, with their count and the morale a round costs', () => {
    const w = withWindowReport(withApprovals(world('manual', 6), [9, 7, 2]));
    expect(ownerAgenda(w)).toEqual({ kind: 'overdue', count: 2, morale: expect.any(Number) });
    expect((ownerAgenda(w) as { morale: number }).morale).toBeGreaterThan(0);
  });

  it('then waiting approvals, with their count and the nearest 결재 기한 as the queue reads it', () => {
    const w = withWindowReport(withApprovals(world('manual', 6), [1, 4, 2]));
    // The days themselves: the line writes them D-n in the reader's digits.
    expect(ownerAgenda(w)).toEqual({ kind: 'waiting', count: 3, left: 3 });
  });

  it('then a match-eve report in either mode, before a window that opened the same day', () => {
    for (const mode of ['automatic', 'manual'] as const) {
      const w = withWindowReport(world(mode, 6));
      const fixture = nextOwnFixture(w)!;
      expect(ownerAgenda(w)).toEqual({
        kind: 'match-eve',
        fixture,
        opponent: fixture.home === w.playerClub ? fixture.away : fixture.home,
        automatic: mode === 'automatic',
      });
    }
  });

  it('then an unread window-opening report, and none once it is read', () => {
    const w = withWindowReport(world('automatic'));
    expect(ownerAgenda(w)).toEqual({ kind: 'window', title: '여름 이적시장 개장' });
    w.inbox!.at(-1)!.read = true;
    expect(ownerAgenda(w).kind).toBe('clear');
  });

  it('else nothing waits, naming the next own fixture and the mode', () => {
    for (const mode of ['automatic', 'manual'] as const) {
      const w = world(mode);
      const fixture = nextOwnFixture(w)!;
      expect(ownerAgenda(w)).toEqual({
        kind: 'clear',
        fixture,
        opponent: fixture.home === w.playerClub ? fixture.away : fixture.home,
        automatic: mode === 'automatic',
      });
    }
  });

  it('names no fixture in a world without a next own fixture', () => {
    const w = world('automatic');
    w.fixtures = [];
    w.cups = [];
    w.europe = [];
    expect(nextOwnFixture(w)).toBeUndefined();
    expect(ownerAgenda(w)).toEqual({ kind: 'clear', automatic: true });
  });

  it('states no report until the clock has stopped, nor an unfinished observation as one', () => {
    const eve = withWindowReport(world('automatic', 6));
    expect(ownerAgenda(eve, { stopped: false }).kind).toBe('clear');
    expect(ownerAgenda(eve, { stopped: true, observing: true }).kind).toBe('window');
    // Approvals still read while the clock runs (→WEB-97).
    const waiting = withApprovals(world('manual', 6), [1]);
    expect(ownerAgenda(waiting, { stopped: false }).kind).toBe('waiting');
  });

  it('returns exactly one case and leaves the world untouched', () => {
    const w = withWindowReport(withApprovals(world('manual', 6), [9]));
    const before = JSON.stringify(w);
    expect(Object.keys(ownerAgenda(w))).toContain('kind');
    expect(JSON.stringify(w)).toBe(before);
  });
});
