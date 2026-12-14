import { create } from 'zustand';

/**
 * The one open event dialog — a day's events, the match-eve report or the resume offer — named
 * by its key. Home renders the center in two places (→WEB-11): the shell's part opens and closes
 * the dialog and the hub's inline card reads the same state, so a dismissed dialog gives the card
 * back at once.
 */
export const useEventDialog = create<{
  opened?: string;
  setOpened: (key?: string) => void;
}>((set) => ({ opened: undefined, setOpened: (opened) => set({ opened }) }));
