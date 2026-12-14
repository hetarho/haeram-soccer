// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { ClubGoal } from '../../../../../../packages/engine/src/goals';
import { defaultSettings } from '../../../../../../packages/engine/src/responsibilities';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import korean from '../../../../public/presentation/locales/ko-KR.json';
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
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  gameStore.setState(initialClientState, true);
  publish(goals(false, false));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.setState(initialClientState, true);
});

it('marks a milestone that lands while the guide is open, in the same instance (→WEB-16)', async () => {
  const props = { onNews: vi.fn(), onClose: vi.fn() };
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
