import { useEffect, useState } from 'react';

/**
 * A flag as a control should show it: one that comes on stays off on screen until it has held for
 * `delay` milliseconds, so a brief hold (a setting sent in the background) never flashes the
 * controls disabled. It turns off at once. Handlers still check the live state themselves.
 */
export function useSteadyFlag(flag: boolean, delay = 400) {
  const [held, setHeld] = useState(flag);
  useEffect(() => {
    if (!flag) {
      setHeld(false);
      return;
    }
    const timer = window.setTimeout(() => setHeld(true), delay);
    return () => window.clearTimeout(timer);
  }, [flag, delay]);
  return flag && held;
}

/** What a queued command holds in the client's state. */
interface QueueState {
  busy: boolean;
  processing: boolean;
  pendingActions?: number;
}
/**
 * The client state as controls should show it: a command waiting in the queue counts only once it
 * has held a moment (→ useSteadyFlag), so a background setting change leaves the transport and
 * mode controls steady. Clicks still go through the live state's own checks.
 */
export function useSteadyQueue<S extends QueueState>(state: S): S {
  const queued = useSteadyFlag(!!(state.busy || state.processing || state.pendingActions));
  return queued ? state : { ...state, busy: false, processing: false, pendingActions: 0 };
}
