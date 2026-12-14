import { create } from 'zustand';

/**
 * The one open event dialog — a day's events, the match-eve report or the resume offer — named
 * by its key. Home renders the center in two places (→WEB-11): the shell's part opens and closes
 * the dialog and the hub's inline card reads the same state, so a dismissed dialog gives the card
 * back at once. `revealed` names the last inline card home brought into view, so each stop's card
 * is brought into view once, not on every render, remount or scroll.
 */
export const useEventDialog = create<{
  opened?: string;
  revealed?: string;
  setOpened: (key?: string) => void;
}>((set) => ({ opened: undefined, setOpened: (opened) => set({ opened }) }));

/**
 * Whether the inline card `shown` (undefined when none) is one home has not brought into view
 * yet; marks it brought when so.
 */
export function revealOnce(shown: string | undefined) {
  if (!shown || useEventDialog.getState().revealed === shown) return false;
  useEventDialog.setState({ revealed: shown });
  return true;
}
