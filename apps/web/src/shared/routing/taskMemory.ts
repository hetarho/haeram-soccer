import { useCallback, useState, type SetStateAction } from 'react';
import { create } from 'zustand';
import type { Page } from './state';
import type { ApprovalRequest } from './eventRouting';
import { HISTORY_PAGES, SEASON_PAGES } from './competitionNavigation';

export interface TaskReturn {
  page: Page;
  address: string;
  label: string;
  target: Page;
  /** Restore the source history entry when returning via the named detour control. */
  historyState?: unknown;
}
/** A competition visit stays the same detour while its sibling tabs change. */
export function isTaskDestination(target: Page, page: Page) {
  return (
    target === page ||
    [SEASON_PAGES, HISTORY_PAGES].some(
      (pages) =>
        pages.some((candidate) => candidate === target) &&
        pages.some((candidate) => candidate === page),
    )
  );
}
/** Transient work belongs to one career, never to an engine save or another game slot. */
export const useTaskMemory = create<{
  world?: string;
  values: Record<string, unknown>;
  addresses: Partial<Record<Page, string>>;
  scrolls: Record<string, number>;
  returning?: TaskReturn;
  parents: TaskReturn[];
  approvalRequests: Record<string, ApprovalRequest>;
  activate: (world: string) => void;
}>((set, get) => ({
  values: {},
  parents: [],
  approvalRequests: {},
  addresses: {},
  scrolls: {},
  activate: (world) => {
    if (get().world !== world)
      set({
        world,
        values: {},
        parents: [],
        addresses: {},
        scrolls: {},
        returning: undefined,
        approvalRequests: {},
      });
  },
}));

export function taskAddress() {
  return location.pathname + location.search + location.hash;
}
export function rememberTask(page: Page) {
  const address = taskAddress();
  // Request visits have their own history entry, and a desk address leads out of the office: the
  // office entry resumes only its lobby.
  const office = new URLSearchParams(location.search);
  if (page === 'business' && (office.has('request') || office.has('view'))) return;
  const { addresses, scrolls } = useTaskMemory.getState();
  useTaskMemory.setState({
    addresses: { ...addresses, [page]: address },
    scrolls: {
      ...scrolls,
      [address]:
        document.querySelector<HTMLElement>('[data-testid="view-scroller"]')?.scrollTop ?? 0,
    },
  });
}
const ABSENT = Symbol('absent-task-value');

export function useTaskState<T>(world: string, key: string, initial: T | (() => T)) {
  const [entry, setEntry] = useState(() => ({
    world,
    key,
    value: typeof initial === 'function' ? (initial as () => T)() : initial,
  }));
  let fallback = entry.value;
  if (entry.world !== world || entry.key !== key) {
    fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    setEntry({ world, key, value: fallback });
  }
  const stored = useTaskMemory((state) =>
    state.world === world && Object.hasOwn(state.values, key) ? state.values[key] : ABSENT,
  );
  const value = (stored === ABSENT ? fallback : stored) as T;
  const setValue = useCallback(
    (update: SetStateAction<T>) => {
      useTaskMemory.getState().activate(world);
      const state = useTaskMemory.getState();
      const previous = (Object.hasOwn(state.values, key) ? state.values[key] : fallback) as T;
      const next = typeof update === 'function' ? (update as (value: T) => T)(previous) : update;
      useTaskMemory.setState({ values: { ...state.values, [key]: next } });
    },
    [world, key, fallback],
  );
  return [value, setValue] as const;
}
