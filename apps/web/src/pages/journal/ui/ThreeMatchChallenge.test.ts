// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import type { Fixture, MatchPlayback } from '../../../../../../packages/contracts/src/types';
import { facts } from '../../../../../../tests/fixtures/read-facts';
import type { GameClient } from '../../../runtime/client';
import type { ProjectedWorld, View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useMatchView } from '../../../runtime/matchView';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { currentTextLocale, setTextLocale } from '../../../presentation/text';
import { createLoadedLocale } from '../../../presentation/locale';
import type { LocalePack } from '../../../presentation/contracts';
import { validateRegistry } from '../../../presentation/registry';
import { setLocaleFormatters } from '../../../presentation/format';
import registryData from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';

import { FixtureNotebook } from './FixtureNotebook';

vi.mock('../../../presentation/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../presentation/react')>()),
  useLocale: () => currentTextLocale(),
}));
function setPack(pack: LocalePack) {
  const locale = createLoadedLocale(
    validateRegistry(registryData, 'locale'),
    pack,
    korean as LocalePack,
  );
  setTextLocale(locale);
  setLocaleFormatters(locale.formatters);
}

const fixture = (round: number, kind: Fixture['kind'] = 'league'): Fixture => ({
  id: kind + round,
  year: 1930,
  round,
  kind,
  country: 'ENG',
  groupKey: 'ENG:0:0',
  home: round === 2 ? 'rival2' : 'own',
  away: round === 2 ? 'own' : 'rival' + round,
});
const fixtures = [
  fixture(2),
  fixture(1, 'cup'),
  fixture(3),
  fixture(1),
  fixture(4),
  fixture(5),
  fixture(6),
];
function world(): ProjectedWorld {
  const w = facts();
  return {
    ...w,
    id: 'three-games',
    clubs: [
      w.clubs[0]!,
      ...Array.from({ length: 6 }, (_, i) => ({
        ...w.clubs[1]!,
        id: 'rival' + (i + 1),
        name: 'Club ' + (i + 1),
      })),
    ],
    fixtures,
    europe: [],
    cups: [],
  } as ProjectedWorld;
}

let root: Root, container: HTMLDivElement;
const client = { archive: vi.fn(), command: vi.fn() };
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  setPack(korean as LocalePack);
  gameStore.setState({ ...initialClientState, busy: false, processing: false }, true);
  useTaskMemory.getState().activate('reset');
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.setState(initialClientState, true);
  useMatchView.getState().set({ matchId: undefined, finished: false });
  useTaskMemory.getState().activate('reset');
  setTextLocale();
  setLocaleFormatters();
  vi.unstubAllGlobals();
});

async function render(w: ProjectedWorld) {
  await act(async () => {
    useTaskMemory.getState().activate(w.id);
    gameStore.setState({ view: { world: w } as View });
    root.render(createElement(FixtureNotebook, { w, client: client as unknown as GameClient }));
  });
}
const challenge = () => container.querySelector('[aria-label="리그 3경기 승점 도전"]');
const button = (label: string) =>
  [...challenge()!.querySelectorAll('button')].find((b) => b.textContent === label)!;
async function click(element: HTMLElement) {
  await act(async () => element.click());
}
async function start(w: ProjectedWorld, target = '5점 이상') {
  await render(w);
  expect(challenge()).not.toBeNull();
  const setup = challenge()!.querySelector('details')!;
  expect(setup.open).toBe(false);
  await click(setup.querySelector('summary')!);
  expect(button('도전 시작').disabled).toBe(true);
  await click(button(target));
  expect(button(target).getAttribute('aria-pressed')).toBe('true');
  await click(button('도전 시작'));
  expect(document.activeElement).toBe(challenge()!.querySelector('h3'));
}

function scores(...results: [number, number][]): ProjectedWorld {
  return {
    ...world(),
    fixtures: fixtures.map((f) => {
      const score = f.kind === 'league' && results[f.round - 1];
      return score ? { ...f, score: { home: score[0], away: score[1] } } : f;
    }),
  };
}

const tally = () => challenge()!.querySelector('[role="status"]')!.textContent!;

it('pins the next three opponents until the final result and offers a voluntary next challenge', async () => {
  const w = world();
  await start(w);
  expect(tally()).toContain('승점 0점 · 목표 5점');
  expect(tally()).toContain('더 필요한 승점 5점 · 남은 경기에서 최대 9점');
  expect([...challenge()!.querySelectorAll('li')].map((row) => row.textContent)).toEqual([
    '홈Club 1',
    '원정Club 2',
    '홈Club 3',
  ]);
  expect(challenge()!.querySelectorAll('[data-ui="link"]')).toHaveLength(3);
  expect(container.querySelectorAll('[data-testid="fixture-card"]')).toHaveLength(7);
  await render(scores([1, 1], [0, 2]));
  expect(tally()).toContain('승점 4점 · 목표 5점');
  expect(container.querySelectorAll('[data-testid="fixture-card"]')).toHaveLength(7);
  expect(
    [...container.querySelectorAll('[data-testid="fixture-card"] button')].filter(
      (b) => b.textContent === '이 경기 분석 보기',
    ),
  ).toHaveLength(2);
  expect(tally()).toContain('마지막 경기에서 비기기만 해도 성공이에요!');
  expect(challenge()!.querySelectorAll('li')[1]!.textContent).toContain('승2–0');
  expect(challenge()!.querySelector('details')).toBeNull();
  await act(async () => root.render(null));
  await render(scores([1, 1], [0, 2], [0, 0]));
  expect(tally()).toContain('승점 5점 · 목표 5점');
  expect(tally()).toContain('도전 성공!');
  expect(challenge()!.querySelector('summary')!.textContent).toBe('다음 도전 열기');
  await start(scores([1, 1], [0, 2], [0, 0]), '7점 이상');
  expect(tally()).toContain('승점 0점 · 목표 7점');
  expect(challenge()!.querySelector('li')!.textContent).toContain('Club 4');
  expect(client.archive).not.toHaveBeenCalled();
  expect(client.command).not.toHaveBeenCalled();
});

it('uses the same challenge when filtering the notebook to away games and switching languages', async () => {
  await start(world());
  // happy-dom does not implement popover positioning. Keep Select's keyboard handling.
  if (!HTMLDivElement.prototype.showPopover) {
    Object.defineProperty(HTMLDivElement.prototype, 'showPopover', {
      value: () => {},
      configurable: true,
    });
    onTestFinished(() => {
      Reflect.deleteProperty(HTMLDivElement.prototype, 'showPopover');
    });
  }
  const venue = container.querySelector('[role="combobox"][aria-label="일정 홈 원정"]')!;
  for (const key of ['End', 'Enter']) {
    await act(async () => {
      venue.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
  }
  expect(container.querySelectorAll('[data-testid="fixture-card"]')).toHaveLength(1);
  await render(scores([2, 0]));
  expect(tally()).toContain('승점 3점 · 목표 5점');
  expect(challenge()!.querySelectorAll('li')).toHaveLength(3);
  await act(async () => setPack(english as LocalePack));
  expect(container.textContent).toContain('3-match league challenge');
  expect(container.textContent).toContain('Points 3 · Target 5');
});

it('keeps the last fixture even after a goal is secured or unreachable', async () => {
  await start(world(), '3점 이상');
  await render(scores([1, 0]));
  expect(tally()).toContain('목표 달성 확정!');
  expect(challenge()!.querySelector('details')).toBeNull();
  await render(scores([1, 0], [0, 1], [4, 0]));
  expect(tally()).toContain('승점 9점 · 목표 3점');
  expect(tally()).toContain('도전 성공!');
});

it('asks for wins when a draw would be insufficient and waits for a final loss before a restart', async () => {
  await start(world(), '7점 이상');
  await render(scores([0, 0]));
  expect(tally()).toContain('남은 경기에서 모두 이겨야 해요.');
  await render(scores([0, 0], [1, 1]));
  expect(tally()).toContain('남은 경기를 모두 이겨도 목표에 닿지 못해요.');
  expect(challenge()!.querySelector('details')).toBeNull();
  await render(scores([0, 0], [1, 1], [0, 1]));
  expect(tally()).toContain('승점 2점 · 목표 7점');
  expect(tally()).toContain('도전 종료.');
});

it('blocks confirmation during processing and while an existing watch is unresolved', async () => {
  await render(world());
  await click(challenge()!.querySelector('summary')!);
  await click(button('5점 이상'));
  for (const lock of [
    { clockRunning: true },
    { processing: true },
    { pendingActions: 1 },
    { busy: true },
  ]) {
    await act(async () =>
      gameStore.setState({ ...initialClientState, processing: false, busy: false, ...lock }, true),
    );
    expect(button('도전 시작').disabled).toBe(true);
    await click(button('도전 시작'));
    expect(challenge()!.querySelector('progress')).toBeNull();
  }
  await act(async () => {
    gameStore.setState(
      {
        ...initialClientState,
        busy: false,
        processing: false,
        playback: { record: { id: 'observed' } } as MatchPlayback,
      },
      true,
    );
    useMatchView.getState().set({ matchId: 'observed', finished: false });
  });
  expect(challenge()).toBeNull();
});

it('withholds the final verdict and next invitation until this exact presentation ends', async () => {
  await start(world());
  await render(scores([0, 0], [0, 2]));
  await act(async () => {
    gameStore.setState({ playback: { record: { id: 'league3' } } as MatchPlayback });
    useMatchView.getState().set({ matchId: 'previous', finished: true });
  });
  await render(scores([0, 0], [0, 2], [8, 0]));
  const hidden = () => {
    expect(challenge()!.textContent).toContain('관전이 끝나면');
    expect(challenge()!.textContent).not.toMatch(/8–0|7점|성공|다음 도전/);
    expect(challenge()!.querySelector('progress,button,summary,[role="status"]')).toBeNull();
  };
  hidden();
  await act(async () => useMatchView.getState().set({ matchId: 'league3', finished: false }));
  hidden();
  await act(async () => useMatchView.getState().set({ matchId: 'league3', finished: true }));
  expect(tally()).toContain('승점 7점 · 목표 5점');
  expect(tally()).toContain('도전 성공!');
});

it('explains invalidation when a pinned game disappears and allows a fresh confirmation', async () => {
  await start(world());
  const changed = { ...world(), fixtures: fixtures.filter((f) => f.id !== 'league2') };
  await render(changed);
  expect(tally()).toContain('무효');
  expect(challenge()!.querySelector('progress')).toBeNull();
  await start(changed, '3점 이상');
  expect(tally()).toContain('승점 0점 · 목표 3점');
  expect(challenge()!.querySelectorAll('li')[2]!.textContent).toContain('Club 4');
});

it('leaves a short calendar alone and discards an old challenge on a season or world change', async () => {
  const w = world();
  await render({ ...w, fixtures: w.fixtures.filter((f) => f.round <= 2) });
  expect(challenge()).toBeNull();
  await start(w);
  const next = {
    ...w,
    year: w.year + 1,
    fixtures: fixtures.map((f) => ({ ...f, year: f.year + 1 })),
  };
  await render(next);
  expect(challenge()!.querySelector('progress')).toBeNull();
  await start(next);
  await render({ ...next, id: 'another' });
  expect(challenge()!.querySelector('progress')).toBeNull();
});

it('requires a new choice if the calendar advances before confirmation', async () => {
  await render(world());
  await click(challenge()!.querySelector('summary')!);
  await click(button('7점 이상'));
  expect(button('도전 시작').disabled).toBe(false);
  await render(scores([1, 0]));
  expect(button('도전 시작').disabled).toBe(true);
  expect(challenge()!.querySelector('li')!.textContent).toContain('Club 2');
});
