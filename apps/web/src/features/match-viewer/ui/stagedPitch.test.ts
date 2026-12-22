// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MatchFrame,
  MatchPlayback,
  World,
} from '../../../../../../packages/contracts/src/types';
import { localizeText, setTextLocale } from '../../../presentation/text';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import type { LocalePack } from '../../../presentation/contracts';
import registry from '../../../../public/presentation/locales/index.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import {
  deadBallBeats,
  presentationMs,
  presentationSamples,
  runningRate,
} from '../../../entities/match/logic';
import { GOAL_FEEDBACK_CONFIG, goalInstants } from '../lib/goalFeedback';
import { momentReady } from '../lib/moments';
import { replayGoals } from '../lib/goalReplay';
import { shootoutKicks } from '../lib/shootout';
import { Pitch } from './Pitch';
import { ClubLink } from '../../../entities/club';
import { LiveLeagueRecap, LiveLeagueTable } from '../../../entities/league';
import { emptyTable } from '../../../../../../packages/engine/src/league-fixtures';

vi.mock('../../../presentation/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../presentation/react')>()),
  useLocale: () => locale,
}));
// The final report is a separate lazy boundary; this test verifies when it opens, not its rows.
vi.mock('./MatchReport', () => ({
  MatchReport: () => createElement('section', { 'aria-label': 'Final analysis' }, 'Analysis'),
}));

const locale = createLoadedLocale(
  validateRegistry(registry, 'locale'),
  korean as LocalePack,
  korean as LocalePack,
);

function frame(i: number, goal = false): MatchFrame {
  return {
    minute: i + 1,
    label: String(i + 1),
    period: i < 2 ? 1 : 2,
    side: 0,
    player: 0,
    action: '패스',
    pace: 1,
    onPitch: [[], []],
    score: { home: goal ? 1 : 0, away: 0 },
    metrics: [Array(15).fill(0), Array(15).fill(0)],
    startSeconds: i * 60,
    elapsedSeconds: (i + 1) * 60,
    ball: [50, 50],
    motion: [0, 30, 60].map((t) => ({
      elapsedSeconds: i * 60 + t,
      ball: [50, 50],
      players: [[], []],
    })),
    ballTrack: [
      [50, 50, 0],
      [60, 50, 0],
    ],
    ballTimes: [i * 60, (i + 1) * 60],
    events: goal
      ? [
          {
            t: 30,
            kind: 'shot',
            side: 0,
            actor: 'scorer',
            from: [90, 50],
            to: [100, 50],
            outcome: 'goal',
            text: '골',
          },
        ]
      : [],
    stoppages: [{ kind: 'throwIn', dead: 5, settled: 8, kick: 10 }],
  };
}
function fixture(): MatchPlayback {
  return {
    record: {
      id: 'stream',
      country: 'ENG',
      groupKey: 'ENG.0.0',
      home: 'h',
      away: 'a',
      year: 2024,
      round: 1,
      kind: 'league',
      score: { home: 1, away: 0 },
      tactics: ['balanced', 'counter'],
      metrics: [[], []],
      players: [],
      highlights: [{ minute: 3, side: 0, player: 'Scorer', action: '골' }],
    } as MatchPlayback['record'],
    frames: [],
    squads: [[], []],
    staged: { done: false },
  };
}
const world = {
  playerClub: 'h',
  players: [],
  clubs: [
    { id: 'h', name: 'Home', short: 'Home' },
    { id: 'a', name: 'Away', short: 'Away' },
  ],
} as unknown as World;
let root: Root, container: HTMLDivElement;
let callbacks: Map<number, FrameRequestCallback>, serial: number, now: number;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setTextLocale(locale);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  callbacks = new Map();
  serial = 0;
  now = 1000;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    callbacks.set(++serial, cb);
    return serial;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  setTextLocale();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const seconds = () => Number(container.querySelector('canvas')!.dataset.seconds);
async function tick(ms = 100) {
  now += ms;
  const queued = [...callbacks.values()];
  callbacks.clear();
  await act(async () => {
    for (const cb of queued) cb(now);
  });
}
async function ticks(count: number) {
  for (let i = 0; i < count; i++) await tick();
}
/** The 100 ms frames at 16x that present `frames` from running second `from` to `to`, and one more. */
const framesAt16 = (frames: MatchFrame[], from: number, to: number) =>
  Math.ceil(presentationMs(from, to, 16, deadBallBeats(frames)) / 100) + 1;
/** The 100 ms frames a goal's hold lasts. */
const HOLD_FRAMES = GOAL_FEEDBACK_CONFIG.holdMs / 100;
async function click(label: string) {
  const button = [...document.querySelectorAll('button')].find(
    (b) => b.textContent === label || b.getAttribute('aria-label') === label,
  );
  expect(button, label).toBeDefined();
  await act(async () => button!.click());
}
async function draw(playback: MatchPlayback, finish: (id: string) => void = vi.fn()) {
  await act(async () => root.render(createElement(Pitch, { playback, world, onFinish: finish })));
  await tick();
}

describe('a theatre receiving staged frames', () => {
  it('the theatre plays a playback whose frames are still arriving', async () => {
    const p = fixture(),
      finish = vi.fn();
    await draw(p, finish);
    expect(finish).not.toHaveBeenCalled();
    const first = [frame(0), frame(1)];
    await draw({ ...p, frames: first }, finish);
    await ticks(3);
    expect(seconds()).toBeGreaterThan(0);
    const before = seconds();
    const all = [...first, frame(2, true)];
    const a = presentationSamples(first),
      b = presentationSamples(all);
    expect(b.samples.slice(0, a.samples.length)).toEqual(a.samples);
    expect(deadBallBeats(all).slice(0, deadBallBeats(first).length)).toEqual(deadBallBeats(first));
    expect(goalInstants(p.record, first, [])).toEqual([]);
    expect(goalInstants(p.record, all, []).map((g) => g.seconds)).toEqual([150]);
    await draw({ ...p, frames: all }, finish);
    expect(seconds()).toBe(before);
    await ticks(2);
    expect(seconds()).toBeGreaterThan(before);
    expect(finish).not.toHaveBeenCalled();
  });
  it('the presentation waits at the staged frontier and resumes without a jump', async () => {
    const p = fixture(),
      finish = vi.fn();
    await draw({ ...p, frames: [frame(0)] }, finish);
    await click('16×');
    await tick();
    await ticks(framesAt16([frame(0)], 0, 60));
    expect(seconds()).toBe(60);
    expect(container.textContent).toContain('장면 준비 중…');
    await ticks(20);
    expect(seconds()).toBe(60);
    await draw({ ...p, frames: [frame(0), { ...frame(1), stoppages: [] }] }, finish);
    expect(seconds()).toBe(60);
    await tick();
    // One 100 ms frame of running play at 16x past the frontier, no catch-up.
    expect(seconds()).toBeCloseTo(60 + 100 * runningRate(16));
    expect(finish).not.toHaveBeenCalled();
  });
  it('결과 보기 shows the result at once and reaches the final whistle when it is staged', async () => {
    const p = fixture(),
      finish = vi.fn();
    await draw(p, finish);
    await click('결과 보기');
    expect(container.querySelector('[data-testid="match-score"] strong')!.textContent).toContain(
      '1 : 0',
    );
    expect(finish).toHaveBeenCalledOnce();
    await click('경기 상세');
    expect(document.querySelector('[aria-label="Final analysis"]')).not.toBeNull();
    expect(document.querySelector<HTMLInputElement>('input[type="range"]')!.disabled).toBe(true);
    const last = [frame(0), frame(1), frame(2, true)];
    await draw({ ...p, frames: last }, finish);
    expect(seconds()).toBe(0);
    await draw({ ...p, frames: last, staged: { done: true } }, finish);
    expect(container.querySelector('[data-ui="match-meta"]')!.textContent).toContain('경기 종료');
    expect(seconds()).toBe(180);
    expect(finish).toHaveBeenCalledOnce();
  });
  it('a moment not staged yet is disabled with the preparing label and enabled once staged', async () => {
    const p = fixture();
    await draw({ ...p, frames: [frame(0)] });
    await click('결과 보기');
    await click('경기 상세');
    const goal = () => document.querySelector<HTMLButtonElement>('[data-testid="recorded-goal"]')!;
    expect(goal().disabled).toBe(true);
    expect(goal().textContent).toContain('장면 준비 중…');
    expect(momentReady([frame(0)], 'halfTime', false)).toBe(false);
    await draw({ ...p, frames: [frame(0), frame(1), frame(2, true)] });
    expect(goal().disabled).toBe(false);
    expect(goal().textContent).not.toContain('장면 준비 중…');
    expect(momentReady([frame(0), frame(1), frame(2)], 'halfTime', false)).toBe(true);
    expect(momentReady([frame(0), frame(1), frame(2)], 'fullTime', false)).toBe(false);
  });
  it('reveals each live scorer with the scoreboard, even within the same minute', async () => {
    const p = fixture();
    p.record.score = { home: 1, away: 1 };
    p.record.highlights.unshift({ minute: 3, side: 0, player: 'Defender', action: '경고' });
    p.record.highlights.push({ minute: 3, side: 1, player: 'Second', action: '골' });
    const third = frame(2, true);
    // Keep the scoring instants but omit their calls so the latest-highlight fallback is visible.
    const goal = { ...third.events![0]!, text: '' };
    third.events = [goal, { ...goal, t: 45, side: 1, actor: 'second' }];
    third.score = p.record.score;
    const frames = [frame(0), frame(1), third].map((f): MatchFrame => ({ ...f, xg: [0.3, 0.3] }));
    const score = () => container.querySelector('[data-testid="match-score"] strong')?.textContent;
    const latest = () =>
      container.querySelector('[data-testid="match-latest-event"] p')?.textContent;
    const markers = () =>
      [...container.querySelectorAll('[data-ui="match-chart"] svg circle[r="5"]')].map(
        (marker) => marker.querySelector('title')?.textContent,
      );
    const highlights = async () => {
      await click('경기 상세');
      const dialog = document.querySelector('[role="dialog"]')!;
      const rows = [...dialog.querySelectorAll('ol li')].map((row) => row.textContent);
      await act(async () =>
        dialog.querySelector<HTMLButtonElement>('button[aria-label="창 닫기"]')!.click(),
      );
      return rows;
    };

    await draw({ ...p, frames });
    await click('xG');
    await click('16×');
    await tick();
    await ticks(framesAt16(frames, 0, 130));
    expect(seconds()).toBeGreaterThanOrEqual(120);
    expect(seconds()).toBeLessThan(150);
    expect(score()).toContain('0 : 0');
    expect.soft(markers()).toEqual([]);
    expect.soft(latest()).toContain('Defender');
    expect.soft(await highlights()).toEqual(['3′ Defender · 경고']);

    await tick();
    await ticks(framesAt16(frames, seconds(), 150));
    expect(seconds()).toBe(150);
    expect(score()).toContain('1 : 0');
    expect.soft(markers()).toEqual(['3′ Scorer 골']);
    expect.soft(latest()).toContain('Scorer');
    expect.soft(await highlights()).toEqual(['3′ Defender · 경고', '3′ Scorer · 골']);

    await tick();
    await ticks(HOLD_FRAMES + framesAt16(frames, 150, 165));
    expect(seconds()).toBe(165);
    expect(score()).toContain('1 : 1');
    expect(markers()).toEqual(['3′ Scorer 골', '3′ Second 골']);
    expect(latest()).toContain('Second');
    expect(await highlights()).toEqual(['3′ Defender · 경고', '3′ Scorer · 골', '3′ Second · 골']);
  });
  it('a goal clip is offered only for a goal already staged and shown', async () => {
    const p = fixture();
    await draw({ ...p, frames: [frame(0)] });
    expect(container.querySelector('[data-testid="goal-replay-open"]')).toBeNull();
    const frames = [frame(0), frame(1), frame(2, true)];
    const goals = goalInstants(p.record, frames, []);
    expect(replayGoals(goals, frames, 0)).toEqual([]);
    await draw({ ...p, frames });
    expect(container.querySelector('[data-testid="goal-replay-open"]')).toBeNull();
    await click('16×');
    await tick();
    // Past the 2′ 30 s goal and its hold.
    await ticks(framesAt16(frames, 0, 150) + HOLD_FRAMES);
    expect(container.querySelector('[data-testid="goal-replay-open"]')).not.toBeNull();
    expect(replayGoals(goals, frames, 1)).toMatchObject([
      { footage: true, goal: { seconds: 150 } },
    ]);
  });
  it('holds the live table in its dialog and in goal clips, then reveals the recap', async () => {
    const p = fixture();
    const frames = [frame(0), frame(1), frame(2, true)];
    const round = {
      rows: { h: { ...emptyTable(), gf: 1 }, a: emptyTable(), c: emptyTable(), d: emptyTable() },
      matches: [
        {
          home: 'c',
          away: 'd',
          goals: [
            { minute: 2, side: 0 as const },
            { minute: 89, side: 1 as const },
          ],
        },
      ],
    };
    const clubs = [
      ...world.clubs,
      { id: 'c', short: 'Visitors', name: 'Visitors' },
      { id: 'd', short: 'Rivals', name: 'Rivals' },
    ] as World['clubs'];
    const roundProps = { round, record: p.record, ownId: 'h' };
    function Theatre({ capture }: { capture: boolean }) {
      const [finished, setFinished] = useState(false);
      return createElement(
        'section',
        null,
        createElement(Pitch, {
          world,
          playback: { ...p, frames, elsewhere: capture ? round : undefined },
          onFinish: () => setFinished(true),
          table: (view) =>
            createElement(LiveLeagueTable, {
              ...view,
              ...roundProps,
              clubs,
              clubLink: (id) =>
                createElement(ClubLink, { w: { ...world, clubs }, id, short: true, crest: 0 }),
              league: { code: 'ENG', tier: 0, group: 0 },
            }),
        }),
        capture && finished && createElement(LiveLeagueRecap, roundProps),
      );
    }
    const strip = () =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-haspopup="dialog"][data-ui="tertiary"]',
      );
    await act(async () => root.render(createElement(Theatre, { capture: false })));
    expect(strip()).toBeNull();
    await act(async () => root.render(createElement(Theatre, { capture: true })));
    expect(strip()!.textContent).not.toContain('Visitors');
    expect(container.textContent).not.toContain('경기 중 순위 변화');
    await tick();
    await act(async () => strip()!.click());
    const dialog = () => document.querySelector('[role="dialog"][aria-modal="true"]')!;
    expect(dialog().textContent).toContain('Visitors\u00a00\u00a0–\u00a00\u00a0Rivals');
    expect(dialog().textContent).not.toContain('89');
    expect([...dialog().querySelectorAll('thead th')].map((cell) => cell.textContent)).toContain(
      '승점',
    );
    expect(dialog().querySelectorAll('button')).toHaveLength(1);
    expect(dialog().querySelector('a[href], [data-ui=link]')).toBeNull();
    const held = seconds();
    await ticks(4);
    expect(seconds()).toBe(held);
    await act(async () => dialog().querySelector<HTMLButtonElement>('button')!.click());
    await ticks(3);
    expect(seconds()).toBeGreaterThan(held);
    await click('16×');
    await tick();
    await ticks(framesAt16(frames, 0, 75));
    expect(seconds()).toBeGreaterThan(held);
    expect(strip()!.dataset.strong).toBe('true');
    expect(strip()!.textContent).toContain('2′ Visitors 1–0 · 2위 (−1)');
    expect(strip()!.textContent).not.toContain('득점.');
    const status = container.querySelector('[role="status"]')!;
    expect(status.textContent).toContain('Visitors');
    const changed = vi.fn();
    const observer = new MutationObserver(changed);
    observer.observe(status, { childList: true, subtree: true, characterData: true });
    await ticks(4);
    expect(observer.takeRecords()).toEqual([]);
    expect(changed).not.toHaveBeenCalled();
    observer.disconnect();
    await act(async () => strip()!.click());
    expect(dialog().textContent).toContain('Visitors 득점.');
    await act(async () => dialog().querySelector<HTMLButtonElement>('button')!.click());

    await ticks(framesAt16(frames, 75, 150) + HOLD_FRAMES);
    const original = strip()!.textContent;
    await act(async () =>
      container.querySelector<HTMLButtonElement>('[data-testid="goal-replay-open"]')!.click(),
    );
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[data-testid="goal-replay-option"]')!.click(),
    );
    expect(container.querySelector('[data-testid="goal-replay-state"]')).not.toBeNull();
    await ticks(3);
    expect(strip()!.textContent).toBe(original);
    expect(container.textContent).not.toContain('89분');
    for (const node of container.querySelectorAll('[aria-label]')) {
      expect(node.getAttribute('aria-label')).not.toContain('89분');
    }
    await click('결과 보기');
    expect(container.textContent).toContain('경기 중 순위 변화');
    expect(container.textContent).toContain('2분 · 2위');
    await act(async () => strip()!.click());
    expect(dialog().querySelector('table button[data-ui=link]')).not.toBeNull();
    expect(dialog().querySelector('li button[data-ui=link]')?.textContent).toBe('Visitors');
  });
  it('keeps live league score templates from matching existing source prose', () => {
    setTextLocale(
      createLoadedLocale(
        validateRegistry(registry, 'locale'),
        english as LocalePack,
        korean as LocalePack,
      ),
    );
    expect(localizeText('Harry Kane의 코너킥')).toBe("Harry Kane's Corners");
    expect(localizeText('원정 York Forge A1전')).toBe('Away York Forge A1 match');
  });

  it('describes the best rank reached at the final whistle without a holding time', async () => {
    const p = fixture();
    const round = {
      rows: { h: emptyTable(), a: { ...emptyTable(), points: 1 } },
      matches: [],
    };
    const record = {
      ...p.record,
      highlights: p.record.highlights.map((goal) => ({ ...goal, minute: 90 })),
    };
    await act(async () =>
      root.render(
        createElement(LiveLeagueRecap, {
          round,
          record,
          ownId: 'h',
        }),
      ),
    );
    expect(container.textContent).toContain(
      '종료 휘슬과 함께 경기 중 최고 순위인 1위에 올랐습니다.',
    );
    expect(container.textContent).not.toContain('0분 동안');
  });

  it('finishes naturally only after staging completes and the final goal hold ends', async () => {
    const p = fixture(),
      finish = vi.fn();
    const frames = [frame(0), frame(1), frame(2, true)];
    await draw({ ...p, frames }, finish);
    await click('16×');
    await tick();
    // Onto the 2′ 30 s goal, inside its hold.
    await ticks(framesAt16(frames, 0, 150));
    expect(container.querySelector('[data-testid="goal-cue"]')).not.toBeNull();
    await draw({ ...p, frames, staged: { done: true } }, finish);
    expect(finish).not.toHaveBeenCalled();
    await ticks(HOLD_FRAMES + framesAt16(frames, 150, 180));
    expect(finish).toHaveBeenCalledOnce();
    await draw({ ...p, frames, staged: { done: true } }, finish);
    expect(finish).toHaveBeenCalledOnce();
  });
  it('revealing a result during a clip leaves it even while later minutes are preparing', async () => {
    const p = fixture(),
      finish = vi.fn();
    const frames = [frame(0), frame(1), frame(2, true)];
    await draw({ ...p, frames }, finish);
    await click('16×');
    await tick();
    // Past the 2′ 30 s goal and its hold.
    await ticks(framesAt16(frames, 0, 150) + HOLD_FRAMES);
    await act(async () =>
      container.querySelector<HTMLButtonElement>('[data-testid="goal-replay-open"]')!.click(),
    );
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[data-testid="goal-replay-option"]')!.click(),
    );
    expect(container.querySelector('[data-testid="goal-replay-state"]')).not.toBeNull();
    await click('결과 보기');
    expect(container.querySelector('[data-testid="goal-replay-state"]')).toBeNull();
    expect(finish).toHaveBeenCalledOnce();
    await draw({ ...p, frames: [...frames, frame(3, true)], staged: { done: true } }, finish);
    expect(seconds()).toBe(240);
    expect(container.querySelector('[data-ui="match-meta"]')!.textContent).toContain('경기 종료');
    expect(finish).toHaveBeenCalledOnce();
  });
});

/** The last minute of a return leg, including the engine's separate 120′ winner marker. */
function shootout(suddenDeath = false): MatchPlayback {
  const p = fixture();
  const outcomes = suddenDeath
    ? [...Array<string>(10).fill('goal'), 'wide', 'goal']
    : ['goal', 'saved', 'goal', 'wide', 'goal', 'saved'];
  const players = (team: string) =>
    Array.from({ length: 6 }, (_, i) => ({ id: team + i, name: team + (i + 1) }));
  const home = players('Red'),
    away = players('Blue');
  p.record = {
    ...p.record,
    kind: 'cup',
    leg: 2,
    lineCounts: [6, 6],
    players: [...home, ...away].map(({ id }) => ({ id, metrics: [] })),
    highlights: [
      { minute: 120, side: 0, player: 'Scorer', action: '골' },
      {
        minute: 120,
        side: suddenDeath ? 1 : 0,
        player: '승부차기',
        action: suddenDeath ? '승부차기 원정 승리' : '승부차기 홈 승리',
      },
    ],
    shootout: suddenDeath ? { home: 5, away: 6 } : { home: 3, away: 0 },
  };
  // The bench order is deliberately different from the record's lines.
  p.squads = [home.reverse(), away.reverse()] as MatchPlayback['squads'];
  p.frames = [{ ...frame(0, true), minute: 120, label: '120', period: 4 }];
  p.frames[0].events![0].t = 60;
  p.staged = { done: true };
  p.script = {
    version: 1,
    seed: 'pens',
    bound: true,
    beats: outcomes.map((outcome, index) => ({
      kind: 'shootoutKick',
      period: 5,
      side: index % 2,
      index,
      actor: Math.floor(index / 2),
      outcome,
    })) as NonNullable<MatchPlayback['script']>['beats'],
  };
  return p;
}

const penalties = () => container.querySelector('[data-testid="shootout"]');
const nextKick = () => container.querySelector<HTMLButtonElement>('[data-testid="next-kick"]');
async function untilKicks(p: MatchPlayback, finish: (id: string) => void) {
  await draw(p, finish);
  await click('16×');
  await tick();
  await ticks(framesAt16(p.frames, 0, 60) + HOLD_FRAMES + 2);
}
describe('penalties after the last staged minute', () => {
  it.each([false, true])('waits for each kick, sudden death %s', async (suddenDeath) => {
    const p = shootout(suddenDeath);
    const before = JSON.stringify(p);
    const finish = vi.fn();
    await untilKicks(p, finish);
    expect(finish).not.toHaveBeenCalled();
    expect(nextKick()?.textContent).toContain('다음 킥 보기');
    expect(penalties()?.getAttribute('role')).toBe('status');
    expect(penalties()?.getAttribute('aria-atomic')).toBe('true');
    const scores = suddenDeath
      ? ['1–0', '1–1', '2–1', '2–2', '3–2', '3–3', '4–3', '4–4', '5–4', '5–5', '5–5', '5–6']
      : ['1–0', '1–0', '2–0', '2–0', '3–0', '3–0'];
    const winner = suddenDeath ? 'Away' : 'Home';
    expect(penalties()!.textContent).toContain('0–0');
    for (const [index, score] of scores.entries()) {
      expect(finish).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain('경기 종료');
      expect(penalties()!.textContent).not.toContain(winner + ' 승리');
      expect(container.textContent).not.toContain('승부차기 홈 승리');
      expect(container.textContent).not.toContain('승부차기 원정 승리');
      expect(penalties()!.textContent!.includes('서든 데스')).toBe(index >= 10);
      if (!suddenDeath && index === 5) expect(penalties()!.textContent).toContain('실패하면 탈락');
      if (suddenDeath && index === 11) expect(penalties()!.textContent).toContain('매치 포인트');
      const kicker = (index % 2 ? 'Blue' : 'Red') + (Math.floor(index / 2) + 1);
      expect(nextKick()!.textContent).toContain((index % 2 ? '원정' : '홈') + ' · ' + kicker);
      expect(penalties()!.querySelectorAll('i')).toHaveLength(10);
      expect(penalties()!.querySelectorAll('i[data-made]')).toHaveLength(
        Math.min(index, index % 2 ? 9 : 10),
      );
      await act(async () => nextKick()!.click());
      expect(penalties()!.textContent).toContain(score);
      const outcome = p.script!.beats[index].outcome;
      const label = outcome === 'goal' ? '골!' : outcome === 'wide' ? '빗나감' : '골키퍼 선방';
      expect(penalties()!.textContent).toContain(kicker + ' — ' + label);
      expect(container.querySelector('[data-testid="match-score"] strong')!.textContent).toContain(
        '1 : 0',
      );
      expect(container.querySelector('[data-testid="goal-cue"]')).toBeNull();
    }
    expect(nextKick()).toBeNull();
    expect(penalties()!.textContent).toContain(winner + ' 승리');
    expect(penalties()!.textContent).toContain(suddenDeath ? '골' : '선방');
    await ticks(4);
    expect(finish).toHaveBeenCalledOnce();
    expect(JSON.stringify(p)).toBe(before);
  });

  it('shows the full final goal hold first and keeps the 120′ decision out of the feed and details', async () => {
    const p = shootout(),
      finish = vi.fn();
    await draw(p, finish);
    await click('16×');
    await tick();
    await ticks(framesAt16(p.frames, 0, 60));
    expect(container.querySelector('[data-testid="goal-cue"]')?.textContent).toContain('Scorer');
    expect(penalties()).toBeNull();
    expect(document.body.innerHTML).not.toContain('승부차기 홈 승리');
    await ticks(HOLD_FRAMES);
    expect(penalties()).not.toBeNull();
    expect(container.querySelector('[data-testid="goal-cue"]')).toBeNull();
    await click('경기 상세');
    expect(document.body.textContent).toContain('120′ Scorer · 골');
    expect(document.body.innerHTML).not.toContain('승부차기 홈 승리');
    expect(document.querySelector('[aria-label="Final analysis"]')).toBeNull();
    await click('창 닫기');
    expect(finish).not.toHaveBeenCalled();
    await act(async () => nextKick()!.click());
    await click('결과 보기');
    expect(nextKick()).toBeNull();
    expect(penalties()!.textContent).toContain('승부차기 3–0 · Home 승리');
    expect(penalties()!.textContent).not.toContain('Red1');
    await click('경기 상세');
    expect(document.querySelector('[aria-label="Final analysis"]')).not.toBeNull();
    expect(document.body.textContent).toContain('승부차기 홈 승리');
    expect(finish).toHaveBeenCalledOnce();
  });

  it('resumes the same kick and speed after a clip and resets for a replacement fixture', async () => {
    const p = shootout(),
      finish = vi.fn();
    await untilKicks(p, finish);
    await act(async () => nextKick()!.click());
    const before = penalties()!.textContent;
    await click('골 장면 다시보기');
    const picks = document.querySelectorAll<HTMLButtonElement>(
      '[data-testid="goal-replay-option"]',
    );
    expect(picks).toHaveLength(1);
    await act(async () => picks[0].click());
    expect(penalties()).toBeNull();
    expect(nextKick()).toBeNull();
    await ticks(4);
    await click('돌아가기');
    await draw({ ...p }, finish);
    await ticks(5);
    expect(penalties()!.textContent).toBe(before);
    expect(nextKick()!.textContent).toContain('Blue1');
    expect(container.querySelector('[aria-checked="true"]')!.textContent).toBe('16×');
    expect(finish).not.toHaveBeenCalled();

    const other = shootout(true);
    other.record.id = 'other';
    await untilKicks(other, finish);
    expect(penalties()!.textContent).toContain('0–0');
    expect(nextKick()!.textContent).toContain('Red1');
    await click('결과 보기');
    await draw({ ...other }, finish);
    expect(nextKick()).toBeNull();
    expect(finish).toHaveBeenCalledExactlyOnceWith('other');
  });

  it('keeps the verdict available while reviewing earlier play, without restarting the kicks', async () => {
    const p = shootout(),
      finish = vi.fn();
    await draw(p, finish);
    await click('결과 보기');
    await click('경기 상세');
    const range = document.querySelector<HTMLInputElement>('input[type="range"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(range, '0');
      range.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(penalties()).toBeNull();
    expect(document.querySelector('[aria-label="Final analysis"]')).not.toBeNull();
    await click('창 닫기');
    await click('16×');
    await tick();
    await ticks(framesAt16(p.frames, 0, 60) + HOLD_FRAMES + 2);
    expect(penalties()!.textContent).toBe('승부차기 3–0 · Home 승리');
    expect(nextKick()).toBeNull();
    expect(finish).toHaveBeenCalledOnce();
  });

  it('keeps an archive directly reviewable even when it carries a script', async () => {
    const p = shootout();
    await act(async () => root.render(createElement(Pitch, { playback: p, world, summary: true })));
    await click('경기 상세');
    expect(document.querySelector('[aria-label="Final analysis"]')).not.toBeNull();
    expect(nextKick()).toBeNull();
  });

  it('localizes the active control without translating the name or changing the next kick', async () => {
    const p = shootout(),
      finish = vi.fn();
    p.squads[0].find((player) => player.id === 'Red0')!.name = '승리';
    await untilKicks(p, finish);
    await act(async () =>
      setTextLocale(
        createLoadedLocale(
          validateRegistry(registry, 'locale'),
          english as LocalePack,
          korean as LocalePack,
        ),
      ),
    );
    expect(nextKick()!.textContent).toContain('Watch next kick');
    expect(nextKick()!.textContent).toContain('Home · 승리');
    await act(async () => nextKick()!.click());
    expect(penalties()!.textContent).toContain('Home · 승리 — Goal!');
    expect(penalties()!.textContent).not.toContain('Saved');
    expect(nextKick()!.textContent).toContain('Away · Blue1');
    expect(finish).not.toHaveBeenCalled();
  });

  it('waits for the last staged sample and preserves a result already requested during loading', async () => {
    const p = shootout(true),
      finish = vi.fn();
    await untilKicks({ ...p, staged: { done: false } }, finish);
    expect(penalties()).toBeNull();
    expect(finish).not.toHaveBeenCalled();
    await click('결과 보기');
    expect(penalties()!.textContent).toContain('승부차기 5–6 · Away 승리');
    await draw(p, finish);
    expect(nextKick()).toBeNull();
    expect(finish).toHaveBeenCalledOnce();
  });

  it('keeps explicit results available on staging failure with no frames', async () => {
    const p = shootout(),
      finish = vi.fn();
    await draw({ ...p, frames: [], staged: { done: false, error: true } }, finish);
    expect(penalties()).toBeNull();
    expect(finish).not.toHaveBeenCalled();
    await click('결과 보기');
    expect(penalties()!.textContent).toBe('승부차기 3–0 · Home 승리');
    expect(nextKick()).toBeNull();
    expect(finish).toHaveBeenCalledOnce();
  });

  it.each(['missing', 'tally', 'failure'])(
    'falls back to the recorded verdict for %s',
    async (problem) => {
      const p = shootout(),
        finish = vi.fn();
      if (problem === 'missing') delete p.script;
      else if (problem === 'tally') p.script!.beats[1].outcome = 'goal';
      else p.staged = { done: true, error: true };
      await untilKicks(p, finish);
      expect(penalties()!.textContent).toBe('승부차기 3–0 · Home 승리');
      expect(nextKick()).toBeNull();
      expect(finish).toHaveBeenCalledOnce();
    },
  );
});

describe('consistency of the recorded kicks', () => {
  it('can clinch on a first kick in round four, but never on a first kick in sudden death', () => {
    const p = shootout();
    p.script!.beats[1].outcome = 'goal';
    p.script!.beats.push({ ...p.script!.beats[0], actor: 3, index: 6 });
    p.record.shootout = { home: 4, away: 1 };
    expect(shootoutKicks(p).at(-1)).toMatchObject({
      side: 0,
      player: 'Red4',
      score: p.record.shootout,
    });
    const sudden = shootout(true);
    sudden.script!.beats.pop();
    sudden.script!.beats[10].outcome = 'goal';
    sudden.record.shootout = { home: 6, away: 5 };
    expect(shootoutKicks(sudden)).toEqual([]);
  });

  it('keeps ordinary penalty goals outside the ten kicks and counts a fifth-round decision', () => {
    const p = shootout(true);
    const beats = p.script!.beats.slice(0, 10);
    beats[9].outcome = 'saved';
    beats.unshift({ ...beats[0], kind: 'penalty', period: 4 });
    p.script!.beats = beats.map((beat, index) => ({ ...beat, index }));
    p.record.shootout = { home: 5, away: 4 };
    const kicks = shootoutKicks(p);
    expect(kicks).toHaveLength(10);
    expect(kicks.at(-1)).toMatchObject({
      player: 'Blue5',
      outcome: 'saved',
      score: p.record.shootout,
    });
  });

  it('announces the same stakes whether the next kick goes in or not', () => {
    const p = shootout();
    const saved = shootoutKicks(p);
    p.script!.beats[5].outcome = 'goal';
    p.script!.beats.push({ ...p.script!.beats[0], actor: 3, index: 6 });
    p.record.shootout = { home: 4, away: 1 };
    const scored = shootoutKicks(p);
    expect(saved[5].stakes).toBe('mustScore');
    expect(scored[5].stakes).toBe('mustScore');
    expect(scored[6].stakes).toBe('matchPoint');
  });

  it('keeps the side without inventing a name when the credited player is no longer in the squad', () => {
    const p = shootout();
    p.squads[1] = [];
    expect(shootoutKicks(p)[1]).toMatchObject({ side: 1, player: undefined, outcome: 'saved' });
  });

  it('rejects an invalid actor, turn, period, extra kick or incomplete decision', () => {
    const p = shootout();
    const beats = p.script!.beats;
    for (const bad of [{ actor: 6 }, { side: 1 }, { period: 4 }, { outcome: 'blocked' }] as const) {
      const invalid = [{ ...beats[0], ...bad }, ...beats.slice(1)];
      expect(shootoutKicks({ ...p, script: { ...p.script!, beats: invalid } })).toEqual([]);
    }
    expect(shootoutKicks({ ...p, problems: ['shootout:orderOrOutcome'] })).toEqual([]);
    const extra = [...beats, { ...beats[0], index: 6, outcome: 'wide' as const }];
    expect(shootoutKicks({ ...p, script: { ...p.script!, beats: extra } })).toEqual([]);
    expect(shootoutKicks({ ...p, script: { ...p.script!, beats: beats.slice(0, -1) } })).toEqual(
      [],
    );
  });
});
