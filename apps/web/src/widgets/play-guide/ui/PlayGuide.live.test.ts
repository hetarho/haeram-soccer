// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { ClubGoal } from '../../../../../../packages/engine/src/goals';
import { defaultSettings } from '../../../../../../packages/engine/src/responsibilities';
import type { GameClient } from '../../../runtime/client';
import { ProgressionController } from '../../../runtime/progression';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useNavigation } from '../../../shared/routing/state';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import { guideNavigation } from '../lib/navigation';
import { PlayGuide } from './PlayGuide';

vi.mock('../../../presentation/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../presentation/react')>()),
  useLocale: () => ({
    t: (key: string) => korean.messages[key as keyof typeof korean.messages] ?? key,
  }),
}));
// The dialog frame is the shared one; this unit reads the open guide inside it.
vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => createElement('section', null, children),
}));

const goals = (debut: boolean, growth: boolean) =>
  [
    { id: 'debut', done: debut },
    { id: 'player-growth', done: growth },
  ] as ClubGoal[];
const publish = (milestones: ClubGoal[]) =>
  gameStore.setState({
    view: {
      world: { settings: defaultSettings() } as World,
      milestones: { goals: milestones },
    } as unknown as View,
  });
/** A client that records what the guide might send; it holds no game. */
const fakeClient = () =>
  ({
    command: vi.fn(async () => undefined),
    cancel: vi.fn(),
    saveSoon: vi.fn(),
    reveal: vi.fn(() => 0),
    refreshStoppedReads: vi.fn(async () => {}),
    setClockRunning: vi.fn(),
    setWatching: vi.fn(),
  }) as unknown as GameClient & Record<'command' | 'setWatching', ReturnType<typeof vi.fn>>;
let root: Root, container: HTMLDivElement, controller: ProgressionController;
let client: ReturnType<typeof fakeClient>;
beforeEach(() => {
  gameStore.setState(initialClientState, true);
  publish(goals(false, false));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  client = fakeClient();
  controller = new ProgressionController(client);
});
afterEach(async () => {
  await act(async () => root.unmount());
  controller.dispose();
  container.remove();
  gameStore.setState(initialClientState, true);
});

it('marks a milestone that lands while the guide is open, in the same instance (→WEB-16)', async () => {
  const props = { controller, destinations: guideNavigation(vi.fn()), onClose: vi.fn() };
  await act(async () => root.render(createElement(PlayGuide, props)));
  const marked = () =>
    [...container.querySelectorAll('li')].map((step) => step.textContent!.includes('완료 ✓'));
  const list = container.querySelector('ol');
  expect(marked()).toEqual([false, false, false, false, false]);
  await act(async () => publish(goals(true, false)));
  expect(marked()).toEqual([false, false, true, false, false]);
  await act(async () => publish(goals(true, true)));
  expect(marked()).toEqual([false, false, true, false, true]);
  // The same open guide, its props untouched: nothing remounted it.
  expect(container.querySelector('ol')).toBe(list);
  expect(props.onClose).not.toHaveBeenCalled();
});

it('only reads while a match is watched: no action moves the route, ends the watch or resumes play (→WEB-16/18)', async () => {
  // The owner watches from the match-eve report: the match page is shown and the clock is held.
  await act(async () => useNavigation.getState().setPage('match'));
  await act(async () => controller.setWatching(true));
  const address = location.pathname + location.search;
  // The shell's wiring: the game's own navigation, 알림·뉴스 through the host.
  const onNews = vi.fn();
  const props = { controller, destinations: guideNavigation(onNews), onClose: vi.fn() };
  await act(async () => root.render(createElement(PlayGuide, props)));
  const buttons = () => [...container.querySelectorAll<HTMLButtonElement>('li button')];
  expect(buttons()).toHaveLength(5);
  expect(buttons().every((button) => button.disabled)).toBe(true);
  for (const button of buttons()) await act(async () => button.click());
  expect(useNavigation.getState().page).toBe('match');
  expect(location.pathname + location.search).toBe(address);
  expect(controller.store.getState()).toMatchObject({ watching: true, running: false });
  expect(client.command).not.toHaveBeenCalled();
  expect(client.setWatching).not.toHaveBeenCalledWith(false);
  expect(onNews).not.toHaveBeenCalled();
  expect(props.onClose).not.toHaveBeenCalled();
  // The watch ends: the same open guide's actions work again.
  await act(async () => controller.setWatching(false));
  expect(buttons().some((button) => button.disabled)).toBe(false);
  await act(async () => buttons()[2].click());
  expect(props.onClose).toHaveBeenCalledOnce();
  expect(useNavigation.getState().page).toBe('dashboard');
  expect(client.command).not.toHaveBeenCalled();
});
