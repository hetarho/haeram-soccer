import { describe, expect, it } from 'vitest';
import { clubMilestones } from '../../../../packages/engine/src/index';
import { careerWorld } from '../../../../packages/engine/src/career.testkit';
import type { StoragePort } from '../adapters/repository';
import type { ClientState } from './client';
import type { View } from './protocol';
import { projectWorldFacts } from './worldProjection';
import {
  NOTIFICATIONS_KEY,
  createGameStore,
  createNotificationStore,
  shareView,
  withoutStoppedReads,
} from './store';

function view(): View {
  const world = careerWorld({ country: 'ENG', seed: 'stable-store' });
  return {
    world: projectWorldFacts(world),
    coaches: {},
    milestones: clubMilestones(world),
    totalMatches: 0,
    tallies: { players: {}, leagueReds: {} },
    managers: [],
    transfers: [],
    sponsors: [],
    annualCost: '0',
    coefficient: 0,
    news: [],
  };
}

const state = (v: View): ClientState => ({
  view: v,
  busy: false,
  processing: false,
  activity: 'idle',
  savedRevision: v.world.revision,
  progress: 0,
});

describe('selective simulation snapshots', () => {
  it('publishes prepared client views and metadata without reading their nested records', () => {
    let reads = 0;
    const tables = { club: { points: 3 } },
      prepared = {
        world: {
          id: 'prepared',
          revision: 1,
          calendar: { day: 1 },
          get tables() {
            reads++;
            return tables;
          },
        },
      } as unknown as View,
      store = createGameStore();
    let changedViews = 0,
      publications = 0;
    store.subscribe((next, previous) => {
      publications++;
      if (next.view !== previous.view) changedViews++;
    });
    store.publish(state(prepared), { viewShared: true });
    store.publish({ ...state(prepared), processing: true }, { viewShared: true });
    store.publish({ ...state(prepared), savedRevision: 0 }, { viewShared: true });
    store.publish({ ...state(prepared), busy: true }, { viewShared: true });
    store.publish({ ...state(prepared), busy: true }, { viewShared: true });
    expect(reads).toBe(0);
    expect(changedViews).toBe(1);
    expect(publications).toBe(4);
    expect(store.getSnapshot().view).toBe(prepared);
    expect(store.getSnapshot().busy).toBe(true);
  });

  it('preserves prepared snapshots, then reconciles an unprepared publication normally', () => {
    const first = {
        world: {
          id: 'prepared',
          revision: 1,
          calendar: { day: 1 },
          tables: { club: { points: 3 } },
        },
      } as unknown as View,
      second = { ...first, world: { ...first.world, revision: 2, calendar: { day: 2 } } },
      store = createGameStore(state(first));
    store.publish(state(second), { viewShared: true });
    expect(store.getSnapshot().view).toBe(second);
    expect(store.getSnapshot().view!.world.tables).toBe(first.world.tables);
    expect(first.world.calendar!.day).toBe(1);
    const raw = structuredClone(second);
    raw.world.calendar = { day: 3 };
    raw.world.revision = 3;
    store.publish(state(raw));
    expect(store.getSnapshot().view!.world.tables).toBe(first.world.tables);
    expect(store.getSnapshot().view!.world.calendar!.day).toBe(3);
    expect(second.world.calendar!.day).toBe(2);
    const replacement = structuredClone(raw);
    replacement.world.id = 'replacement';
    store.publish(state(replacement), { viewShared: true });
    expect(store.getSnapshot().view).toBe(replacement);
    expect(store.getSnapshot().view!.world.tables).not.toBe(first.world.tables);
  });

  it('keeps the view identity while the clock runs and strips a stopped-read view once', () => {
    const full = view();
    full.world.disciplineNames = {};
    const store = createGameStore();
    let notifications = 0;
    store.subscribe(() => notifications++);
    const running = (v: View): ClientState => ({ ...state(v), clockRunning: true });
    store.publish(running(full), { viewShared: true });
    const stripped = store.getSnapshot().view!;
    expect(stripped).not.toBe(full);
    expect(stripped.coaches).toBeUndefined();
    expect(stripped.managers).toBeUndefined();
    expect(stripped.transfers).toBeUndefined();
    expect(stripped.world.disciplineNames).toBeUndefined();
    expect(full.coaches).toBeDefined();
    // The day's four emits of an already stripped view change nothing.
    for (let emit = 0; emit < 4; emit++) store.publish(running(stripped), { viewShared: true });
    expect(store.getSnapshot().view).toBe(stripped);
    expect(store.getSnapshot().view!.world).toBe(stripped.world);
    expect(notifications).toBe(1);
    expect(withoutStoppedReads(stripped)).toBe(stripped);
  });

  it('suppresses cloned equal publications and preserves table/chart records on off days', () => {
    const initial = view(),
      store = createGameStore(state(initial));
    let publications = 0,
      tableChanges = 0,
      rankChanges = 0,
      dayChanges = 0;
    store.subscribe((next, previous) => {
      publications++;
      if (next.view?.world.tables !== previous.view?.world.tables) tableChanges++;
      if (next.view?.world.rankHistory !== previous.view?.world.rankHistory) rankChanges++;
      if (next.view?.world.calendar !== previous.view?.world.calendar) dayChanges++;
    });
    store.publish(structuredClone(state(initial)));
    expect(publications).toBe(0);
    for (let day = 1; day <= 6; day++) {
      const next = structuredClone(initial);
      next.world.calendar = { day };
      next.world.revision = day;
      store.publish(state(next));
    }
    const current = store.getSnapshot().view!;
    expect(publications).toBe(6);
    expect(dayChanges).toBe(6);
    expect(tableChanges).toBe(0);
    expect(rankChanges).toBe(0);
    for (const key of ['clubs', 'players', 'manager', 'fixtures', 'history', 'events'] as const)
      expect(current.world[key]).toBe(initial.world[key]);
    expect(current.world.calendar?.day).toBe(6);
  });

  it('updates changed records while preserving siblings, appended history and removed properties', () => {
    const initial = view(),
      next = structuredClone(initial),
      own = next.world.playerClub,
      other = next.world.clubs.find((club) => club.id !== own)!.id;
    initial.world.critical = 'Previous alert';
    next.world.tables[own].points = 3;
    next.world.rankHistory!.push({ ...next.world.rankHistory![0], round: 1, day: 7 });
    next.world.players[1].fatigue = 8;
    const current = shareView(initial, next)!;
    expect(current.world.tables).not.toBe(initial.world.tables);
    expect(current.world.tables[own].points).toBe(3);
    expect(current.world.tables[other]).toBe(initial.world.tables[other]);
    expect(current.world.players[0]).toBe(initial.world.players[0]);
    expect(current.world.players[1]).not.toBe(initial.world.players[1]);
    expect(current.world.rankHistory![0]).toBe(initial.world.rankHistory![0]);
    expect(current.world.rankHistory).toHaveLength(2);
    expect(current.world.critical).toBeUndefined();
    expect(Object.hasOwn(current.world, 'critical')).toBe(false);
  });

  it('does not reuse records from another world even when their values match', () => {
    const initial = view(),
      replacement = structuredClone(initial);
    replacement.world.id = 'replacement-world';
    const current = shareView(initial, replacement)!;
    expect(current).toBe(replacement);
    expect(current.world.tables).not.toBe(initial.world.tables);
  });
});

describe('system notifications (→WEB-66)', () => {
  class MemoryStorage implements StoragePort {
    data = new Map<string, string>();
    fail = false;
    getItem(key: string) {
      return this.data.get(key) ?? null;
    }
    setItem(key: string, value: string) {
      if (this.fail) throw new Error('QuotaExceededError');
      this.data.set(key, value);
    }
    removeItem(key: string) {
      this.data.delete(key);
    }
  }

  it('marks a read notification read and keeps that in this browser', () => {
    const storage = new MemoryStorage(),
      store = createNotificationStore(() => storage);
    store.add('기존 기록을 보존하고 새 게임 규칙으로 저장했습니다.');
    store.add('이전의 정상 체크포인트로 복구했습니다.');
    const [upgrade, recovery] = store.getState();
    expect([upgrade.read, recovery.read]).toEqual([false, false]);
    store.read(upgrade.id);
    expect(store.getState().map((item) => item.read)).toEqual([true, false]);
    // Another store over the same storage, as after a reload or in another tab.
    const reopened = createNotificationStore(() => storage);
    reopened.sync();
    expect(reopened.getState()).toEqual(store.getState());
    expect(JSON.parse(storage.getItem(NOTIFICATIONS_KEY)!).items[0]).toEqual({
      ...upgrade,
      read: true,
    });
    reopened.read();
    store.sync();
    expect(store.getState().every((item) => item.read)).toBe(true);
  });

  it('keeps unread notices until read, a few read ones, and memory when storage fails', () => {
    const storage = new MemoryStorage(),
      store = createNotificationStore(() => storage);
    storage.data.set(NOTIFICATIONS_KEY, JSON.stringify({ v: 1, items: [{ id: 'bad' }] }));
    store.sync();
    expect(store.getState()).toEqual([]);
    for (let n = 0; n < 8; n++) store.add(`읽은 알림 ${n}`);
    store.read();
    for (let n = 0; n < 8; n++) store.add(`새 알림 ${n}`);
    const kept = store.getState();
    expect(kept.filter((item) => !item.read)).toHaveLength(8);
    expect(kept.filter((item) => item.read).map((item) => item.text)).toEqual(
      [3, 4, 5, 6, 7].map((n) => `읽은 알림 ${n}`),
    );
    storage.fail = true;
    store.add('다른 탭이 닫혀 이 탭에서 이어서 플레이합니다.');
    expect(store.getState()).toHaveLength(14);
    expect(JSON.parse(storage.getItem(NOTIFICATIONS_KEY)!).items).toHaveLength(13);
    storage.fail = false;
    store.read(store.getState().at(-1)!.id);
    expect(JSON.parse(storage.getItem(NOTIFICATIONS_KEY)!).items).toEqual(store.getState());
  });

  it('tells a notice still unread once, and again only after it was read', () => {
    const storage = new MemoryStorage(),
      store = createNotificationStore(() => storage),
      recovery = '이전의 정상 체크포인트로 복구했습니다.';
    store.add(recovery);
    // Another tab or a reload adds it again while the first is unread.
    const reopened = createNotificationStore(() => storage);
    reopened.add(recovery);
    store.add(recovery);
    expect(store.getState()).toHaveLength(1);
    store.read();
    store.add(recovery);
    expect(store.getState().map((item) => [item.text, item.read])).toEqual([
      [recovery, true],
      [recovery, false],
    ]);
  });
});
