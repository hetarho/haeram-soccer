import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { careerWorld } from '../../../../packages/engine/src/career.testkit';
import { currentDay } from '../../../../packages/engine/src/calendar';
import type { Command, World } from '../../../../packages/contracts/src/types';
import { GameClient, type ClientState } from './client';
import type { Body, Reply, Request, View } from './protocol';
import { gameStore, initialClientState } from './store';
import {
  CATCH_UP_STEP_DAYS,
  PACE_MS,
  ProgressionController,
  RUN_AHEAD_DAYS,
  type Pace,
} from './progression';

const base = careerWorld({ country: 'ENG', seed: 'run-ahead' });
/** No observation stops, so only the pace and the step times shape the run. */
function quiet() {
  const world = structuredClone(base);
  world.settings!.observations.matchEve = false;
  world.settings!.observations.windowOpen = false;
  return world;
}
const ONE_DAY_AT_A_TIME: Record<Pace, number> = { x1: 0, x2: 0, x5: 0, x10: 0, max: 0 };
/**
 * Step times modelled on the 261027 measurement with the result-identical speed-ups (its trace
 * stays on perf/integrated): an ordinary day well inside x10's 0.1 s, a midweek tie day just over
 * it and a league round day, our grid match among its fixtures, four beats long; on average the
 * engine just keeps up with x10.
 */
const measured = (day: number) => (day % 7 === 0 ? 400 : day % 7 === 4 ? 120 : 25);

/** A read the fake worker was sent, with where the worker and the screen stood when it went. */
interface Posted {
  body: Body;
  head: number;
  showing: number;
  held: number;
  answer(reply: Reply): void;
  fail(error: Error): void;
}
/**
 * A fake engine worker behind the client's hold-and-reveal: one step at a time, each taking the
 * time `stepMs` gives its days; automatic days are held until revealed, and every day shown is
 * recorded with when it was shown. The client's reads go through its own gate and are recorded
 * as they are posted, waiting for the test's answer.
 */
function worker(
  template: World,
  stepMs: (day: number) => number = () => 20,
  at = (day: number) =>
    ({ ...template, calendar: { day }, revision: template.revision + day }) as World,
) {
  let day = currentDay(template);
  const held: View[] = [];
  const shown: { day: number; at: number }[] = [];
  const reads: Posted[] = [];
  const showing = () => currentDay(gameStore.getSnapshot().view!.world as World);
  const command = vi.fn(async (cmd: Command, options: { automatic?: boolean } = {}) => {
    const days = cmd.type === 'advance-days' ? cmd.days : 0;
    let ms = 0;
    for (let i = 1; i <= days; i++) ms += stepMs(day + i);
    await new Promise((resolve) => setTimeout(resolve, ms));
    day += days;
    const view = { world: at(day) } as View;
    if (options.automatic) held.push(view);
    else gameStore.publish({ ...gameStore.getSnapshot(), view });
    return { ok: true, requestId: `day-${day}`, view };
  });
  const saveSoon = vi.fn();
  const client = Object.assign(Object.create(GameClient.prototype), {
    command,
    reveal(all = false) {
      const out = held.splice(0, all ? held.length : 1);
      if (!out.length) return 0;
      gameStore.publish({ ...gameStore.getSnapshot(), view: out.at(-1) });
      for (const view of out) shown.push({ day: currentDay(view.world as World), at: Date.now() });
      return out.length;
    },
    cancel: vi.fn(),
    saveSoon,
    refreshStoppedReads: vi.fn(async () => {}),
    setClockRunning: (clockRunning: boolean) => gameStore.setState({ clockRunning }),
    rpc: (body: Body) =>
      new Promise<Reply>((answer, fail) =>
        reads.push({ body, head: day, showing: showing(), held: held.length, answer, fail }),
      ),
  }) as GameClient;
  Object.defineProperty(client, 'state', { get: () => gameStore.getSnapshot() });
  gameStore.publish({
    ...initialClientState,
    busy: false,
    processing: false,
    activity: 'idle',
    savedRevision: template.revision,
    view: { world: at(day) } as View,
  });
  return {
    client,
    command,
    saveSoon,
    held,
    shown,
    reads,
    /** The day the worker stands on. */
    head: () => day,
    /** The day on screen. */
    showing,
    days: () => (command.mock.calls as unknown as [{ days: number }][]).map(([c]) => c.days),
  };
}
type Fake = ReturnType<typeof worker>;
const controllers: ProgressionController[] = [];
const renderSubscriptions = new Set<() => void>();
function clock(fake: Fake, depth?: Record<Pace, number>) {
  const controller = new ProgressionController(fake.client, depth);
  controllers.push(controller);
  return controller;
}
/** Days shown at least one and a half beats after the one before: a visible stall (as T522 reads). */
function stalls(fake: Fake, pace: Pace) {
  let count = 0;
  for (let i = 1; i < fake.shown.length; i++)
    if (fake.shown[i].at - fake.shown[i - 1].at >= PACE_MS[pace] * 1.5) count++;
  return count;
}
/** Every day shown is the day after the one before it. */
function consecutive(fake: Fake, from: number) {
  return fake.shown.map((s) => s.day).every((day, i) => day === from + 1 + i);
}
const running = (controller: ProgressionController) => controller.store.getState().running;
const locked = () => !!gameStore.getState().clockRunning;

function resetRuns() {
  // An interrupted run can miss close(). Detach its renderer before clearing the view.
  for (const unsubscribe of renderSubscriptions) unsubscribe();
  renderSubscriptions.clear();
  for (const controller of controllers.splice(0)) controller.dispose();
  gameStore.publish({ ...initialClientState });
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  resetRuns();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('computing ahead of the shown date (WEB-18)', () => {
  it('refreshes stopped reads once after all admitted days are shown', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    controller.pause();
    expect(fake.client.refreshStoppedReads).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(fake.showing()).toBe(fake.head());
    expect(locked()).toBe(false);
    expect(fake.client.refreshStoppedReads).toHaveBeenCalledOnce();
  });
  it('refreshes after an immediate stop flushes the held days', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    controller.stop();
    expect(fake.showing()).toBe(fake.head());
    expect(fake.client.refreshStoppedReads).toHaveBeenCalledOnce();
  });
  it('x10 for 30 s shows no skipped day and fewer stalls than computing a day at a time', async () => {
    const play = async (depth?: Record<Pace, number>) => {
      const fake = worker(quiet(), measured);
      const controller = clock(fake, depth);
      controller.setPace('x10');
      controller.start();
      await vi.advanceTimersByTimeAsync(30_000);
      controller.dispose();
      return fake;
    };
    const ahead = await play(),
      alone = await play(ONE_DAY_AT_A_TIME);
    expect(consecutive(ahead, 0)).toBe(true);
    expect(consecutive(alone, 0)).toBe(true);
    // The engine never stood more than the pace's run-ahead days past the shown date.
    expect(ahead.head() - ahead.shown.at(-1)!.day).toBeLessThanOrEqual(RUN_AHEAD_DAYS.x10);
    // Computing ahead absorbs the round days: no stall and 300 days shown, against 44 stalls and
    // 157 days a day at a time.
    expect(stalls(alone, 'x10')).toBeGreaterThan(0);
    expect(stalls(ahead, 'x10')).toBeLessThan(stalls(alone, 'x10'));
    expect(stalls(ahead, 'x10')).toBeLessThanOrEqual(stalls(alone, 'x10') / 4);
    expect(ahead.shown.length).toBeGreaterThan(alone.shown.length * 1.5);
  }, 120_000);

  it('keeps computing back to back while fewer than the pace’s days are held', async () => {
    const fake = worker(quiet(), () => 10);
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // 10 ms steps: seven days are computed before the first is due at 0.1 s, and no more.
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 - 1);
    expect(fake.head()).toBe(RUN_AHEAD_DAYS.x10);
    expect(fake.shown).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.shown.map((s) => s.day)).toEqual([1]);
    // Showing one frees a place: the next is computed at once.
    await vi.advanceTimersByTimeAsync(10);
    expect(fake.head()).toBe(RUN_AHEAD_DAYS.x10 + 1);
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 3);
    expect(fake.shown.map((s) => s.at - fake.shown[0].at)).toEqual([0, 100, 200, 300]);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
  });

  it("the owner's stop shows the held days at the pace, then unlocks and saves once", async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    const sent = fake.command.mock.calls.length,
      shownBefore = fake.shown.length;
    controller.pause();
    expect(running(controller)).toBe(false);
    // Management stays locked and nothing is saved until the computed days are shown (→WEB-97).
    expect(locked()).toBe(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(fake.shown).toHaveLength(shownBefore + 3);
    expect(locked()).toBe(true);
    expect(fake.saveSoon).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * RUN_AHEAD_DAYS.x10);
    expect(fake.held).toHaveLength(0);
    expect(locked()).toBe(false);
    // The stop's save follows the last day shown, so it holds the date the clock stopped on.
    expect(fake.saveSoon).toHaveBeenCalledOnce();
    expect(fake.showing()).toBe(fake.head());
    expect(consecutive(fake, 0)).toBe(true);
    expect(stalls(fake, 'x10')).toBe(0);
    expect(fake.command.mock.calls.length).toBe(sent);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.command.mock.calls.length).toBe(sent);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
  });

  it('a step still in flight at the stop is shown at the pace before the lock lifts', async () => {
    const fake = worker(quiet(), () => 250);
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // Slow days keep the buffer empty: one in flight, none held.
    await vi.advanceTimersByTimeAsync(600);
    expect(fake.held).toHaveLength(0);
    controller.pause();
    expect(fake.client.cancel).toHaveBeenCalled();
    expect(locked()).toBe(true);
    await vi.advanceTimersByTimeAsync(250);
    expect(locked()).toBe(false);
    expect(fake.showing()).toBe(fake.head());
    expect(fake.saveSoon).toHaveBeenCalledOnce();
  });

  it('a stopping event lands on its day with nothing computed past it', async () => {
    const template = quiet();
    template.settings!.observations.windowOpen = true;
    const window = {
      id: 'window',
      year: template.year,
      day: 3,
      kind: 'window-open' as const,
      title: '여름 이적시장이 열렸어요',
      detail: '9월 1일 마감',
      attention: true,
    };
    const fake = worker(
      template,
      () => 20,
      (day) =>
        ({
          ...template,
          calendar: { day },
          revision: template.revision + day,
          inbox: day >= 3 ? [window] : [],
        }) as World,
    );
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(250);
    expect(fake.head()).toBe(3);
    expect(running(controller)).toBe(true);
    await vi.advanceTimersByTimeAsync(50);
    expect(running(controller)).toBe(false);
    expect(controller.store.getState().reason).toBe(window.title);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.head()).toBe(3);
    expect(fake.showing()).toBe(3);
    expect(fake.shown.map((s) => s.day)).toEqual([1, 2, 3]);
    expect(fake.saveSoon).toHaveBeenCalled();
  });

  it('an own match eve that stops for observation lands on its day with nothing computed past it', async () => {
    const template = structuredClone(base);
    template.settings!.observations.windowOpen = false;
    const fake = worker(template);
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(2000);
    // Our first fixture is on day 7: the clock stops on its eve, shown, with the world there.
    expect(fake.head()).toBe(6);
    expect(fake.showing()).toBe(6);
    expect(consecutive(fake, 0)).toBe(true);
    expect(running(controller)).toBe(false);
    expect(controller.store.getState().matchEve).toBeDefined();
    expect(locked()).toBe(false);
  });

  it('entering the owner office shows the held days at once, and a step in flight as it lands', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // At 0.31 s three days are shown, six held and the tenth is being computed.
    await vi.advanceTimersByTimeAsync(310);
    expect(fake.held).toHaveLength(6);
    controller.enterOffice();
    expect(running(controller)).toBe(false);
    expect(fake.held).toHaveLength(0);
    expect(fake.showing()).toBe(9);
    expect(new Set(fake.shown.slice(3).map((s) => s.at)).size).toBe(1);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(10);
    expect(fake.showing()).toBe(10);
    expect(fake.showing()).toBe(fake.head());
    expect(locked()).toBe(false);
    // What it played is saved too, and nothing more is computed in the office.
    expect(fake.saveSoon).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.head()).toBe(10);
    expect(consecutive(fake, 0)).toBe(true);
    controller.leaveOffice();
    expect(running(controller)).toBe(true);
  });

  it('the office shows at once what the owner’s stop was still showing', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    controller.pause();
    expect(locked()).toBe(true);
    controller.enterOffice();
    expect(fake.held).toHaveLength(0);
    expect(fake.showing()).toBe(fake.head());
    expect(locked()).toBe(false);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
    // Entering did not stop the clock, so leaving does not start it.
    controller.leaveOffice();
    expect(running(controller)).toBe(false);
  });

  it('leaving play for the slot screen shows the held days at once and saves once', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    controller.pause(true);
    expect(running(controller)).toBe(false);
    expect(fake.held).toHaveLength(0);
    expect(fake.showing()).toBe(fake.head());
    expect(locked()).toBe(false);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.showing()).toBe(fake.head());
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('a late day shows as it lands and the next one a full interval after it', async () => {
    // At x1 day 4 is asked for once day 1 shows at 1 s; it takes 3.53 s, landing 0.53 s after its
    // turn at 4 s. The days after it are quick.
    const fake = worker(quiet(), (day) => (day === 4 ? 3530 : 10));
    const controller = clock(fake);
    const startedAt = Date.now();
    controller.start();
    await vi.advanceTimersByTimeAsync(8000);
    expect(fake.shown.slice(0, 7).map((s) => s.at - startedAt)).toEqual([
      1000, 2000, 3000, 4530, 5530, 6530, 7530,
    ]);
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('hiding the tab shows the held days at once and computes nothing ahead while hidden', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    controller.setHidden(true);
    expect(fake.held).toHaveLength(0);
    expect(fake.showing()).toBe(fake.head());
    expect(running(controller)).toBe(true);
    for (let i = 0; i < 20; i++) {
      await vi.advanceTimersByTimeAsync(50);
      // Each hidden step is shown as it lands: the shown date is where the worker stands.
      expect(fake.held).toHaveLength(0);
      if (!fake.command.mock.results.some((r) => r.type === 'incomplete'))
        expect(fake.showing()).toBe(fake.head());
    }
    expect(fake.head()).toBeGreaterThan(10);
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('a return plays the time away as it lands before computing ahead again (→WEB-64)', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    const template = quiet();
    data.set(
      'haeram-soccor:clock',
      JSON.stringify({ [template.id]: { running: true, pace: 'x10', at: Date.now() - 5000 } }),
    );
    const fake = worker(template, () => 2);
    const controller = clock(fake);
    controller.resumeAway();
    // Five seconds at x10 owe fifty days, played in catch-up steps and shown as each lands.
    await vi.advanceTimersByTimeAsync(2 * CATCH_UP_STEP_DAYS);
    expect(fake.days()).toEqual([CATCH_UP_STEP_DAYS, 50 - CATCH_UP_STEP_DAYS]);
    expect(fake.held).toHaveLength(0);
    expect(fake.showing()).toBe(CATCH_UP_STEP_DAYS);
    await vi.advanceTimersByTimeAsync(2 * (50 - CATCH_UP_STEP_DAYS));
    expect(fake.days().slice(0, 2)).toEqual([CATCH_UP_STEP_DAYS, 50 - CATCH_UP_STEP_DAYS]);
    expect(fake.showing()).toBe(50);
    expect(fake.held).toHaveLength(0);
    // Then the shown clock computes ahead again, a day at a time.
    await vi.advanceTimersByTimeAsync(1000);
    expect(
      fake
        .days()
        .slice(2)
        .every((days) => days === 1),
    ).toBe(true);
    expect(fake.held.length).toBeGreaterThan(0);
    expect(consecutive(fake, 0)).toBe(false);
    expect(fake.shown.slice(2).every((s, i) => s.day === 51 + i)).toBe(true);
  });
});

describe('pace changes while days are held (WEB-18)', () => {
  it('x10 → x1 with a full buffer shows the held days at x10, then new days at x1', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    const shownBefore = fake.shown.length,
      lastBefore = fake.shown.at(-1)!;
    controller.setPace('x1');
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * RUN_AHEAD_DAYS.x10);
    const held = fake.shown.slice(shownBefore, shownBefore + RUN_AHEAD_DAYS.x10);
    expect(held.map((s) => s.at - lastBefore.at)).toEqual(
      Array.from({ length: RUN_AHEAD_DAYS.x10 }, (_, i) => (i + 1) * PACE_MS.x10),
    );
    // The new pace computes only its own run-ahead days.
    expect(fake.held.length).toBeLessThanOrEqual(RUN_AHEAD_DAYS.x1);
    await vi.advanceTimersByTimeAsync(PACE_MS.x1 * 3);
    const after = fake.shown.slice(shownBefore + RUN_AHEAD_DAYS.x10 - 1);
    expect(after.slice(1).map((s, i) => s.at - after[i].at)).toEqual(Array(3).fill(PACE_MS.x1));
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('x1 → x10 shows the held days at x10', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.start();
    await vi.advanceTimersByTimeAsync(1500);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x1);
    const shownBefore = fake.shown.length,
      changedAt = Date.now();
    controller.setPace('x10');
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * RUN_AHEAD_DAYS.x1);
    // Half a second after the last day at x1 the next was due at x10: it shows at once, the rest
    // one x10 beat apart.
    const held = fake.shown.slice(shownBefore, shownBefore + RUN_AHEAD_DAYS.x1);
    expect(held.map((s) => s.at - changedAt)).toEqual([0, 100, 200]);
    expect(consecutive(fake, 0)).toBe(true);
  });
});

describe('the MAX pace (WEB-18)', () => {
  it('shows every day in order, one per 10 ms, with at most seven days computed ahead', async () => {
    const fake = worker(quiet(), () => 1);
    const controller = clock(fake);
    controller.setPace('max');
    controller.start();
    expect(RUN_AHEAD_DAYS.max).toBe(7);
    expect(PACE_MS.max).toBe(10);
    await vi.advanceTimersByTimeAsync(PACE_MS.max - 1);
    expect(fake.head()).toBe(RUN_AHEAD_DAYS.max);
    expect(fake.shown).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(consecutive(fake, 0)).toBe(true);
    expect(fake.shown.length).toBeGreaterThan(90);
    expect(fake.head() - fake.shown.at(-1)!.day).toBeLessThanOrEqual(RUN_AHEAD_DAYS.max);
    expect(fake.shown.slice(1).every((s, i) => s.at - fake.shown[i].at === PACE_MS.max)).toBe(true);
  });

  it('waits for a late step and never skips a shown day', async () => {
    const fake = worker(quiet(), (day) => (day % 7 === 0 ? 80 : 2));
    const controller = clock(fake);
    controller.setPace('max');
    controller.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(fake.shown.length).toBeGreaterThan(50);
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('MAX → x10 shows the held days at MAX, then new days at x10', async () => {
    const fake = worker(quiet(), () => 1);
    const controller = clock(fake);
    controller.setPace('max');
    controller.start();
    await vi.advanceTimersByTimeAsync(PACE_MS.max * 3 + 5);
    const heldDays = fake.held.length;
    expect(heldDays).toBeGreaterThan(0);
    expect(heldDays).toBeLessThanOrEqual(RUN_AHEAD_DAYS.max);
    const shownBefore = fake.shown.length,
      lastBefore = fake.shown.at(-1)!,
      lastAt = lastBefore.at;
    controller.setPace('x10');
    await vi.advanceTimersByTimeAsync(PACE_MS.max * heldDays);
    const held = fake.shown.slice(shownBefore, shownBefore + heldDays);
    expect(held).toHaveLength(heldDays);
    expect(held.map((s) => s.at - lastAt)).toEqual(
      Array.from({ length: heldDays }, (_, i) => (i + 1) * PACE_MS.max),
    );
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('x10 → MAX shows the held days at MAX', async () => {
    const fake = worker(quiet(), () => 1);
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    const shownBefore = fake.shown.length,
      changedAt = Date.now();
    controller.setPace('max');
    await vi.advanceTimersByTimeAsync(PACE_MS.max * RUN_AHEAD_DAYS.x10);
    const held = fake.shown.slice(shownBefore, shownBefore + RUN_AHEAD_DAYS.x10);
    expect(held.map((s) => s.at - changedAt)).toEqual(
      Array.from({ length: RUN_AHEAD_DAYS.x10 }, (_, i) => i * PACE_MS.max),
    );
    expect(consecutive(fake, 0)).toBe(true);
  });
});

describe('the next day is requested before the shown day renders (T1120, WEB-18)', () => {
  /**
   * A real client, its command queue included, over a fake engine worker: each posted day is
   * logged and answered `stepMs` later, and each day the store publishes is logged. A store
   * listener stands in for rendering and blocks the main thread `blockMs` a publish until the
   * current task ends, so a request posted after it in the same task reaches the worker that much
   * later.
   */
  function rendered(stepMs: number, blockMs = 0, requestFirst = true) {
    vi.stubGlobal('window', globalThis);
    const template = quiet();
    const at = (day: number) =>
      ({ world: { ...template, calendar: { day }, revision: template.revision + day } }) as View;
    const log: string[] = [];
    const shown: { day: number; at: number }[] = [];
    let head = currentDay(template),
      blocked = 0,
      seq = 1;
    const first = at(head);
    // Like App, publish the view that this GameClient has already shared.
    const publish = (state: ClientState) => gameStore.publish(state, { viewShared: true });
    const client = Object.assign(Object.create(GameClient.prototype), {
      state: {
        ...initialClientState,
        busy: false,
        processing: false,
        activity: 'idle',
        savedRevision: template.revision,
        view: first,
      },
      queue: Promise.resolve(),
      automaticPending: 0,
      cancelled: false,
      held: [],
      views: new Map([[1, first]]),
      viewSeq: 1,
      waiters: new Map(),
      session: 'session-request-first',
      serial: 0,
      failed: false,
      staging: { replace() {} },
      notify: publish,
      autosave() {},
      saveSoon: vi.fn(),
      refreshStoppedReads: vi.fn(async () => {}),
    }) as GameClient;
    const internals = client as unknown as { received(reply: Reply): void };
    Object.assign(client, {
      worker: {
        postMessage(message: Request) {
          const body = message.body;
          if (body?.type !== 'command' || body.command.type !== 'advance-days') return;
          const days = body.command.days;
          log.push(`post ${head + days}`);
          const lag = blocked;
          setTimeout(
            () => {
              head += days;
              internals.received({
                requestId: message.requestId,
                ok: true,
                view: at(head),
                viewSeq: ++seq,
              });
            },
            lag + stepMs * days,
          );
        },
      },
    });
    publish({ ...client.state });
    let last = head;
    const unsubscribe = gameStore.subscribe((state) => {
      const day = currentDay(state.view!.world as World);
      if (day === last) return;
      last = day;
      log.push(`show ${day}`);
      shown.push({ day, at: Date.now() });
      if (!blockMs) return;
      if (!blocked) setTimeout(() => (blocked = 0), 0);
      blocked += blockMs;
    });
    renderSubscriptions.add(unsubscribe);
    const controller = new ProgressionController(client, RUN_AHEAD_DAYS, requestFirst);
    controllers.push(controller);
    /** Stops the clock and lets the step still in flight land before the next run starts. */
    const close = async () => {
      controller.dispose();
      unsubscribe();
      renderSubscriptions.delete(unsubscribe);
      await vi.advanceTimersByTimeAsync(1000);
    };
    return { client, log, shown, controller, close, head: () => head };
  }
  it('keeps each client’s own view across runs with the same world ID', async () => {
    const previous = rendered(30);
    await previous.close();
    const next = rendered(30);
    expect(next.client.state.view!.world.id).toBe(previous.client.state.view!.world.id);
    expect(next.client.state.view === previous.client.state.view).toBe(false);
    expect(gameStore.getSnapshot().view === next.client.state.view).toBe(true);
    next.controller.setPace('max');
    next.controller.start();
    await vi.advanceTimersByTimeAsync(30);
    expect(next.shown).toHaveLength(1);
    expect(gameStore.getSnapshot().view === next.client.state.view).toBe(true);
    await next.close();
  });
  it('detaches the renderer before store reset when a run skips close', async () => {
    const run = rendered(30);
    const first = run.client.state.view;
    run.controller.setPace('max');
    run.controller.start();
    await vi.advanceTimersByTimeAsync(30);
    expect(run.shown).toHaveLength(1);
    resetRuns();
    gameStore.publish({ ...initialClientState, view: first });
    expect(run.shown).toHaveLength(1);
  });
  /** Every shown day whose next day was posted to the worker only after it was published. */
  function postedAfter(log: string[]) {
    const late: number[] = [];
    for (const entry of log) {
      if (!entry.startsWith('show ')) continue;
      const day = Number(entry.slice(5));
      const post = log.indexOf(`post ${day + 1}`);
      if (post >= 0 && post > log.indexOf(entry)) late.push(day);
    }
    return late;
  }
  const consecutiveFrom = (shown: { day: number }[], from: number) =>
    shown.every((s, i) => s.day === from + 1 + i);
  for (const pace of ['x10', 'max'] as const)
    it(`at ${pace} the worker gets day N+1 through the client queue before day N is published`, async () => {
      // An engine slower than the pace holds no day ahead, so the next request is day N+1.
      const run = rendered(PACE_MS[pace] + 50);
      run.controller.setPace(pace);
      run.controller.start();
      await vi.advanceTimersByTimeAsync(3000);
      await run.close();
      expect(run.shown.length).toBeGreaterThan(10);
      expect(consecutiveFrom(run.shown, 0)).toBe(true);
      expect(postedAfter(run.log)).toEqual([]);
      // One day per request, never more than the run-ahead depth past the shown date.
      const posts = run.log.filter((entry) => entry.startsWith('post'));
      expect(posts).toEqual(posts.map((_, i) => `post ${i + 1}`));
      expect(run.head() - run.shown.at(-1)!.day).toBeLessThanOrEqual(RUN_AHEAD_DAYS[pace]);
    });
  it('showing first posts the request after the publish, as before', async () => {
    const run = rendered(PACE_MS.x10 + 50, 0, false);
    run.controller.setPace('x10');
    run.controller.start();
    await vi.advanceTimersByTimeAsync(3000);
    await run.close();
    expect(postedAfter(run.log).length).toBeGreaterThan(10);
  });
  it('a 30 ms engine day and a 10 ms render show more days in a fixed window at MAX', async () => {
    const play = async (requestFirst: boolean) => {
      const run = rendered(30, 10, requestFirst);
      run.controller.setPace('max');
      run.controller.start();
      await vi.advanceTimersByTimeAsync(3000);
      await run.close();
      expect(consecutiveFrom(run.shown, 0)).toBe(true);
      return run.shown.length;
    };
    const first = await play(true),
      before = await play(false);
    // Requesting first overlaps the render with the engine: about 3000 / 30 days against
    // 3000 / 40.
    expect(first).toBeGreaterThan(before);
    expect([first, before]).toEqual([100, 75]);
  });
  it('at x10 an engine faster than the pace shows the same days either way', async () => {
    const play = async (requestFirst: boolean) => {
      const run = rendered(30, 10, requestFirst);
      run.controller.setPace('x10');
      run.controller.start();
      await vi.advanceTimersByTimeAsync(3000);
      await run.close();
      return run.shown.map((s) => s.day);
    };
    expect(await play(true)).toEqual(await play(false));
  });
});

describe('reads outside the command queue wait for the shown date (WEB-18)', () => {
  const record = {} as NonNullable<Reply['headToHead']>;
  const answered = { ok: true, requestId: 'read', headToHead: record } as Reply;
  /** Real milliseconds between each day shown and the one before it. */
  const gaps = (fake: Fake) => fake.shown.slice(1).map((s, i) => s.at - fake.shown[i].at);

  it('with days held a head-to-head read goes once they are shown at the pace', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // Days 1–3 are shown, days 4–10 held.
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    const sent = fake.command.mock.calls.length;
    const read = fake.client.headToHead('rival');
    expect(fake.reads).toHaveLength(0);
    // The held days are shown one beat apart, never early for it, and nothing is computed ahead.
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 6 + 49);
    expect(fake.showing()).toBe(9);
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.reads).toMatchObject([
      { body: { type: 'head-to-head', club: 'rival' }, head: 10, showing: 10, held: 0 },
    ]);
    expect(gaps(fake)).toEqual(Array(9).fill(PACE_MS.x10));
    // The clock keeps running and management stays locked, but nothing is computed until it is
    // answered.
    await vi.advanceTimersByTimeAsync(2000);
    expect(running(controller)).toBe(true);
    expect(locked()).toBe(true);
    expect(fake.command.mock.calls.length).toBe(sent);
    expect(fake.showing()).toBe(10);
    fake.reads[0].answer(answered);
    await expect(read).resolves.toBe(record);
    // Then the run carries on from the shown day, computing ahead again.
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 3);
    expect(fake.command.mock.calls.length).toBeGreaterThan(sent);
    expect(fake.held.length).toBeGreaterThan(0);
    expect(fake.shown.length).toBeGreaterThan(10);
    expect(consecutive(fake, 0)).toBe(true);
    expect(gaps(fake).every((gap) => gap >= PACE_MS.x10)).toBe(true);
  });

  it('a read started during a step in flight waits for it and the held days; an error resumes the run', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // At 0.31 s three days are shown, six held and the tenth is being computed.
    await vi.advanceTimersByTimeAsync(310);
    expect(fake.held).toHaveLength(6);
    const sent = fake.command.mock.calls.length;
    const outcome = fake.client.headToHead('rival').catch((error: Error) => error.message);
    // The step lands and is held with the others; the read waits until the last is shown.
    await vi.advanceTimersByTimeAsync(10);
    expect(fake.held).toHaveLength(7);
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 6 + 79);
    expect(fake.showing()).toBe(9);
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.reads).toMatchObject([{ head: 10, showing: 10, held: 0 }]);
    expect(gaps(fake)).toEqual(Array(9).fill(PACE_MS.x10));
    await vi.advanceTimersByTimeAsync(1000);
    expect(fake.command.mock.calls.length).toBe(sent);
    fake.reads[0].fail(new Error('worker'));
    expect(await outcome).toBe('worker');
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 3);
    expect(fake.command.mock.calls.length).toBeGreaterThan(sent);
    expect(running(controller)).toBe(true);
    expect(consecutive(fake, 0)).toBe(true);
  });

  it('a read with only a slow step in flight goes once that day is shown', async () => {
    const fake = worker(quiet(), () => 250);
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // Days 1 and 2 were shown late as they landed; day 3 is in flight until 0.75 s.
    await vi.advanceTimersByTimeAsync(600);
    expect(fake.held).toHaveLength(0);
    const read = fake.client.headToHead('rival');
    await vi.advanceTimersByTimeAsync(149);
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.reads).toMatchObject([{ head: 3, showing: 3, held: 0 }]);
    fake.reads[0].answer(answered);
    await read;
    expect(running(controller)).toBe(true);
  });

  it('a read with nothing held or in flight goes at once and changes nothing', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    // A stopped clock.
    const read = fake.client.headToHead('rival');
    expect(fake.reads).toMatchObject([{ head: 0, showing: 0, held: 0 }]);
    fake.reads[0].answer(answered);
    await read;
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.command).not.toHaveBeenCalled();
    expect(fake.shown).toEqual([]);
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
    // A hidden tab shows each step as it lands.
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    controller.setHidden(true);
    const shown = fake.shown.length;
    const hidden = fake.client.headToHead('rival');
    expect(fake.reads[1]).toMatchObject({ head: fake.head(), showing: fake.head(), held: 0 });
    expect(fake.shown).toHaveLength(shown);
    fake.reads[1].answer(answered);
    await hidden;
    expect(running(controller)).toBe(true);
  });

  it('a running clock with nothing held or in flight posts a read at once', async () => {
    const fake = worker(quiet());
    const controller = clock(fake, ONE_DAY_AT_A_TIME);
    controller.start();
    // Day 1 was computed when due and shown as it landed at 1.02 s.
    await vi.advanceTimersByTimeAsync(1500);
    expect(fake.showing()).toBe(1);
    const read = fake.client.headToHead('rival');
    expect(fake.reads).toMatchObject([{ head: 1, showing: 1, held: 0 }]);
    // Nothing is computed until it is answered, then the run goes on.
    await vi.advanceTimersByTimeAsync(1000);
    expect(fake.head()).toBe(1);
    fake.reads[0].answer(answered);
    await read;
    await vi.advanceTimersByTimeAsync(PACE_MS.x1);
    expect(fake.showing()).toBe(2);
    expect(running(controller)).toBe(true);
  });

  it("a read during the owner's stop leaves its timing unchanged and goes with its last day", async () => {
    const drain = async (read: boolean) => {
      const fake = worker(quiet());
      const controller = clock(fake);
      controller.setPace('x10');
      controller.start();
      await vi.advanceTimersByTimeAsync(350);
      controller.pause();
      const pausedAt = Date.now(),
        shownBefore = fake.shown.length;
      const outcome = read ? fake.client.clubRecords() : undefined;
      let unlocked: number | undefined, posted: number | undefined, saved: number | undefined;
      for (let t = 0; t < 1500; t += 10) {
        await vi.advanceTimersByTimeAsync(10);
        unlocked ??= locked() ? undefined : Date.now() - pausedAt;
        saved ??= fake.saveSoon.mock.calls.length ? Date.now() - pausedAt : undefined;
        posted ??= fake.reads.length ? Date.now() - pausedAt : undefined;
      }
      if (outcome) {
        expect(fake.reads).toMatchObject([{ body: { type: 'club-records' }, head: 10, held: 0 }]);
        expect(fake.reads[0].showing).toBe(10);
        fake.reads[0].answer({ ok: true, requestId: 'read', clubRecords: {} } as Reply);
        await outcome;
      }
      expect(running(controller)).toBe(false);
      expect(fake.saveSoon).toHaveBeenCalledOnce();
      expect(consecutive(fake, 0)).toBe(true);
      const result = {
        shown: fake.shown.slice(shownBefore).map((s) => s.at - pausedAt),
        unlocked,
        saved,
        posted,
        sent: fake.command.mock.calls.length,
      };
      controller.dispose();
      return result;
    };
    const alone = await drain(false),
      withRead = await drain(true);
    // The held days are shown at the pace; the stop unlocks and saves when the last is shown, and
    // the read goes then.
    expect(alone.shown).toEqual([50, 150, 250, 350, 450, 550, 650]);
    expect(alone.unlocked).toBe(650);
    expect(withRead).toEqual({ ...alone, posted: 650 });
  });

  it.each<[string, (controller: ProgressionController) => void]>([
    ['entering the owner office', (c) => c.enterOffice()],
    ['hiding the tab', (c) => c.setHidden(true)],
  ])('%s shows the held days at once, which releases a waiting read', async (_, act) => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    const read = fake.client.headToHead('rival');
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 2);
    expect(fake.showing()).toBe(5);
    expect(fake.reads).toHaveLength(0);
    act(controller);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.reads).toMatchObject([{ head: 10, showing: 10, held: 0 }]);
    fake.reads[0].answer(answered);
    await read;
  });

  it('dispose releases a waiting read', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    const read = fake.client.headToHead('rival');
    expect(fake.reads).toHaveLength(0);
    controller.dispose();
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.reads).toHaveLength(1);
    fake.reads[0].answer(answered);
    await expect(read).resolves.toBe(record);
  });

  it('our result among the held days is announced on its day at the pace, before the read goes', async () => {
    const template = quiet();
    const record = { id: 'match-9' } as World['ownMatches'][number];
    const fake = worker(
      template,
      () => 20,
      (day) =>
        ({
          ...template,
          calendar: { day },
          revision: template.revision + day,
          ownMatches: day >= 9 ? [record] : [],
        }) as World,
    );
    const controller = clock(fake);
    controller.setBackground({ resultNotice: true });
    controller.setPace('x10');
    controller.start();
    // Days 4–10 are held, our fixture's result on day 9.
    await vi.advanceTimersByTimeAsync(350);
    expect(controller.store.getState().resultNotice).toBeUndefined();
    const read = fake.client.headToHead('rival');
    expect(fake.showing()).toBe(3);
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 5 + 49);
    expect(fake.showing()).toBe(8);
    expect(controller.store.getState().resultNotice).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.showing()).toBe(9);
    expect(controller.store.getState().resultNotice).toEqual({ matchId: 'match-9' });
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PACE_MS.x10);
    expect(fake.reads).toMatchObject([{ showing: 10, held: 0 }]);
    fake.reads[0].answer(answered);
    await read;
    expect(running(controller)).toBe(true);
  });

  it('a view that reads again once a round keeps every day one beat after the one before', async () => {
    // Like the league's full statistics (useFullStats), it reads when the shown round moves on, as
    // a React effect does once the shown day is published; the records room reads again on a new
    // managerHistoryKey the same way.
    const template = quiet();
    const fake = worker(
      template,
      () => 20,
      (day) =>
        ({
          ...template,
          calendar: { day },
          round: Math.floor(day / 7),
          revision: template.revision + day,
        }) as World,
    );
    let round = 0;
    const unsubscribe = gameStore.subscribe((state) => {
      const w = state.view?.world as World | undefined;
      if (!w || w.round === round) return;
      round = w.round;
      queueMicrotask(
        () => void fake.client.fullStats({ kind: 'league', groupKey: 'ENG:0:0' }).catch(() => {}),
      );
    });
    try {
      const controller = clock(fake);
      controller.start();
      const posted: { showing: number; held: number }[] = [];
      for (let t = 0; t < 19_500; t += 10) {
        await vi.advanceTimersByTimeAsync(10);
        for (const read of fake.reads.splice(0)) {
          posted.push({ showing: read.showing, held: read.held });
          read.answer({ ok: true, requestId: 'read' } as Reply);
        }
      }
      // Each round's read goes once the days held on its round day are shown, from the shown day.
      expect(posted).toEqual([
        { showing: 7 + RUN_AHEAD_DAYS.x1, held: 0 },
        { showing: 14 + RUN_AHEAD_DAYS.x1, held: 0 },
      ]);
      // No day comes early or stalls: nineteen days, one second apart.
      expect(consecutive(fake, 0)).toBe(true);
      expect(fake.shown).toHaveLength(19);
      expect(gaps(fake)).toEqual(Array(18).fill(PACE_MS.x1));
    } finally {
      unsubscribe();
    }
  });

  it.each<[Body['type'], (client: GameClient) => Promise<unknown>]>([
    ['archive', (c) => c.archive(base.year)],
    ['recruitment-history', (c) => c.recruitmentHistory()],
    ['mediation-preview', (c) => c.mediationPreview('case', 'balanced')],
    ['person-career', (c) => c.personCareer('person')],
    ['head-to-head', (c) => c.headToHead('rival')],
    ['club-records', (c) => c.clubRecords()],
    ['manager-history', (c) => c.managerHistory()],
    ['league-fixtures', (c) => c.leagueFixtures({ code: 'GER', tier: 0, group: 0 })],
    ['full-stats', (c) => c.fullStats({ kind: 'league', groupKey: 'ENG:0:0' })],
    ['stopped-reads', (c) => c.stoppedReads()],
    ['legends-match', (c) => c.legendsMatch()],
  ])('the %s read goes only once the held days are shown at the pace', async (type, read) => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    const outcome = read(fake.client).catch(() => undefined);
    expect(fake.reads).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PACE_MS.x10 * 6 + 50);
    expect(fake.reads).toMatchObject([{ body: { type }, head: 10, showing: 10, held: 0 }]);
    expect(gaps(fake)).toEqual(Array(9).fill(PACE_MS.x10));
    fake.reads[0].fail(new Error('answered'));
    await outcome;
    expect(running(controller)).toBe(true);
  });
});

describe('the client holds the days computed ahead (WEB-18)', () => {
  interface Internals {
    rpc(body: Body, requestId?: string, timeout?: number, automatic?: boolean): Promise<Reply>;
    received(reply: Reply): void;
    held: View[];
  }
  const dayView = (day: number) =>
    ({ world: { ...quiet(), calendar: { day }, revision: base.revision + day } }) as View;
  /** A client without its workers: requests are recorded, replies handed in. */
  function client(shown = dayView(0)) {
    vi.stubGlobal('window', globalThis);
    const posted: Request[] = [],
      notify = vi.fn();
    const instance = Object.assign(Object.create(GameClient.prototype), {
      state: {
        ...initialClientState,
        busy: false,
        processing: false,
        activity: 'idle',
        view: shown,
      },
      held: [],
      views: new Map([[1, shown]]),
      viewSeq: 1,
      waiters: new Map(),
      session: 'session-run-ahead',
      serial: 0,
      failed: false,
      worker: { postMessage: (message: Request) => posted.push(message) },
      saves: { generationInfo: { generation: 1, parentGeneration: 0 } },
      notify,
    }) as GameClient;
    return { client: instance, internals: instance as unknown as Internals, posted, notify };
  }
  const step: Body = { type: 'command', command: { type: 'advance-days', days: 1 } };

  it('a notice read while days are held reads on the day shown and every held day', async () => {
    const notice = {
      id: 'notice',
      year: base.year,
      day: 0,
      kind: 'window-open' as const,
      title: '소식',
      detail: '-',
      attention: true,
    };
    const noticed = (day: number, read = false) => {
      const view = dayView(day);
      view.world.inbox = [{ ...notice, read }];
      return view;
    };
    const { client: c, internals, posted, notify } = client(noticed(0));
    for (const day of [1, 2]) {
      const request = internals.rpc(step, undefined, undefined, true);
      internals.received({
        requestId: posted.at(-1)!.requestId,
        ok: true,
        view: noticed(day),
        viewSeq: day + 1,
      });
      await request;
    }
    // The worker reads it on the newest day; the client marks it on the days before too.
    const read = internals.rpc({ type: 'command', command: { type: 'read-inbox', id: 'notice' } });
    internals.received({
      requestId: posted.at(-1)!.requestId,
      ok: true,
      view: noticed(2, true),
      viewSeq: 4,
    });
    await read;
    const unread = (view?: View) => view!.world.inbox!.some((item) => !item.read);
    expect(unread(c.state.view)).toBe(false);
    expect(c.state.view?.world.calendar?.day).toBe(0);
    expect(internals.held.map(unread)).toEqual([false, false]);
    expect(internals.held.map((view) => view.world.calendar?.day)).toEqual([1, 2]);
    // Shown at the pace, the days stay read.
    c.reveal();
    expect(unread(c.state.view)).toBe(false);
    expect(notify).toHaveBeenCalledOnce();
  });

  it('holds automatic days, asks from the newest and reveals them in order', async () => {
    const { client: c, internals, posted, notify } = client();
    const first = internals.rpc(step, undefined, undefined, true);
    expect(posted[0]).toMatchObject({ expectedRevision: base.revision, viewBase: 1 });
    internals.received({ requestId: posted[0].requestId, ok: true, view: dayView(1), viewSeq: 2 });
    expect((await first).view?.world.calendar?.day).toBe(1);
    // The second day is asked from the first, which the worker holds, and sent as a change.
    const second = internals.rpc(step, undefined, undefined, true);
    expect(posted[1]).toMatchObject({ expectedRevision: base.revision + 1, viewBase: 2 });
    internals.received({
      requestId: posted[1].requestId,
      ok: true,
      viewDelta: {
        base: 2,
        parts: {},
        world: { calendar: { day: 2 }, revision: base.revision + 2 },
        dropped: [],
      },
      viewSeq: 3,
    });
    await second;
    expect(c.state.view?.world.calendar?.day).toBe(0);
    expect(notify).not.toHaveBeenCalled();
    // Held days share what did not change.
    expect(internals.held[1].world.players).toBe(internals.held[0].world.players);
    // Reading a notice applies where the worker stands: it changes the newest held day.
    const read = internals.rpc({ type: 'command', command: { type: 'read-inbox' } });
    expect(posted[2]).toMatchObject({ expectedRevision: base.revision + 2, viewBase: 3 });
    const readView = dayView(2);
    internals.received({ requestId: posted[2].requestId, ok: true, view: readView, viewSeq: 4 });
    await read;
    expect(internals.held).toHaveLength(2);
    expect(c.reveal()).toBe(1);
    expect(c.state.view?.world.calendar?.day).toBe(1);
    expect(notify).toHaveBeenCalledOnce();
    expect(c.reveal(true)).toBe(1);
    expect(c.state.view?.world.calendar?.day).toBe(2);
    expect(c.reveal()).toBe(0);
  });

  it('an owner decision or a loaded world is shown past the days held', async () => {
    const { client: c, internals, posted } = client();
    const hold = async (day: number) => {
      const request = internals.rpc(step, undefined, undefined, true);
      internals.received({
        requestId: posted.at(-1)!.requestId,
        ok: true,
        view: dayView(day),
        viewSeq: day + 1,
      });
      await request;
    };
    await hold(1);
    await hold(2);
    // The lock keeps decisions out while days are held; one that comes is shown where it acted.
    const decided = internals.rpc({
      type: 'command',
      command: { type: 'sign-sponsor', slot: 'local', offer: 0 },
    });
    internals.received({ requestId: posted[2].requestId, ok: true, view: dayView(2), viewSeq: 4 });
    await decided;
    expect(internals.held).toHaveLength(0);
    expect(c.state.view?.world.calendar?.day).toBe(2);
    await hold(3);
    const load = internals.rpc({ type: 'open-game', gameId: 'game' });
    internals.received({ requestId: posted[4].requestId, ok: true, view: dayView(40), viewSeq: 6 });
    await load;
    expect(internals.held).toHaveLength(0);
    expect(c.state.view?.world.calendar?.day).toBe(40);
    expect(c.reveal()).toBe(0);
  });
});

describe('the lock after a stop under load (T1066, WEB-97)', () => {
  /** A worker whose steps take `slow` ms each while `load.on`, as a loaded host's would. */
  function loaded(slow = 3000) {
    const load = { on: false };
    const fake = worker(quiet(), () => (load.on ? slow : 20));
    return { fake, load };
  }
  it('a stop while a hidden tab’s catch-up step is still in flight after it is shown unlocks once it lands', async () => {
    const { fake, load } = loaded();
    const controller = clock(fake);
    controller.start();
    await vi.advanceTimersByTimeAsync(2500);
    load.on = true;
    // Hidden, the next tick plays the day owed as one catch-up step, which the load holds up.
    controller.setHidden(true);
    await vi.advanceTimersByTimeAsync(PACE_MS.x1 + 10);
    expect(fake.command.mock.settledResults.at(-1)?.type).toBe('incomplete');
    // Shown again while it runs, then stopped by the owner.
    controller.setHidden(false);
    await vi.advanceTimersByTimeAsync(100);
    controller.pause();
    expect(locked()).toBe(true);
    await vi.advanceTimersByTimeAsync(3000);
    expect(fake.command.mock.settledResults.every((r) => r.type !== 'incomplete')).toBe(true);
    // The step landed and was shown: nothing is left to show, so management unlocks and saves.
    expect(fake.showing()).toBe(fake.head());
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
    expect(fake.client.refreshStoppedReads).toHaveBeenCalled();
    // Nothing more is computed after the stop.
    const sent = fake.command.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(fake.command.mock.calls.length).toBe(sent);
  });
  it('a stop while a return’s catch-up step is in flight unlocks once it lands (→WEB-64)', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    const template = quiet();
    data.set(
      'haeram-soccor:clock',
      JSON.stringify({ [template.id]: { running: true, pace: 'x1', at: Date.now() - 10_000 } }),
    );
    const fake = worker(template, () => 300);
    const controller = clock(fake);
    controller.resumeAway();
    await vi.advanceTimersByTimeAsync(100);
    expect(fake.command.mock.settledResults.at(-1)?.type).toBe('incomplete');
    controller.pause();
    await vi.advanceTimersByTimeAsync(10 * 300);
    expect(fake.showing()).toBe(fake.head());
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
    expect(fake.saveSoon).toHaveBeenCalledOnce();
  });
  it('a stop whose computed days a reopened match view interrupts shows them once the view closes', async () => {
    // Independent review of T1066: Stop with days still to show, then browser Back reopens the
    // match before they are shown. The tick behind the match view drops its beat, and leaving the
    // view resumed nothing, so the days stayed hidden and management stayed locked.
    const fake = worker(quiet());
    // The theatre's presentation work has no part here.
    Object.assign(fake.client, { setWatching: vi.fn() });
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held.length).toBeGreaterThan(1);
    controller.pause();
    expect(locked()).toBe(true);
    controller.setWatching(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(locked()).toBe(true);
    controller.setWatching(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.showing()).toBe(fake.head());
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
  });
  it('a mode change published past the days held stops the clock and leaves management unlocked', async () => {
    const fake = worker(quiet());
    const controller = clock(fake);
    controller.setPace('x10');
    controller.start();
    // At 0.35 s seven days are held and none is in flight: the engine worker answers in order, so
    // the decision's view comes after every automatic step it holds.
    await vi.advanceTimersByTimeAsync(350);
    expect(fake.held).toHaveLength(RUN_AHEAD_DAYS.x10);
    expect(fake.command.mock.settledResults.every((r) => r.type !== 'incomplete')).toBe(true);
    // A command's view stands past whatever was held (`GameClient.take`).
    const world = structuredClone(fake.held.at(-1)!.world) as World;
    world.settings!.mode = 'manual';
    fake.held.length = 0;
    gameStore.publish({ ...gameStore.getSnapshot(), view: { world } as View });
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(running(controller)).toBe(false);
    expect(locked()).toBe(false);
    expect(gameStore.getSnapshot().view!.world.settings!.mode).toBe('manual');
  });
});
