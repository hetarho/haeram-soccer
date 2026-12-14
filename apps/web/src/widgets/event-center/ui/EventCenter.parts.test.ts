// @vitest-environment happy-dom
import { act, createElement, Fragment, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { MatchPlayback, World } from '../../../../../../packages/contracts/src/types';
import { defaultSettings } from '../../../../../../packages/engine/src/responsibilities';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController, ProgressionState } from '../../../runtime/progression';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useNavigation } from '../../../shared/routing/state';
import { useEventDialog } from '../model/dialog';
import { EventCenter } from './EventCenter';

const watch = vi.hoisted(() => ({ resume: undefined as MatchPlayback | undefined }));
vi.mock('../../../runtime/matchView', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../runtime/matchView')>()),
  useUnfinishedPlayback: () => watch.resume,
}));
// The shared frame: a dialog this unit can dismiss as the owner does.
vi.mock('../../../shared/ui/Dialog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../shared/ui/Dialog')>()),
  Dialog: ({ children, onClose }: { children: ReactNode; onClose: () => void }) =>
    createElement(
      'section',
      { role: 'dialog' },
      children,
      createElement('button', { 'data-close': '', onClick: onClose }),
    ),
}));
// The unfinished observation's card is its own unit; here it only marks the resume dialog.
vi.mock('./MatchReportCard', () => ({
  MatchReportCard: ({ children }: { children: ReactNode }) =>
    createElement('article', { 'data-resume': '' }, children),
}));

/** Our club on a day whose window-opening report is unread, with an observation unfinished. */
const world = () =>
  ({
    id: 'parts',
    seed: 'parts',
    year: 1950,
    round: 0,
    playerClub: 'own',
    clubs: [{ id: 'own', name: 'Our Club', country: 'ENG', color: '#225588' }],
    fixtures: [],
    europe: [],
    cups: [],
    ownMatches: [],
    calendar: { day: 3 },
    settings: {
      ...defaultSettings(),
      observations: { ...defaultSettings().observations, windowOpen: true },
    },
    inbox: [
      {
        id: 'window',
        kind: 'window-open',
        year: 1950,
        day: 3,
        title: '여름 이적시장 개장',
        detail: '',
        attention: true,
      },
    ],
  }) as unknown as World;

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  watch.resume = { record: { id: 'observed' } } as MatchPlayback;
  gameStore.setState(
    { ...initialClientState, busy: false, processing: false, view: { world: world() } as View },
    true,
  );
  useNavigation.setState({ page: 'dashboard' });
  useEventDialog.setState({ opened: undefined });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.setState(initialClientState, true);
  useEventDialog.setState({ opened: undefined });
});

it('gives the hub its one inline card back when the shell’s resume dialog is dismissed (→WEB-11)', async () => {
  const store = createStore<ProgressionState>(
    () => ({ running: false, eventRequest: 0 }) as ProgressionState,
  );
  const controller = { store } as unknown as ProgressionController;
  const client = {} as GameClient;
  // Home's two places: the shell keeps the dialogs, the hub the inline card under its line.
  await act(async () =>
    root.render(
      createElement(
        Fragment,
        null,
        createElement(EventCenter, { client, controller, part: 'dialogs' }),
        createElement(
          'main',
          null,
          createElement(EventCenter, { client, controller, part: 'card' }),
        ),
      ),
    ),
  );
  const cards = () => container.querySelectorAll('main [data-testid="event-group"]');
  const dialogs = () => container.querySelectorAll('[role="dialog"]');
  expect(cards()).toHaveLength(1);
  expect(dialogs()).toHaveLength(0);
  // 다음 이벤트 asks for the resume offer: it opens once, in the shell, and the card steps aside.
  await act(async () => store.setState({ eventRequest: 1 }));
  expect(dialogs()).toHaveLength(1);
  expect(container.querySelectorAll('[data-resume]')).toHaveLength(1);
  expect(cards()).toHaveLength(0);
  // Dismissed in the shell, the dialog is closed for both parts: exactly one inline card returns.
  await act(async () => container.querySelector<HTMLButtonElement>('[data-close]')!.click());
  expect(dialogs()).toHaveLength(0);
  expect(cards()).toHaveLength(1);
  expect(container.querySelectorAll('[data-testid="event-group"]')).toHaveLength(1);
});
