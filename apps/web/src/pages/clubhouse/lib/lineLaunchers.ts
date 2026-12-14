import { useCallback, useEffect, useRef } from 'react';
import { APPROVAL_INBOX_OPENER } from '../../../shared/routing/state';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { useEventDialog } from '../../../widgets/event-center/logic';

/** The dialogs home's line opens: 결재함, the match-eve report and the guide. */
export type LineDialog = 'inbox' | 'report' | 'guide';

/**
 * A control inside the season transport, the bottom control area every page keeps. Only there:
 * the owner office's toolbar renders its own 결재함 earlier in the document.
 */
const inTransport = (selector: string) =>
  document.querySelector('[data-ui="season-transport"]')?.querySelector<HTMLElement>(selector);
/** The control that takes focus when the line's launcher left while its dialog was open. */
const FALLBACK: Record<LineDialog, () => HTMLElement | null | undefined> = {
  // The queue's launcher that stays.
  inbox: () => inTransport('button[data-testid="approval-inbox"]'),
  // The report's 끝까지 진행 started the clock: its play/pause button.
  report: () => inTransport('[role="group"] button[data-ui="icon"]'),
  // The HUD menu, which keeps the guide after the line's offer ends at the first match.
  guide: () => document.querySelector<HTMLElement>('button[data-hud-menu]'),
};

/**
 * The launcher registry of home's line, which the shell's menu shares for the guide. Each button
 * opens its dialog through `launch`, which remembers that button (the document when focus was on
 * no control, so none takes it back); the dialog itself returns focus to it as for any launcher. The button can
 * go while its dialog is open — resolving the last request, starting the clock from the report or
 * the first match played behind the guide turns the line to another matter — and a disconnected
 * launcher takes no focus back. So once that dialog has actually opened and then closed, and focus
 * fell to the document, focus goes to its persistent `FALLBACK` instead.
 */
export function useLineLaunchers(guideOpen: boolean) {
  const inbox = useTaskMemory((memory) => !!memory.values[APPROVAL_INBOX_OPENER]);
  const report = useEventDialog((state) => !!state.opened);
  const launched = useRef<{ dialog: LineDialog; button: HTMLElement; opened: boolean }>(undefined);
  const dialog = launched.current?.dialog;
  const open = dialog === 'inbox' ? inbox : dialog === 'report' ? report : guideOpen;
  useEffect(() => {
    const entry = launched.current;
    if (!entry) return;
    // Recorded only once the dialog is up: a request that opened nothing is not a closing.
    if (open) {
      entry.opened = true;
      return;
    }
    if (!entry.opened) return;
    launched.current = undefined;
    if (entry.button.isConnected && entry.button !== document.body) return;
    // After the dialog's own return (one frame), only a focus left on the document moves.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body) return;
        FALLBACK[entry.dialog]()?.focus({ preventScroll: true });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, dialog]);
  return useCallback((dialog: LineDialog, button: HTMLElement, opens: () => void) => {
    launched.current = { dialog, button, opened: false };
    opens();
  }, []);
}
