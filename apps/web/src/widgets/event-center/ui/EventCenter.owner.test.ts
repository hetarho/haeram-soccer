// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createStore, type StoreApi } from 'zustand/vanilla';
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
// The unfinished observation's card is its own unit; here it only marks the resume dialog.
vi.mock('./MatchReportCard', () => ({
  MatchReportCard: ({ children }: { children: ReactNode }) =>
    createElement('article', { 'data-resume': '' }, children),
}));

/** A manual career on a quiet day with an observation left unfinished. */
const world = (id = 'owner') =>
  ({
    id,
    seed: id,
    year: 1950,
    round: 0,
    playerClub: 'own',
    clubs: [{ id: 'own', name: 'Our Club', country: 'ENG', color: '#225588' }],
    fixtures: [],
    europe: [],
    cups: [],
    ownMatches: [],
    calendar: { day: 3 },
    settings: { ...defaultSettings(), mode: 'manual' },
    inbox: [],
  }) as unknown as World;

let root: Root, container: HTMLDivElement, outside: HTMLButtonElement;
let store: StoreApi<ProgressionState>;
let controller: ProgressionController;
const client = {} as GameClient;
const shell = () => createElement(EventCenter, { client, controller, part: 'dialogs' });
const dialogs = () => document.querySelectorAll('[role="dialog"]');
const request = () =>
  act(async () => store.setState((s) => ({ eventRequest: s.eventRequest + 1 })));
beforeEach(() => {
  watch.resume = { record: { id: 'observed' } } as MatchPlayback;
  gameStore.setState(
    { ...initialClientState, busy: false, processing: false, view: { world: world() } as View },
    true,
  );
  useNavigation.setState({ page: 'dashboard' });
  useEventDialog.setState({ opened: undefined });
  store = createStore<ProgressionState>(
    () => ({ running: false, eventRequest: 0 }) as ProgressionState,
  );
  controller = { store } as unknown as ProgressionController;
  outside = document.createElement('button');
  container = document.createElement('div');
  document.body.append(outside, container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  outside.remove();
  gameStore.setState(initialClientState, true);
  useEventDialog.setState({ opened: undefined });
});

it('leaves no resume dialog behind its shell: a remount opens nothing and keeps focus (→WEB-11)', async () => {
  await act(async () => root.render(shell()));
  await request();
  expect(dialogs()).toHaveLength(1);
  // The owner enters the match: the shell unmounts with its dialog.
  await act(async () => root.render(null));
  expect(dialogs()).toHaveLength(0);
  expect(useEventDialog.getState().opened).toBeUndefined();
  // Back home before playback finished: the shell mounts with nothing open and focus untouched.
  outside.focus();
  await act(async () => root.render(shell()));
  expect(dialogs()).toHaveLength(0);
  expect(document.activeElement).toBe(outside);
  // The resume offer waits for another 다음 이벤트.
  await request();
  expect(dialogs()).toHaveLength(1);
});

it('closes the open dialog at each boundary of its owner: page, world and a running clock', async () => {
  await act(async () => root.render(shell()));
  const reopen = async () => {
    await request();
    expect(dialogs()).toHaveLength(1);
  };
  await reopen();
  await act(async () => useNavigation.setState({ page: 'firstTeam' }));
  await act(async () => useNavigation.setState({ page: 'dashboard' }));
  expect(useEventDialog.getState().opened).toBeUndefined();
  await reopen();
  await act(async () => store.setState({ running: true }));
  await act(async () => store.setState({ running: false }));
  expect(dialogs()).toHaveLength(0);
  expect(useEventDialog.getState().opened).toBeUndefined();
  await reopen();
  // Another career loaded into the same shell: nothing it opened carries over.
  await act(async () => gameStore.setState({ view: { world: world('loaded') } as View }));
  expect(useEventDialog.getState().opened).toBeUndefined();
  expect(dialogs()).toHaveLength(0);
});
