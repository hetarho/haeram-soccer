import type { Fixture, World } from '../../../../../../packages/contracts/src/types';
import { nextOwnFixture } from '../../../../../../packages/engine/src/calendar';
import { settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import {
  approvalRequests,
  nearestStanding,
  overdueSummary,
  pendingMatchReport,
  stoppingEvents,
} from '../../../runtime/progression';

/**
 * The single most urgent owner matter home's first line states (→WEB-11), first case that holds:
 * overdue approvals, waiting approvals, an observation report awaiting the owner, else nothing.
 */
export type OwnerAgenda =
  | { kind: 'overdue'; count: number; morale: number }
  /** `left`: whole days to the nearest 결재 기한, which the queue writes D-n. */
  | { kind: 'waiting'; count: number; left: number }
  | { kind: 'match-eve'; fixture: Fixture; opponent: string; automatic: boolean }
  | { kind: 'window'; title: string }
  | { kind: 'clear'; fixture?: Fixture; opponent?: string; automatic: boolean };

export interface AgendaClock {
  /**
   * The clock has stopped on the shown day and its computed days have been shown (→WEB-97): only
   * then is a report stated.
   */
  stopped: boolean;
  /** An unfinished observation is waiting to resume; it is not a waiting report (→WEB-83). */
  observing?: boolean;
}

/** Our opponent in `fixture`, as NEXT MATCH names it. */
function opponentOf(w: World, fixture: Fixture) {
  return fixture.home === w.playerClub ? fixture.away : fixture.home;
}

/** Reads current facts only: no command, no engine read beyond the world in hand. */
export function ownerAgenda(w: World, clock: AgendaClock = { stopped: true }): OwnerAgenda {
  const requests = approvalRequests(w);
  const { overdue, morale } = overdueSummary(w, requests);
  if (overdue > 0) return { kind: 'overdue', count: overdue, morale };
  const nearest = nearestStanding(w, requests);
  if (nearest) return { kind: 'waiting', count: requests.length, left: nearest.left };
  const automatic = settingsOf(w).mode === 'automatic';
  if (clock.stopped) {
    const eve = clock.observing ? undefined : pendingMatchReport(w);
    if (eve) return { kind: 'match-eve', fixture: eve, opponent: opponentOf(w, eve), automatic };
    const window = stoppingEvents(w).find((item) => item.kind === 'window-open');
    if (window) return { kind: 'window', title: window.title };
  }
  const next = nextOwnFixture(w);
  return next
    ? { kind: 'clear', fixture: next, opponent: opponentOf(w, next), automatic }
    : { kind: 'clear', automatic };
}
