import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { careerWorld } from '../../../../packages/engine/src/career.testkit';
import type { MatchPlayback } from '../../../../packages/contracts/src/types';
import type { GameClient } from './client';
import { gameStore, initialClientState } from './store';
import { operatingCosts } from '../../../../packages/engine/src/finance';
import { nextOwnFixture } from '../../../../packages/engine/src/calendar';
import {
  clubCrisisDetail,
  clubDistressLine,
  crisisBegan,
  crisisTitle,
  PACE_MS,
  ProgressionController,
  RESULT_NOTICE_MS,
} from './progression';
import { useMatchView } from './matchView';
import type { Reply, View } from './protocol';

const w = careerWorld({ country: 'ENG', seed: 'clock-regression' });
function playback(id: string): MatchPlayback {
  return {
    record: { id } as MatchPlayback['record'],
    frames: [{ minute: 1 }] as MatchPlayback['frames'],
    squads: [[], []],
  };
}
/**
 * These cases pin the clock's rules a day at a time; computing ahead of the shown date has its own
 * suite (progression.runahead.test.ts).
 */
const ONE_DAY_AT_A_TIME = { x1: 0, x2: 0, x5: 0, x10: 0, max: 0 };
function setup(current?: MatchPlayback, world = w) {
  gameStore.publish({
    ...initialClientState,
    busy: false,
    processing: false,
    activity: 'idle',
    savedRevision: w.revision,
    playback: current,
    view: { world } as View,
  });
  const command = vi.fn(async () => ({ ok: true, requestId: 'test', view: { world: w } as View }));
  const saveSoon = vi.fn();
  // Like the client, an automatic day's view is held until the clock reveals it.
  const held: View[] = [];
  const client = {
    async command(...args: unknown[]) {
      const reply = await (command as (...args: unknown[]) => Promise<Reply | undefined>)(...args);
      if ((args[1] as { automatic?: boolean })?.automatic && reply?.ok && reply.view)
        held.push(reply.view);
      return reply;
    },
    reveal(all = false) {
      const shown = held.splice(0, all ? held.length : 1);
      if (shown.length) gameStore.publish({ ...gameStore.getSnapshot(), view: shown.at(-1) });
      return shown.length;
    },
    cancel: vi.fn(),
    saveSoon,
    refreshStoppedReads: vi.fn(async () => {}),
    setClockRunning: (clockRunning: boolean) => gameStore.setState({ clockRunning }),
  } as unknown as GameClient;
  const controller = new ProgressionController(client, ONE_DAY_AT_A_TIME);
  return { controller, command, client, saveSoon };
}
let controller: ProgressionController | undefined;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  controller?.dispose();
  controller = undefined;
  useMatchView.setState({ matchId: undefined, finished: false });
  gameStore.publish({ ...initialClientState });
  vi.useRealTimers();
});

describe('the global progression clock', () => {
  it('publishes a continuous edit lock over worker ticks and releases it on stop', () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    expect(gameStore.getState().clockRunning).toBe(true);
    for (const processing of [true, false, true, false]) {
      gameStore.setState({ processing });
      expect(gameStore.getState().clockRunning).toBe(true);
    }
    controller.pause();
    expect(gameStore.getState().clockRunning).toBe(false);
  });
  it.each([{ processing: true }, { pendingActions: 1 }, { busy: true }])(
    'waits for admitted work before starting: %j',
    (pending) => {
      const s = setup();
      controller = s.controller;
      gameStore.setState(pending);
      controller.start();
      expect(controller.store.getState().running).toBe(false);
      expect(gameStore.getState().clockRunning).not.toBe(true);
    },
  );
  it('pauses only while a suspension source holds and resumes without a restart', async () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(1);
    controller.setSuspended(true, 'visibility');
    controller.setSuspended(true, 'other');
    await vi.advanceTimersByTimeAsync(2000);
    expect(s.command).toHaveBeenCalledTimes(1);
    expect(controller.store.getState().running).toBe(true);
    controller.setSuspended(false, 'visibility');
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(1);
    controller.setSuspended(false, 'other');
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(2);
  });
  it('resumes a clock that watching stopped once the owner leaves the match', async () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    controller.beginWatch();
    expect(controller.store.getState().running).toBe(false);
    controller.setWatching(true);
    controller.setWatching(false);
    expect(controller.store.getState().running).toBe(true);
    // A match-eve watch resumes as playing through would; the owner's own stop never does.
    controller.pause();
    controller.beginWatch(true);
    controller.endWatch();
    expect(controller.store.getState().running).toBe(true);
    controller.pause();
    controller.beginWatch();
    controller.endWatch();
    expect(controller.store.getState().running).toBe(false);
  });

  it('stops for the owner office and resumes on leaving only the clock it stopped (→WEB-98)', () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    controller.enterOffice();
    expect(controller.store.getState().running).toBe(false);
    // Stopping saves the automatic progress as any stop does.
    expect(s.saveSoon).toHaveBeenCalled();
    controller.leaveOffice();
    expect(controller.store.getState().running).toBe(true);
    // A second leave without an entry starts nothing.
    controller.pause();
    controller.leaveOffice();
    expect(controller.store.getState().running).toBe(false);
    // A clock already stopped stays stopped across a visit.
    controller.enterOffice();
    controller.leaveOffice();
    expect(controller.store.getState().running).toBe(false);
  });
  it('leaves a manual clock alone in the owner office', () => {
    const world = structuredClone(w);
    world.settings!.mode = 'manual';
    const s = setup(undefined, world);
    controller = s.controller;
    controller.enterOffice();
    controller.leaveOffice();
    expect(controller.store.getState().running).toBe(false);
    expect(s.command).not.toHaveBeenCalled();
  });

  it('cancels an in-flight auto request on stop and never leaves a running timer after disposal', async () => {
    const s = setup();
    controller = s.controller;
    s.command.mockImplementation(() => new Promise(() => {}));
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    controller.stop('관전을 위해 자동 진행을 멈췄습니다.');
    expect(s.client.cancel).toHaveBeenCalled();
    controller.dispose();
    await vi.advanceTimersByTimeAsync(3000);
    expect(s.command).toHaveBeenCalledTimes(1);
  });

  it('advances background days without depending on mounted tabs', async () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(s.command).toHaveBeenCalledTimes(3);
    expect(s.command).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'advance-days', days: 1 }),
      { background: true, automatic: true },
    );
    // x10 is one day every 0.1 s.
    controller.setPace('x10');
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(13);
    expect(s.command).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'advance-days', days: 1 }),
      { background: true, automatic: true },
    );
    controller.stop();
    await vi.advanceTimersByTimeAsync(2000);
    expect(s.command).toHaveBeenCalledTimes(13);
  });
  it('steps one day a beat after the last at x10 beside a 0.8 s background save and saves when it stops', async () => {
    const s = setup();
    controller = s.controller;
    let revision = w.revision;
    // Each day takes the engine 20 ms; the client's view moves on with it, saved or not. Computed
    // only on its turn, each day lands 20 ms late and the next follows 0.1 s after it shows.
    s.command.mockImplementation(async () => {
      gameStore.publish({ ...gameStore.getSnapshot(), processing: true });
      await new Promise((resolve) => setTimeout(resolve, 20));
      const next = { ...w, revision: ++revision };
      gameStore.publish({
        ...gameStore.getSnapshot(),
        processing: false,
        view: { world: next } as View,
      });
      return { ok: true, requestId: 'day', view: { world: next } as View };
    });
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(150);
    expect(s.command).toHaveBeenCalledTimes(1);
    // The client saves that day in the background, which takes 0.8 s (→SAVE-8).
    const saved = revision;
    setTimeout(() => gameStore.publish({ ...gameStore.getSnapshot(), savedRevision: saved }), 800);
    await vi.advanceTimersByTimeAsync(400);
    // Steps at 0.1, 0.22, 0.34 and 0.46 s: none waits for the save.
    expect(s.command).toHaveBeenCalledTimes(4);
    expect(gameStore.getSnapshot().savedRevision).toBe(w.revision);
    await vi.advanceTimersByTimeAsync(500);
    expect(s.command).toHaveBeenCalledTimes(8);
    expect(gameStore.getSnapshot().savedRevision).toBe(saved);
    // Ordinary steps never owe days: each carries one.
    const calls = s.command.mock.calls as unknown as [{ days: number }][];
    expect(calls.map(([cmd]) => cmd.days)).toEqual(Array(8).fill(1));
    // The clock never saves per step; stopping it saves at once.
    expect(s.saveSoon).not.toHaveBeenCalled();
    controller.stop();
    expect(s.saveSoon).toHaveBeenCalledTimes(1);
  });
  it('holds the calendar in observation and never starts another fixture from its finish', async () => {
    const s = setup(playback('first'));
    controller = s.controller;
    controller.setWatching(true);
    controller.start();
    await vi.advanceTimersByTimeAsync(5000);
    expect(controller.store.getState().running).toBe(false);
    expect(s.command).not.toHaveBeenCalled();
    gameStore.publish({ ...gameStore.getSnapshot(), playback: playback('finished') });
    await vi.advanceTimersByTimeAsync(5000);
    expect(s.command).not.toHaveBeenCalled();
  });
  it('stops a running clock on returning to live observation and resumes only on leaving', async () => {
    const s = setup(playback('live'));
    controller = s.controller;
    controller.start();
    controller.setWatching(true);
    expect(controller.store.getState().running).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(s.command).not.toHaveBeenCalled();
    controller.setWatching(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'advance-days', days: 1, stop: ['match'] },
      { background: true, automatic: true },
    );
    gameStore.publish({
      ...gameStore.getSnapshot(),
      view: { world: { ...w, critical: '현금 부족' } } as View,
    });
    expect(controller.store.getState().running).toBe(false);
  });

  it('stops for a fresh attention event and keeps running past events already seen', async () => {
    const s = setup();
    controller = s.controller;
    const notified = structuredClone(w);
    notified.settings!.observations.windowOpen = true;
    notified.calendar = { day: 1 };
    notified.inbox = [
      {
        id: 'window',
        year: w.year,
        day: 1,
        kind: 'window-open',
        title: '여름 이적시장이 열렸어요',
        detail: '9월 1일 마감',
        attention: true,
      },
    ];
    s.command.mockImplementation(async () => ({
      ok: true,
      requestId: 'test',
      view: { world: notified } as View,
    }));
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState().running).toBe(false);
    expect(controller.store.getState().reason).toBe('여름 이적시장이 열렸어요');
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: notified } as View });
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState().running).toBe(true);
  });
  it('names the 파산 위기 a step begins and nothing for one under way or an ended career (→WEB-56)', () => {
    const debt = structuredClone(w);
    debt.cash = '-1';
    debt.distress = { stage: 1, overHalfRounds: 0 };
    expect(crisisBegan(w, debt)).toBe('club');
    expect(crisisBegan(debt, structuredClone(debt))).toBeUndefined();
    for (const stage of [2, 3] as const) {
      const next = { ...debt, distress: { stage, overHalfRounds: 8 } };
      expect(crisisBegan(debt, next)).toBe('club');
      expect(crisisBegan(next, next)).toBeUndefined();
      expect(crisisBegan(next, debt)).toBeUndefined();
    }
    expect(crisisBegan({ ...debt, distress: undefined }, debt)).toBe('club');
    const broke = structuredClone(w);
    broke.owner!.ownerCrisis = { since: { year: w.year, day: 1 } };
    expect(crisisBegan(w, broke)).toBe('owner');
    expect(crisisBegan(broke, broke)).toBeUndefined();
    const renewed = structuredClone(broke);
    renewed.owner!.ownerCrisis!.since.year++;
    expect(crisisBegan(broke, renewed)).toBe('owner');
    expect(
      crisisBegan(w, { ...debt, bankrupt: { year: w.year, round: 1, day: 1 } }),
    ).toBeUndefined();
    expect(crisisTitle(broke, 'owner')).toBe('구단주 파산 위기');
    expect(crisisTitle(debt, 'club')).toBe('재정 경고');
    expect(clubCrisisDetail(debt)).toContain('8라운드');
    expect(clubCrisisDetail({ ...debt, distress: { stage: 2, overHalfRounds: 8 } })).toContain(
      '자유계약',
    );
    const administration = { ...debt, distress: { stage: 3 as const, overHalfRounds: 8 } };
    expect(clubCrisisDetail(administration)).toContain('승점 10점');
    expect(clubCrisisDetail(administration)).toContain('시즌 마감');
    const annual = BigInt(operatingCosts(debt).annual);
    expect(BigInt(clubDistressLine(debt))).toBe(annual / 2n);
    expect(BigInt(clubDistressLine(administration))).toBe((annual + 1n) / 2n);
  });
  it('stops a running clock once behind a warning when a 파산 위기 begins, and only the owner restarts it (→WEB-56)', async () => {
    const s = setup();
    controller = s.controller;
    const debt = structuredClone(w);
    debt.cash = '-1';
    debt.distress = { stage: 1, overHalfRounds: 0 };
    s.command.mockImplementation(async () => ({
      ok: true,
      requestId: 'test',
      view: { world: debt } as View,
    }));
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState()).toMatchObject({
      running: false,
      crisis: 'club',
      reason: crisisTitle(debt, 'club'),
    });
    expect(s.saveSoon).toHaveBeenCalled();
    // Closing the warning leaves the clock stopped.
    controller.clearCrisis();
    const sent = s.command.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(controller.store.getState()).toMatchObject({ running: false, crisis: undefined });
    expect(s.command.mock.calls.length).toBe(sent);
    // The same crisis going on never stops the clock again.
    const deeper = structuredClone(debt);
    deeper.distress!.overHalfRounds = 2;
    s.command.mockImplementation(async () => ({
      ok: true,
      requestId: 'test',
      view: { world: deeper } as View,
    }));
    controller.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(controller.store.getState()).toMatchObject({ running: true, crisis: undefined });
    for (const stage of [2, 3] as const) {
      const entered = { ...deeper, distress: { stage, overHalfRounds: 8 } };
      s.command.mockResolvedValue({
        ok: true,
        requestId: 'stage',
        view: { world: entered } as View,
      });
      await vi.advanceTimersByTimeAsync(1000);
      expect(controller.store.getState()).toMatchObject({ running: false, crisis: 'club' });
      controller.clearCrisis();
      controller.start();
      await vi.advanceTimersByTimeAsync(1000);
      expect(controller.store.getState()).toMatchObject({ running: true, crisis: undefined });
    }
  });
  it("stops for the owner's 구단주 파산 위기 too, and leaving a match or the office never resumes it", async () => {
    const s = setup();
    controller = s.controller;
    const broke = structuredClone(w);
    broke.owner!.ownerCrisis = { since: { year: w.year, day: 1 } };
    s.command.mockImplementation(async () => ({
      ok: true,
      requestId: 'test',
      view: { world: broke } as View,
    }));
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState()).toMatchObject({
      running: false,
      crisis: 'owner',
      reason: '구단주 파산 위기',
    });
    controller.clearCrisis();
    controller.endWatch();
    controller.leaveOffice();
    await vi.advanceTimersByTimeAsync(3000);
    expect(controller.store.getState().running).toBe(false);
  });
  it('never opens a crisis warning for fan pressure or a manual arrival', async () => {
    const world = structuredClone(w);
    const pressure = structuredClone(world);
    pressure.owner!.fanCrisis = { rounds: 1 };
    const s = setup(undefined, world);
    controller = s.controller;
    s.command.mockResolvedValue({ ok: true, requestId: 'fans', view: { world: pressure } as View });
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState().running).toBe(true);
    expect(controller.store.getState().crisis).toBeUndefined();
    controller.dispose();
    world.settings!.mode = 'manual';
    const manual = setup(undefined, world);
    controller = manual.controller;
    const reached = structuredClone(world);
    reached.distress = { stage: 3, overHalfRounds: 8 };
    manual.command.mockResolvedValue({
      ok: true,
      requestId: 'manual',
      view: { world: reached } as View,
    });
    await controller.nextEvent();
    expect(controller.store.getState().running).toBe(false);
    expect(controller.store.getState().crisis).toBeUndefined();
  });
  it('plays on once the owner decides the last event that stopped a running clock (→WEB-42)', async () => {
    const s = setup();
    controller = s.controller;
    const item = (id: string) => ({
      id,
      year: w.year,
      day: 1,
      kind: 'window-open' as const,
      title: `소식 ${id}`,
      detail: '-',
      attention: true,
    });
    const notified = structuredClone(w);
    notified.settings!.observations.windowOpen = true;
    notified.calendar = { day: 1 };
    notified.inbox = [item('a'), item('b')];
    s.command.mockImplementation(async () => ({
      ok: true,
      requestId: 'test',
      view: { world: notified } as View,
    }));
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState().running).toBe(false);
    const read = (...ids: string[]) => {
      const world = structuredClone(notified);
      world.inbox = world.inbox!.map((one) =>
        ids.includes(one.id) ? { ...one, read: true } : one,
      );
      gameStore.publish({ ...gameStore.getSnapshot(), view: { world } as View });
    };
    // One of two decided: the other still waits, so the clock stays stopped.
    read('a');
    controller.eventDecided();
    expect(controller.store.getState().running).toBe(false);
    read('a', 'b');
    controller.eventDecided();
    expect(controller.store.getState().running).toBe(true);
    // A clock the owner stopped himself never restarts on a decision.
    controller.pause();
    controller.eventDecided();
    expect(controller.store.getState().running).toBe(false);
  });
  it('sends only observation hints while business decisions come from domain queries', async () => {
    const current = structuredClone(w);
    current.settings!.observations.windowOpen = true;
    const setupState = setup(undefined, current);
    controller = setupState.controller;
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(setupState.command).toHaveBeenCalledWith(
      { type: 'advance-days', days: 1, stop: ['match', 'window-open'] },
      { background: true, automatic: true },
    );
  });
  it('stops on the eve of an own match and plays it through on resume', async () => {
    const eve = structuredClone(w);
    eve.calendar = { day: 6 };
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: eve } as View });
    const s = setup();
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: eve } as View });
    controller = s.controller;
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).not.toHaveBeenCalled();
    expect(controller.store.getState().matchEve).toBeDefined();
    expect(controller.store.getState().running).toBe(false);
    controller.playThrough();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(1);
    expect(controller.store.getState().matchEve).toBeUndefined();
  });
  it("a visible late step carries no owed days and asks the host to stop only for the level's events", async () => {
    const s = setup();
    controller = s.controller;
    // Each step itself takes 0.45 s, so at x10 it is late; the next is still one day (→WEB-18).
    s.command.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () => resolve({ ok: true, requestId: 'slow', view: { world: w } as View }),
            450,
          ),
        ),
    );
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.command).toHaveBeenLastCalledWith(
      { type: 'advance-days', days: 1, stop: ['match'] },
      { background: true, automatic: true },
    );
    // The late day lands at 0.55 s and the next one is due a beat after it shows.
    await vi.advanceTimersByTimeAsync(549);
    expect(s.command).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.command).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    const calls = s.command.mock.calls as unknown as [{ days: number }][];
    expect(calls.map(([cmd]) => cmd.days)).toEqual(Array(calls.length).fill(1));
    // Time spent stopped is not owed: a restart begins with one day again.
    controller.pause();
    await vi.advanceTimersByTimeAsync(2000);
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: w } as View });
    controller.start();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.command).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'advance-days', days: 1 }),
      { background: true, automatic: true },
    );
  });
  it('plays on through the season close, so an unattended clock never ends', async () => {
    const s = setup();
    controller = s.controller;
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    const next = { ...w, year: w.year + 1, revision: w.revision + 1 };
    gameStore.publish({
      ...gameStore.getSnapshot(),
      savedRevision: next.revision,
      view: { world: next } as View,
    });
    expect(controller.store.getState().running).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(2);
  });
});

describe('background play (WEB-64)', () => {
  /** Background pacing is isolated from observation stops. */
  const quiet = structuredClone(w);
  quiet.settings!.observations.matchEve = false;
  quiet.settings!.observations.windowOpen = false;
  /** A host that really advances the calendar by the days asked. */
  function calendarHost(s: ReturnType<typeof setup>) {
    let day = 0;
    s.command.mockImplementation(async (...args: unknown[]) => {
      const cmd = args[0] as { days: number };
      day += cmd.days;
      const next = { ...quiet, calendar: { day } };
      gameStore.publish({ ...gameStore.getSnapshot(), view: { world: next } as View });
      return { ok: true, requestId: 'day', view: { world: next } as View };
    });
    return () => day;
  }
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  };
  it('plays every owed day while hidden even when the browser throttles its timer', async () => {
    vi.stubGlobal('localStorage', memory());
    const s = setup(undefined, quiet);
    controller = s.controller;
    const day = calendarHost(s);
    controller.setHidden(true);
    expect(controller.store.getState().running).toBe(false);
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(day()).toBe(1);
    // A throttled hidden tab wakes 90 s later: 90 days are owed and paid in 30-day steps.
    vi.setSystemTime(Date.now() + 89_000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(day()).toBe(91);
    const calls = s.command.mock.calls as unknown as [{ days: number }][];
    expect(calls.slice(1).map(([cmd]) => cmd.days)).toEqual([30, 30, 30]);
    expect(controller.store.getState().running).toBe(true);
    // Back after more than a minute: the run is summarized from where the owner left it.
    controller.setHidden(false);
    expect(controller.store.getState().away).toMatchObject({ day: 0 });
    controller.clearAway();
    vi.unstubAllGlobals();
  });

  it('plays a slept page only up to the away limit and can pause hidden tabs instead', async () => {
    vi.stubGlobal('localStorage', memory());
    const s = setup(undefined, quiet);
    controller = s.controller;
    controller.setBackground({ away: 'month' });
    const day = calendarHost(s);
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    // The laptop slept for an hour: 3,600 days owed, 30 played, then the clock carries on.
    vi.setSystemTime(Date.now() + 3_600_000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(day()).toBe(31);
    expect(controller.store.getState().running).toBe(true);
    expect(controller.store.getState().away).toBeDefined();
    // The owner may keep the old behaviour: a hidden tab pauses.
    controller.clearAway();
    controller.setBackground({ hidden: false });
    controller.setHidden(true);
    const before = s.command.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(s.command.mock.calls.length).toBe(before);
    vi.unstubAllGlobals();
  });

  it.each([{ busy: true }, { processing: true }, { pendingActions: 1 }])(
    'retains the return clock until client work settles: %j',
    async (pending) => {
      const storage = memory();
      vi.stubGlobal('localStorage', storage);
      try {
        storage.setItem(
          'haeram-soccor:clock',
          JSON.stringify({ [w.id]: { running: true, pace: 'x2', at: Date.now() - 10_000 } }),
        );
        const s = setup(undefined, quiet);
        controller = s.controller;
        const day = calendarHost(s);
        gameStore.setState(pending);
        controller.resumeAway();
        expect(controller.store.getState().running).toBe(false);
        expect(s.command).not.toHaveBeenCalled();
        gameStore.setState({ busy: false, processing: false, pendingActions: 0 });
        controller.resumeAway();
        await vi.advanceTimersByTimeAsync(0);
        expect(controller.store.getState()).toMatchObject({ running: true, pace: 'x2' });
        expect(day()).toBe(20);
        controller.resumeAway();
        await vi.advanceTimersByTimeAsync(0);
        expect(s.command).toHaveBeenCalledTimes(1);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('resumes a clock left running when the page closed, once the game is shown', async () => {
    const storage = memory();
    vi.stubGlobal('localStorage', storage);
    storage.setItem(
      'haeram-soccor:clock',
      JSON.stringify({ [w.id]: { running: true, pace: 'x2', at: Date.now() - 10_000 } }),
    );
    const s = setup(undefined, quiet);
    controller = s.controller;
    const day = calendarHost(s);
    controller.resumeAway();
    await vi.advanceTimersByTimeAsync(0);
    // Ten seconds at x2 owe twenty days: the time away is played on return (→WEB-64).
    expect(controller.store.getState()).toMatchObject({ running: true, pace: 'x2' });
    expect(day()).toBe(20);
    // A stopped clock is stored as stopped, so the next visit does not resume it.
    controller.pause();
    const stored = JSON.parse(storage.getItem('haeram-soccor:clock')!);
    expect(stored[w.id].running).toBe(false);
    vi.unstubAllGlobals();
  });

  it('restores a clock stored at MAX and owes its away time at 10 ms a day', async () => {
    const storage = memory();
    vi.stubGlobal('localStorage', storage);
    storage.setItem(
      'haeram-soccor:clock',
      JSON.stringify({ [w.id]: { running: true, pace: 'max', at: Date.now() - 1000 } }),
    );
    const s = setup(undefined, quiet);
    controller = s.controller;
    const day = calendarHost(s);
    controller.resumeAway();
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.store.getState()).toMatchObject({ running: true, pace: 'max' });
    expect(day()).toBe(100);
    controller.pause();
    vi.unstubAllGlobals();
  });
});

describe('explicit automatic and manual modes', () => {
  const manual = () => {
    const world = structuredClone(w);
    world.settings!.mode = 'manual';
    return world;
  };
  it('manual-no-resume-after-watch: every resume entry point leaves manual stopped', async () => {
    const world = manual(),
      s = setup(undefined, world);
    controller = s.controller;
    controller.start();
    controller.beginWatch(true);
    controller.endWatch();
    controller.eventDecided();
    controller.resumeAway();
    controller.setHidden(true);
    await vi.advanceTimersByTimeAsync(10000);
    controller.setHidden(false);
    expect(controller.store.getState().running).toBe(false);
    expect(s.command).not.toHaveBeenCalled();
    world.calendar = { day: 6 };
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world } as View });
    s.command.mockResolvedValue({ ok: true, requestId: 'match-result', view: { world } as View });
    await controller.playThrough();
    expect(s.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'advance-days', days: 1 },
      { background: true },
    );
    expect(controller.store.getState().running).toBe(false);
  });
  it('repeated-next-event-single-flight: sends one request and never starts an unattended run', async () => {
    const world = manual(),
      s = setup(undefined, world);
    controller = s.controller;
    let finish!: (value: { ok: boolean; requestId: string; view: View }) => void;
    s.command.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const first = controller.nextEvent(),
      duplicate = controller.nextEvent();
    expect(s.command).toHaveBeenCalledExactlyOnceWith({ type: 'next-event' }, { background: true });
    world.calendar = { day: 6 };
    finish({ ok: true, requestId: 'arrival', view: { world } as View });
    await Promise.all([first, duplicate]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(s.command).toHaveBeenCalledTimes(1);
    expect(controller.store.getState().running).toBe(false);
    expect(controller.store.getState().matchEve).toBeDefined();
  });
  it('reopens unfinished observation repeatedly without advancing the world or replacing playback', async () => {
    const world = manual();
    world.calendar = { day: 7 };
    const current = playback('already-watching');
    const s = setup(current, world);
    controller = s.controller;
    useMatchView.getState().set({ matchId: current.record.id, finished: false });
    const before = JSON.stringify(world);
    await controller.nextEvent();
    await controller.nextEvent();
    expect(s.command).not.toHaveBeenCalled();
    expect(controller.store.getState()).toMatchObject({ eventRequest: 2, running: false });
    expect(gameStore.getState().playback).toBe(current);
    expect(JSON.stringify(world)).toBe(before);
    useMatchView.getState().set({ matchId: current.record.id, finished: true });
    await controller.nextEvent();
    expect(s.command).toHaveBeenCalledExactlyOnceWith({ type: 'next-event' }, { background: true });
  });
  it('keeps unfinished-observation reopening behind processing and recovery protections', async () => {
    const world = manual();
    world.calendar = { day: 7 };
    const current = playback('already-watching');
    const s = setup(current, world);
    controller = s.controller;
    useMatchView.getState().set({ matchId: current.record.id, finished: false });
    for (const blocked of [{ error: 'failed' }, { processing: true }, { pendingActions: 1 }]) {
      gameStore.publish({
        ...gameStore.getSnapshot(),
        error: undefined,
        processing: false,
        pendingActions: 0,
        ...blocked,
      });
      await controller.nextEvent();
    }
    expect(controller.store.getState().eventRequest).toBe(0);
    expect(s.command).not.toHaveBeenCalled();
  });
  it('reopens the same unresolved match report repeatedly without a game command or date change', async () => {
    const world = manual();
    world.calendar = { day: 6 };
    const s = setup(undefined, world);
    controller = s.controller;
    const before = JSON.stringify(world);
    await controller.nextEvent();
    const fixture = controller.store.getState().matchEve;
    expect(fixture).toBeDefined();
    expect(controller.store.getState().eventRequest).toBe(1);
    await controller.nextEvent();
    expect(controller.store.getState()).toMatchObject({
      matchEve: fixture,
      eventRequest: 2,
      running: false,
    });
    expect(s.command).not.toHaveBeenCalled();
    expect(JSON.stringify(world)).toBe(before);
    await controller.playThrough();
    expect(s.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'advance-days', days: 1 },
      { background: true },
    );
    expect(controller.store.getState().running).toBe(false);
  });
  it('opens a same-date match report and plays it through with owner approvals waiting (→WEB-42)', async () => {
    const world = manual();
    world.calendar = { day: 6 };
    world.settings!.responsibilities.manager = 'direct';
    world.manager.interim = true;
    const s = setup(undefined, world);
    controller = s.controller;
    await controller.nextEvent();
    expect(controller.store.getState().eventRequest).toBe(1);
    await controller.playThrough();
    expect(s.command).toHaveBeenCalledWith({ type: 'advance-days', days: 1 }, { background: true });
  });
  it('keeps report reopening behind processing, action and recovery protections', async () => {
    const world = manual();
    world.calendar = { day: 6 };
    const s = setup(undefined, world);
    controller = s.controller;
    for (const blocked of [{ error: 'failed' }, { processing: true }, { pendingActions: 1 }]) {
      gameStore.publish({
        ...gameStore.getSnapshot(),
        error: undefined,
        processing: false,
        pendingActions: 0,
        ...blocked,
      });
      await controller.nextEvent();
    }
    expect(controller.store.getState().eventRequest).toBe(0);
    expect(s.command).not.toHaveBeenCalled();
  });
  it("home's line reopens a stopped automatic match eve's report without a game command (→WEB-11)", async () => {
    const eve = structuredClone(w);
    eve.calendar = { day: 6 };
    const s = setup(undefined, eve);
    controller = s.controller;
    const before = JSON.stringify(eve);
    controller.openMatchReport();
    controller.openMatchReport();
    expect(controller.store.getState()).toMatchObject({ eventRequest: 2, running: false });
    // A running clock states no report yet (→WEB-97); manual mode reopens through 다음 이벤트.
    controller.store.setState({ running: true });
    controller.openMatchReport();
    controller.store.setState({ running: false });
    const manual = structuredClone(eve);
    manual.settings!.mode = 'manual';
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: manual } as View });
    controller.openMatchReport();
    // Away from an eve there is no report to open.
    const quiet = structuredClone(w);
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: quiet } as View });
    controller.openMatchReport();
    expect(controller.store.getState().eventRequest).toBe(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).not.toHaveBeenCalled();
    expect(JSON.stringify(eve)).toBe(before);
  });
  it('an arriving sale offer waits in the 결재함 without stopping the running clock (→WEB-42)', async () => {
    const s = setup();
    controller = s.controller;
    const waiting = structuredClone(w);
    waiting.bids = [
      {
        id: 'held-sale',
        direction: 'in',
        playerId: waiting.players[0].id,
        fee: '10',
        year: w.year,
        day: 0,
        due: 10,
        status: 'pending',
      },
    ];
    s.command.mockResolvedValue({
      ok: true,
      requestId: 'arrival',
      view: { world: waiting } as View,
    });
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.store.getState().running).toBe(true);
    expect(waiting.bids[0].status).toBe('pending');
    // A clock stopped with the offer still waiting starts again at once.
    controller.pause();
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: waiting } as View });
    controller.start();
    expect(controller.store.getState().running).toBe(true);
  });
  it('mode-change-during-inflight clears automatic debt and cannot resume from an old reply', async () => {
    const s = setup();
    controller = s.controller;
    let finish!: (value: { ok: boolean; requestId: string; view: View }) => void;
    s.command.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(1);
    const world = manual();
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world } as View });
    expect(controller.store.getState().running).toBe(false);
    expect(s.client.cancel).toHaveBeenCalled();
    finish({ ok: true, requestId: 'old-tick', view: { world: w } as View });
    await vi.advanceTimersByTimeAsync(10000);
    controller.eventDecided();
    controller.endWatch();
    expect(s.command).toHaveBeenCalledTimes(1);
    const automatic = structuredClone(world);
    automatic.settings!.mode = 'automatic';
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: automatic } as View });
    await vi.advanceTimersByTimeAsync(10000);
    expect(s.command).toHaveBeenCalledTimes(1);
    s.command.mockResolvedValue({
      ok: true,
      requestId: 'restart',
      view: { world: automatic } as View,
    });
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledTimes(2);
    expect(s.command).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'advance-days', days: 1 }),
      { background: true, automatic: true },
    );
  });
  it('manual-no-away-debt ignores a previously running browser clock record', async () => {
    const world = manual();
    const data = new Map([
      [
        'haeram-soccor:clock',
        JSON.stringify({ [world.id]: { running: true, pace: 'x10', at: Date.now() - 3600000 } }),
      ],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    try {
      const s = setup(undefined, world);
      controller = s.controller;
      controller.resumeAway();
      await vi.advanceTimersByTimeAsync(10000);
      expect(s.command).not.toHaveBeenCalled();
      expect(controller.store.getState().running).toBe(false);
      const automatic = structuredClone(world);
      automatic.settings!.mode = 'automatic';
      gameStore.publish({ ...gameStore.getSnapshot(), view: { world: automatic } as View });
      expect(JSON.parse(data.get('haeram-soccor:clock')!)[world.id].running).toBe(false);
      controller.resumeAway();
      await vi.advanceTimersByTimeAsync(10000);
      expect(s.command).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('does not publish an old manual arrival after the active world is replaced', async () => {
    const world = manual(),
      s = setup(undefined, world);
    controller = s.controller;
    let finish!: (value: { ok: boolean; requestId: string; view: View }) => void;
    s.command.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const task = controller.nextEvent();
    const replacement = manual();
    replacement.id += ':replacement';
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: replacement } as View });
    world.calendar = { day: 6 };
    finish({ ok: true, requestId: 'old-world', view: { world } as View });
    await task;
    expect(controller.store.getState().matchEve).toBeUndefined();
    expect(controller.store.getState().running).toBe(false);
  });
  it('keeps manual requests blocked by worker/save errors, never by owner approvals', async () => {
    const world = manual(),
      s = setup(undefined, world);
    controller = s.controller;
    for (const blocked of [{ error: 'save failed' }, { error: 'worker failed' }]) {
      gameStore.publish({ ...gameStore.getSnapshot(), ...blocked });
      await controller.nextEvent();
    }
    gameStore.publish({ ...gameStore.getSnapshot(), error: undefined });
    expect(s.command).not.toHaveBeenCalled();
    world.settings!.responsibilities.manager = 'direct';
    world.manager.interim = true;
    await controller.nextEvent();
    expect(s.command).toHaveBeenCalledWith({ type: 'next-event' }, { background: true });
  });
});

describe('own fixture days at the pace (WEB-18)', () => {
  /** Match-eve stops are off so a step from the eve settles the match day itself. */
  const at = (day: number) => {
    const world = structuredClone(w);
    world.settings!.observations.matchEve = false;
    world.calendar = { day };
    return world;
  };
  /** Day 7 settled: the own fixture has its score. */
  const after = () => {
    const world = at(7),
      fixture = nextOwnFixture(world)!;
    fixture.score = { home: 2, away: 1 } as typeof fixture.score;
    return world;
  };
  /** The own fixture day 7 played: the world after it carries its record. */
  const played = () => {
    const world = after();
    world.ownMatches = [
      ...world.ownMatches,
      { id: 'own-day-7', home: w.playerClub, away: 'rival', score: { home: 2, away: 1 } },
    ] as typeof world.ownMatches;
    return world;
  };
  /** A host whose step takes `ms` and then shows the world it reached. */
  function host(s: ReturnType<typeof setup>, world: typeof w, ms: number) {
    s.command.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            gameStore.publish({ ...gameStore.getSnapshot(), view: { world } as View });
            resolve({ ok: true, requestId: 'day', view: { world } as View });
          }, ms),
        ),
    );
  }
  const notice = () => controller!.store.getState().resultNotice;

  it('a visible late step carries no owed days', async () => {
    const s = setup(undefined, at(0));
    controller = s.controller;
    host(s, at(0), 450);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(3000);
    const calls = s.command.mock.calls as unknown as [{ days: number }][];
    expect(calls.length).toBeGreaterThan(3);
    expect(calls.map(([cmd]) => cmd.days)).toEqual(Array(calls.length).fill(1));
  });
  it('own fixture day at x10 is followed by the next day one pace interval after its step lands', async () => {
    // Early (within the interval), late (a slow match day): either way only the step is waited for.
    for (const ms of [50, 2500]) {
      const s = setup(undefined, at(6));
      controller = s.controller;
      host(s, after(), ms);
      controller.setPace('x10');
      controller.start();
      await vi.advanceTimersByTimeAsync(PACE_MS.x10);
      expect(s.command).toHaveBeenCalledTimes(1);
      expect(s.command).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ type: 'advance-days', days: 1 }),
        { background: true, automatic: true },
      );
      await vi.advanceTimersByTimeAsync(ms - 1);
      expect(s.command).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1 + PACE_MS.x10);
      expect(s.command).toHaveBeenCalledTimes(2);
      const state = controller.store.getState();
      expect(state.running).toBe(true);
      expect('matchMoment' in state).toBe(false);
      controller.dispose();
      await vi.advanceTimersByTimeAsync(ms);
    }
  });
  it('a stopped clock or a hidden tab announces no result', async () => {
    const s = setup(undefined, at(6));
    controller = s.controller;
    controller.setBackground({ resultNotice: true });
    host(s, played(), 300);
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    controller.pause();
    expect(s.client.cancel).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(notice()).toBeUndefined();

    gameStore.publish({ ...gameStore.getSnapshot(), view: { world: at(6) } as View });
    controller.start();
    await vi.advanceTimersByTimeAsync(800);
    expect(s.command).toHaveBeenCalledTimes(2);
    // The step is in flight when the tab hides: it lands and stays settled, unannounced.
    controller.setHidden(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(notice()).toBeUndefined();
    expect(gameStore.getSnapshot().view?.world.calendar?.day).toBe(7);
  });
  it('a hidden tab still catches up owed days', async () => {
    const s = setup(undefined, at(6));
    controller = s.controller;
    host(s, after(), 0);
    controller.setHidden(true);
    controller.start();
    await vi.advanceTimersByTimeAsync(1000);
    // A throttled hidden tab wakes 5 s later: five days owed, in one step.
    vi.setSystemTime(Date.now() + 4000);
    await vi.advanceTimersByTimeAsync(1000);
    const calls = s.command.mock.calls as unknown as [{ days: number }][];
    expect(calls.map(([cmd]) => cmd.days)).toEqual([1, 5]);
  });
  it('result notice shows after the own fixture day when the preference is on, never when off', async () => {
    for (const on of [false, true]) {
      const s = setup(undefined, at(6));
      controller = s.controller;
      controller.setBackground({ resultNotice: on });
      host(s, played(), 300);
      controller.start();
      // The step leaves at 1 s and lands 0.3 s later: nothing shows before its day does.
      await vi.advanceTimersByTimeAsync(1299);
      expect(notice()).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(notice()).toEqual(on ? { matchId: 'own-day-7' } : undefined);
      await vi.advanceTimersByTimeAsync(RESULT_NOTICE_MS - 1);
      expect(notice()).toEqual(on ? { matchId: 'own-day-7' } : undefined);
      await vi.advanceTimersByTimeAsync(1);
      expect(notice()).toBeUndefined();
      // A step still in flight lands before the next setup.
      controller.dispose();
      await vi.advanceTimersByTimeAsync(1000);
    }
  });
  it('never shows for the manual next-event request', async () => {
    const world = at(6);
    world.settings!.mode = 'manual';
    const s = setup(undefined, world);
    controller = s.controller;
    controller.setBackground({ resultNotice: true });
    const reached = played();
    reached.settings!.mode = 'manual';
    host(s, reached, 300);
    void controller.nextEvent();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.command).toHaveBeenCalledWith({ type: 'next-event' }, { background: true });
    expect(notice()).toBeUndefined();
  });
});

it('plays through a restored match eve without needing a remembered controller stop', async () => {
  const restored = structuredClone(w);
  restored.calendar = { day: 6 };
  restored.settings!.responsibilities.sales = 'delegated';
  const s = setup(undefined, restored);
  controller = s.controller;
  expect(controller.store.getState().matchEve).toBeUndefined();
  await controller.playThrough();
  await vi.advanceTimersByTimeAsync(1000);
  expect(s.command).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'advance-days', days: 1 }),
    expect.anything(),
  );
});
