// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command, World } from '../../../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { decisionGuide } from '../../../../../../packages/engine/src/delegation-info';
import { DIRECTION_INFO } from '../../../../../../packages/engine/src/direction';
import { roundShare } from '../../../../../../packages/engine/src/finance-read';
import { operate } from '../../../../../../packages/engine/src/index';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import { POLICY_INFO } from '../../../../../../packages/engine/src/policy';
import { settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import { TICKET_LEVELS } from '../../../../../../packages/engine/src/tickets';
import { responseLine } from '../../../entities/office';
import registryData from '../../../../public/presentation/locales/index.json';
import french from '../../../../public/presentation/locales/fr-FR.json';
import arabic from '../../../../public/presentation/locales/ar-SA.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import type { LocalePack } from '../../../presentation/contracts';
import { compactMoney, money, number, setLocaleFormatters } from '../../../presentation/format';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import { officeRead } from '../../../runtime/officeRead';
import type { Reply, View } from '../../../runtime/protocol';
import { gameStore, initialClientState, useGameState } from '../../../runtime/store';
import { StrategyBoard } from './StrategyBoard';

vi.mock('../../../entities/office', async (original) => ({
  ...(await original<typeof import('../../../entities/office')>()),
  FacilityArt: () => null,
}));
// The take-back warning's own dialog is covered by takeBack.test.ts; here it only needs its buttons.
vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({
    label,
    children,
    actions,
  }: {
    label: string;
    children: ReactNode;
    actions: ReactNode;
  }) => createElement('section', { 'aria-label': label, 'aria-modal': 'true' }, children, actions),
}));

let root: Root | undefined;
beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  gameStore.setState(initialClientState, true);
  history.replaceState(null, '', '/');
  setTextLocale();
  setLocaleFormatters();
  vi.unstubAllGlobals();
});

function publish(w: World, running = false) {
  gameStore.setState(
    {
      ...initialClientState,
      busy: false,
      processing: false,
      clockRunning: running,
      view: (running ? { world: w } : { world: w, office: officeRead(w) }) as View,
    },
    true,
  );
}

/**
 * The game as the board meets it: each command runs on the engine against the world in play and
 * publishes its world to the store before it answers, as the worker client does (a running clock
 * stays running). `hold` keeps the next answers waiting; `refuse` answers the next command with
 * the error a refused one leaves.
 */
function engineClient() {
  let hold: Promise<void> | undefined;
  let refuse = false;
  const command = vi.fn(async (next: Command): Promise<Reply | undefined> => {
    await hold;
    if (refuse) {
      refuse = false;
      gameStore.setState({ error: '거절된 변경' });
      return { ok: false, requestId: 'refused' } as Reply;
    }
    const changed = structuredClone(gameStore.getState().view!.world);
    operate(changed, next as Parameters<typeof operate>[1]);
    publish(changed, !!gameStore.getState().clockRunning);
    return { ok: true, requestId: 'board' } as Reply;
  });
  const client = {
    command,
    get state() {
      return gameStore.getState();
    },
  } as unknown as GameClient;
  return {
    client,
    command,
    hold(gate: Promise<void> | undefined) {
      hold = gate;
    },
    refuseNext() {
      refuse = true;
    },
  };
}
/** Holds the client's next answers until the returned release is called. */
function holding(game: ReturnType<typeof engineClient>) {
  let release!: () => void;
  game.hold(new Promise((resolve) => (release = resolve)));
  return async () => {
    game.hold(undefined);
    await act(async () => release());
  };
}

function Board({ client }: { client: GameClient }) {
  const w = useGameState((state) => state.view!.world);
  return createElement(StrategyBoard, { w, client });
}

async function board(w: World) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  publish(w);
  const game = engineClient();
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(Board, { client: game.client })));
  return { container, ...game };
}

/** A career whose owner sets every work himself (manual mode, nothing delegated). */
function direct(seed: string) {
  const w = careerWorld({ country: 'ENG', seed });
  const settings = settingsOf(w);
  operate(w, {
    type: 'settings',
    settings: {
      ...settings,
      mode: 'manual',
      responsibilities: Object.fromEntries(
        Object.keys(settings.responsibilities).map((key) => [key, 'direct']),
      ) as typeof settings.responsibilities,
    },
  });
  return w;
}

const row = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-card-control="${id}"]`)!;
async function open(container: HTMLElement, id: string) {
  await act(async () => row(container, id).querySelector('button')!.click());
  return row(container, id).querySelector<HTMLElement>('[role="group"]')!;
}
async function draftStep(popover: HTMLElement, index: number) {
  const input = popover.querySelector<HTMLInputElement>('input[type="range"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      String(index),
    );
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
/** A drag or key that settles on a step: drafted, then the range's native change. */
async function settle(popover: HTMLElement, index: number) {
  await draftStep(popover, index);
  await act(async () => {
    popover.querySelector('input[type="range"]')!.dispatchEvent(new Event('change'));
  });
}
const preview = (popover: HTMLElement) =>
  popover.querySelector<HTMLElement>('[data-testid="board-step-preview"]');
const result = (popover: HTMLElement) =>
  popover.querySelector<HTMLElement>('[data-testid="board-step-result"]')!;
const costRows = (popover: HTMLElement) =>
  [...popover.querySelectorAll('[data-testid="board-step-cost"] > div')].map((item) => ({
    label: item.querySelector('dt')!.textContent,
    value: item.querySelector('dd')!.textContent,
    exact: item.querySelector('[data-money]')?.getAttribute('title'),
  }));
const signedAmount = (w: World, amount: bigint) => {
  const code = clubOf(w).country;
  const size = amount < 0n ? -amount : amount;
  return {
    value: `${compactMoney(size.toString(), code, w.year)} ${amount > 0n ? '증가' : '감소'}`,
    exact: money(size.toString(), code, w.year),
  };
};

describe('a board step states its cost and effect before it applies (→WEB-116)', () => {
  it('states the drafted ticket gate forecast as the editor formats it', async () => {
    const w = direct('board-ticket-gate');
    const gate = officeRead(w).ticketGates[String(TICKET_LEVELS[0]!.price)]!;
    const { container } = await board(w);
    const popover = await open(container, 'ticket');
    await draftStep(popover, 0);
    const rows = [...preview(popover)!.querySelectorAll('dl > div')].map((item) => ({
      label: item.querySelector('dt')!.textContent,
      value: item.querySelector('dd')!.textContent,
    }));
    const code = clubOf(w).country;
    expect(rows).toEqual([
      {
        label: '예상 홈 관중',
        value: `${number(gate.attendanceLow)}–${number(gate.attendanceHigh)}명`,
      },
      {
        label: '예상 홈 수입',
        value: `${compactMoney(gate.incomeLow, code, w.year)}–${compactMoney(gate.incomeHigh, code, w.year)}`,
      },
    ]);
  });

  it("states a drafted dial step's cost change against the applied step, as the editor figures it", async () => {
    const w = direct('board-step-cost');
    const office = officeRead(w);
    const { container, command } = await board(w);
    const popover = await open(container, 'policy:globalScouting');
    // The applied step states nothing.
    expect(preview(popover)).toBeNull();
    await draftStep(popover, 2);
    const statement = preview(popover)!;
    expect(statement.textContent).toContain(POLICY_INFO.globalScouting.levels[2]!.summary);
    // The editor shows each step's spend over the lowest and that spend's share of next round.
    const costs = office.policyCosts.globalScouting;
    const extra = (level: 1 | 3) => BigInt(costs[level]!.annual) - BigInt(costs[1]!.annual);
    const round = w.round >= 46 ? 0 : w.round + 1;
    const annual = extra(3) - extra(1);
    const perRound =
      BigInt(roundShare(extra(3).toString(), round)) -
      BigInt(roundShare(extra(1).toString(), round));
    expect(annual).toBeGreaterThan(0n);
    expect(costRows(popover)).toEqual([
      { label: '이 항목 연간 투자', ...signedAmount(w, annual) },
      { label: '다음 라운드 지출', ...signedAmount(w, perRound) },
    ]);
    // Drafting back to the applied step states no change; drafting sends nothing.
    await draftStep(popover, 0);
    expect(preview(popover)).toBeNull();
    expect(command).not.toHaveBeenCalled();
  });

  it('states 선수단 투자 by its running costs and effects, with no per-round share', async () => {
    const w = direct('board-step-support');
    const office = officeRead(w);
    const { container } = await board(w);
    const popover = await open(container, 'policy:support');
    await draftStep(popover, 1);
    const costs = office.policyCosts.support;
    expect(costRows(popover)).toEqual([
      {
        label: '연간 운영비',
        ...signedAmount(w, BigInt(costs[2]!.expenses) - BigInt(costs[3]!.expenses)),
      },
    ]);
    // Its editor lists the step's effects instead of words.
    const facts = [...preview(popover)!.querySelectorAll('dl:not([data-testid]) dt')].map(
      (item) => item.textContent,
    );
    expect(facts).toEqual(['협상 호감', '선수 성장', '추가 피로 회복']);
    expect(preview(popover)!.textContent).toContain('×0.9');
    expect(preview(popover)!.textContent).toContain('−1');
  });

  it('states words alone where the editor shows no cost', async () => {
    const w = direct('board-step-words');
    const { container } = await board(w);
    for (const [id, index, words] of [
      ['policy:recruitment', 0, POLICY_INFO.recruitment.levels[0]!.summary],
      ['policy:tour', 1, POLICY_INFO.tour.levels[1]!.summary],
      [
        'direction:debut',
        0,
        DIRECTION_INFO.debut.options.find(({ id }) => id === 'early')!.summary,
      ],
      ['ticket', 0, TICKET_LEVELS[0]!.summary],
      ['request:recruitment', 4, decisionGuide('recruitment', 5)],
    ] as const) {
      const popover = await open(container, id);
      await draftStep(popover, index);
      expect(preview(popover)!.textContent).toContain(words);
      expect(popover.querySelector('[data-testid="board-step-cost"]')).toBeNull();
      await act(async () => row(container, id).querySelector('button')!.click());
    }
  });

  it("states a delegated request by its person's answer, as the request editor does", async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-change' });
    const plan = officeRead(w).delegation.recruitment.previews[3]!;
    const { container, command } = await board(w);
    const popover = await open(container, 'request:recruitment');
    await draftStep(popover, 3);
    expect(preview(popover)!.textContent).toBe(responseLine(plan));
    expect(popover.querySelector('[data-testid="board-step-cost"]')).toBeNull();
    expect(command).not.toHaveBeenCalled();
  });

  it("states a build card's localized effects while its choice is being sent", async () => {
    const w = direct('board-step-build');
    const game = await board(w);
    const locale = createLoadedLocale(
      validateRegistry(registryData, 'locale'),
      french as LocalePack,
      korean as LocalePack,
    );
    await act(async () => {
      setTextLocale(locale);
      setLocaleFormatters(locale.formatters);
    });
    const popover = await open(game.container, 'build:market');
    expect(preview(popover)).toBeNull();
    const release = holding(game);
    // 셀링 클럽: a choice is sent as it is pressed; its words state it while the reply is pending.
    await act(async () =>
      popover.querySelectorAll<HTMLButtonElement>('[role="radio"]')[1]!.click(),
    );
    expect(game.command).toHaveBeenCalledExactlyOnceWith(
      { type: 'club-build', slot: 'market', choice: 'selling' },
      { background: true, quiet: true },
    );
    const words = [...preview(popover)!.querySelectorAll('p')].map((line) => line.textContent);
    const label = (id: keyof typeof french.messages) => french.messages[id];
    expect(words[0]).toBe(
      [
        `${label('copy.ClubSettingControl.9584df4fe3')} ×3,2`,
        `${label('copy.ClubSettingControl.6463471d45')} ×1,25`,
        `${label('copy.ClubSettingControl.6a3eb5782b')} −2`,
      ].join(' · '),
    );
    expect(words[1]).toContain('110 %');
    expect(preview(popover)!.textContent).not.toMatch(/[가-힣]/);
    await release();
    expect(result(popover).textContent).toMatch(/^Appliqué · Standard → /);
    expect(preview(popover)).toBeNull();
  });

  it('keeps the result when the choice already applied is pressed again', async () => {
    const w = direct('board-step-build-again');
    const { container, command } = await board(w);
    const popover = await open(container, 'build:market');
    const choice = () => popover.querySelectorAll<HTMLButtonElement>('[role="radio"]')[1]!;
    await act(async () => choice().click());
    const stated = result(popover).textContent;
    expect(stated).toMatch(/^적용됨 · 표준 → /);
    await act(async () => choice().click());
    expect(command).toHaveBeenCalledTimes(1);
    expect(result(popover).textContent).toBe(stated);
  });
});

describe('a board change states what it moved (→WEB-116)', () => {
  it('sends one command when the slider settles and states the old and new value alone', async () => {
    const w = direct('board-step-plain');
    const { container, command } = await board(w);
    const popover = await open(container, 'policy:globalScouting');
    await settle(popover, 2);
    expect(command).toHaveBeenCalledExactlyOnceWith(
      { type: 'club-policy', key: 'globalScouting', level: 3 },
      { background: true, quiet: true },
    );
    const levels = POLICY_INFO.globalScouting.levels;
    expect(result(popover).textContent).toBe(`적용됨 · ${levels[0]!.name} → ${levels[2]!.name}`);
    expect(result(popover).querySelector('ul')).toBeNull();
    // No apply button: the popover's only control is the slider.
    expect(popover.querySelectorAll('button')).toHaveLength(0);
    // The applied step states no change; drafting another step replaces the result.
    expect(preview(popover)).toBeNull();
    await draftStep(popover, 1);
    expect(result(popover).textContent).toBe('');
    // Settling back where it is sends nothing and states nothing.
    await settle(popover, 2);
    expect(command).toHaveBeenCalledTimes(1);
    expect(result(popover).textContent).toBe('');
  });

  it('names both rows a delegated 단장 re-plans after a request', async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-change' });
    const { container, command } = await board(w);
    const popover = await open(container, 'request:recruitment');
    await settle(popover, 3);
    expect(command).toHaveBeenCalledExactlyOnceWith(
      { type: 'delegation-request', responsibility: 'recruitment', level: 4 },
      { background: true, quiet: true },
    );
    expect(result(popover).querySelector('p')!.textContent).toBe('적용됨 · 적당히 → 넉넉히');
    expect([...result(popover).querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      '영입 기조 · 균형 → 경험 위주',
      '단장·감독 지원 · 균형 → 감독 우선',
    ]);
    // The rows themselves read the new values on the board.
    expect(row(container, 'policy:recruitment').textContent).toContain('4');
    // Closing the popover ends the result; it opens again without one.
    await act(async () => row(container, 'request:recruitment').querySelector('button')!.click());
    const again = await open(container, 'request:recruitment');
    expect(result(again).textContent).toBe('');
  });

  it('takes delegated work back first on confirmation, and states nothing on cancel', async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-take-back' });
    operate(w, { type: 'settings', settings: { ...settingsOf(w), mode: 'manual' } });
    const { container, command } = await board(w);
    const popover = await open(container, 'policy:academy');
    const dialog = () => document.querySelector<HTMLElement>('[aria-modal="true"]');
    await settle(popover, 2);
    expect(dialog()!.getAttribute('aria-label')).toBe('위임을 풀고 직접 정할까요?');
    await act(async () => dialog()!.querySelector('button')!.click());
    expect(command).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
    expect(preview(popover)).toBeNull();
    expect(result(popover).textContent).toBe('');

    await settle(popover, 2);
    const confirm = [...dialog()!.querySelectorAll('button')].find(
      (button) => button.textContent === '위임 풀고 바꾸기',
    )!;
    await act(async () => confirm.click());
    expect(command.mock.calls.map(([sent]) => sent.type)).toEqual(['settings', 'club-policy']);
    const levels = POLICY_INFO.academy.levels;
    expect(result(popover).querySelector('p')!.textContent).toBe(
      `적용됨 · ${levels[0]!.name} → ${levels[2]!.name}`,
    );
    // The work is the owner's now: the row no longer names who sets it.
    expect(popover.textContent).not.toContain('위임 중');
  });

  it('names manual mode in automatic mode and changes nothing', async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-automatic' });
    const { container, command } = await board(w);
    const popover = await open(container, 'policy:academy');
    await settle(popover, 3);
    expect(document.querySelector('[data-testid="take-back-automatic"]')).not.toBeNull();
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[aria-modal="true"] button')!.click(),
    );
    expect(command).not.toHaveBeenCalled();
    expect(result(popover).textContent).toBe('');
  });

  it('states the refusal and no result when a change fails', async () => {
    const w = direct('board-step-refused');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    game.refuseNext();
    await settle(popover, 1);
    expect(game.command).toHaveBeenCalledTimes(1);
    expect(popover.querySelector('[role="alert"]')!.textContent).toBe('거절된 변경');
    expect(result(popover).textContent).toBe('');
  });

  it('reveals an appended error after a refusal', async () => {
    const game = await board(direct('board-error-reveal'));
    const popover = await open(game.container, 'policy:globalScouting');
    const reveal = vi.fn();
    popover.scrollIntoView = reveal;
    game.refuseNext();
    await settle(popover, 1);
    expect(popover.querySelector('[role="alert"]')).not.toBeNull();
    expect(reveal).toHaveBeenCalled();
  });

  it('fits the opening popover after its animation and waits for an active drag to release', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const game = await board(direct('board-animation-reveal'));
    const popover = await open(game.container, 'policy:globalScouting');
    const reveal = vi.fn();
    popover.scrollIntoView = reveal;
    const slider = popover.querySelector('input')!;
    const animationEnd = () => new Event('animationend', { bubbles: true });

    await act(async () => slider.dispatchEvent(animationEnd()));
    expect(reveal).not.toHaveBeenCalled();
    await act(async () => popover.dispatchEvent(animationEnd()));
    expect(reveal).toHaveBeenCalledWith({ block: 'nearest' });
    reveal.mockClear();

    await act(async () => slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await act(async () => popover.dispatchEvent(animationEnd()));
    expect(reveal).not.toHaveBeenCalled();
    await act(async () => document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
    expect(reveal).toHaveBeenCalledTimes(1);
  });

  it('states one result from the first step to the last when steps queue behind a send', async () => {
    const w = direct('board-step-queue');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    expect(game.command).toHaveBeenCalledTimes(1);
    expect(result(popover).textContent).toBe('');
    await release();
    expect(game.command.mock.calls.map(([sent]) => sent)).toEqual([
      { type: 'club-policy', key: 'globalScouting', level: 2 },
      { type: 'club-policy', key: 'globalScouting', level: 3 },
    ]);
    const levels = POLICY_INFO.globalScouting.levels;
    expect(result(popover).textContent).toBe(`적용됨 · ${levels[0]!.name} → ${levels[2]!.name}`);
  });

  it("names only what the edit's own commands moved, not another publication between them", async () => {
    const w = direct('board-step-between');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    // Another publication in the same career lands while the edit is out: 해외 투어 moves.
    const other = structuredClone(gameStore.getState().view!.world);
    operate(other, { type: 'club-policy', key: 'tour', level: 2 });
    await act(async () => publish(other));
    await release();
    expect(game.command).toHaveBeenCalledTimes(2);
    const levels = POLICY_INFO.globalScouting.levels;
    expect(result(popover).textContent).toBe(`적용됨 · ${levels[0]!.name} → ${levels[2]!.name}`);
    expect(result(popover).querySelector('ul')).toBeNull();
  });

  it('keeps a newer step the owner holds when the earlier one is applied', async () => {
    const w = direct('board-step-held');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const input = () => popover.querySelector<HTMLInputElement>('input[type="range"]')!;
    const release = holding(game);
    await settle(popover, 1);
    // Dragging on toward step 3 while step 2's reply is out; step 2 applies before the release.
    await draftStep(popover, 2);
    await release();
    expect(row(game.container, 'policy:globalScouting').textContent).toContain('2');
    expect(input().value).toBe('2');
    expect(preview(popover)!.textContent).toContain(POLICY_INFO.globalScouting.levels[2]!.summary);
    expect(result(popover).textContent).toBe('');
    // Releasing settles the held step, not the applied one again.
    await act(async () => {
      input().dispatchEvent(new Event('change'));
    });
    expect(game.command.mock.calls.map(([sent]) => sent)).toEqual([
      { type: 'club-policy', key: 'globalScouting', level: 2 },
      { type: 'club-policy', key: 'globalScouting', level: 3 },
    ]);
    const levels = POLICY_INFO.globalScouting.levels;
    expect(result(popover).textContent).toBe(`적용됨 · ${levels[1]!.name} → ${levels[2]!.name}`);
  });

  it('keeps a newer held draft even when an earlier reply has that value', async () => {
    const game = await board(direct('board-held-same-as-first'));
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await draftStep(popover, 1);
    await release();
    expect(game.command).toHaveBeenCalledTimes(2);
    expect(popover.querySelector<HTMLInputElement>('input[type="range"]')!.value).toBe('1');
    expect(preview(popover)!.textContent).toContain(POLICY_INFO.globalScouting.levels[1]!.summary);
    expect(result(popover).textContent).toBe('');
  });

  it('drops a legacy ticket draft when its custom option disappears', async () => {
    const w = direct('board-custom-ticket');
    w.ticket = 0.071;
    const game = await board(w);
    const popover = await open(game.container, 'ticket');
    const release = holding(game);
    await settle(popover, 2);
    await draftStep(popover, 0);
    await release();
    const input = popover.querySelector<HTMLInputElement>('input[type="range"]')!;
    expect(input.value).toBe('1');
    expect(preview(popover)).toBeNull();
    await act(async () => input.dispatchEvent(new Event('change')));
    expect(game.command).toHaveBeenCalledTimes(1);
  });

  it('formats policy summary numbers in Arabic in the board preview', async () => {
    const registry = validateRegistry(registryData, 'locale');
    const locale = createLoadedLocale(registry, arabic as LocalePack, korean as LocalePack);
    setTextLocale(locale);
    setLocaleFormatters(locale.formatters);
    const game = await board(direct('board-arabic-summary'));
    const popover = await open(game.container, 'policy:globalMarketing');
    await draftStep(popover, 1);
    expect(preview(popover)!.textContent).toContain('٠٫٤');
    expect(preview(popover)!.textContent).toContain('٢٠');
  });

  it("states the request's values when it ends where it began but its 단장's plan stays moved", async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-change' });
    const game = await board(w);
    const popover = await open(game.container, 'request:recruitment');
    const release = holding(game);
    await settle(popover, 3);
    await settle(popover, 2);
    await release();
    expect(game.command).toHaveBeenCalledTimes(2);
    expect(result(popover).querySelector('p')!.textContent).toBe('적용됨 · 적당히 → 적당히');
    expect(result(popover).querySelectorAll('li').length).toBeGreaterThan(0);
  });
});

describe('an edit ends with its popover, page, world and stopped clock (→WEB-97/116)', () => {
  it('sends no queued step after the popover closes mid-send', async () => {
    const w = direct('board-end-close');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await act(async () =>
      row(game.container, 'policy:globalScouting').querySelector('button')!.click(),
    );
    await release();
    // The command already sent settles; the queued one is not sent.
    expect(game.command.mock.calls.map(([sent]) => sent)).toEqual([
      { type: 'club-policy', key: 'globalScouting', level: 2 },
    ]);
    const again = await open(game.container, 'policy:globalScouting');
    expect(result(again).textContent).toBe('');
  });

  it('drops queued steps as soon as navigation leaves the still-mounted board', async () => {
    const game = await board(direct('board-route-leave'));
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await act(async () => {
      history.pushState(null, '', '/team');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await release();
    expect(game.command).toHaveBeenCalledTimes(1);
  });

  it('sends no queued step after the board unmounts mid-send', async () => {
    const w = direct('board-end-leave');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await act(async () => root!.unmount());
    root = undefined;
    await release();
    expect(game.command).toHaveBeenCalledTimes(1);
  });

  it('sends no dial change when the popover closes while its work is being taken back', async () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-end-take-back' });
    operate(w, { type: 'settings', settings: { ...settingsOf(w), mode: 'manual' } });
    const game = await board(w);
    const popover = await open(game.container, 'policy:academy');
    await settle(popover, 2);
    const release = holding(game);
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>('[aria-modal="true"] button'),
    ].find((button) => button.textContent === '위임 풀고 바꾸기')!;
    await act(async () => confirm.click());
    expect(game.command.mock.calls.map(([sent]) => sent.type)).toEqual(['settings']);
    await act(async () => row(game.container, 'policy:academy').querySelector('button')!.click());
    await release();
    expect(game.command.mock.calls.map(([sent]) => sent.type)).toEqual(['settings']);
  });

  it('sends no queued step after another career is published mid-send', async () => {
    const w = direct('board-end-world');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await act(async () => publish(direct('board-end-next-career')));
    await release();
    expect(game.command).toHaveBeenCalledTimes(1);
    expect(result(popover).textContent).toBe('');
  });

  it('sends no queued step after the clock starts mid-send', async () => {
    const w = direct('board-end-clock');
    const game = await board(w);
    const popover = await open(game.container, 'policy:globalScouting');
    const release = holding(game);
    await settle(popover, 1);
    await settle(popover, 2);
    await act(async () => publish(gameStore.getState().view!.world, true));
    await release();
    expect(game.command).toHaveBeenCalledTimes(1);
    expect(result(popover).textContent).toBe('');
  });
});

describe('the clock and the world own what a popover states (→WEB-119)', () => {
  it('dims the drafted step while the clock runs, computes no preview and drops the result', async () => {
    const w = direct('board-step-running');
    const { container } = await board(w);
    const popover = await open(container, 'policy:globalScouting');
    await settle(popover, 1);
    expect(result(popover).textContent).not.toBe('');
    await draftStep(popover, 2);
    expect(preview(popover)).not.toBeNull();
    const world = gameStore.getState().view!.world;
    await act(async () => publish(world, true));
    expect(result(popover).textContent).toBe('');
    // The drafted step stays on the disabled slider; its statement dims with WEB-119's reason.
    expect(popover.querySelector<HTMLInputElement>('input[type="range"]')!.disabled).toBe(true);
    expect(preview(popover)).toBeNull();
    const dimmed = popover.querySelector<HTMLElement>('[data-running]')!;
    expect(dimmed.querySelector<HTMLElement>('[role="status"]')!.hidden).toBe(false);
    // Once the clock stops and the office is read again, the statement returns.
    await act(async () => publish(world));
    expect(preview(popover)).not.toBeNull();
  });

  it('drops the result and the draft when another world is published', async () => {
    const w = direct('board-step-world');
    const { container } = await board(w);
    const popover = await open(container, 'policy:globalScouting');
    await settle(popover, 1);
    expect(result(popover).textContent).not.toBe('');
    const other = direct('board-step-other');
    await act(async () => publish(other));
    expect(result(popover).textContent).toBe('');
    expect(preview(popover)).toBeNull();
  });
});
