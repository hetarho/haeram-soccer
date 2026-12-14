import { useCallback, useEffect, useRef } from 'react';
import { APPROVAL_INBOX_OPENER, openApprovalInbox } from '../../../shared/routing/state';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { useEventDialog } from '../../../widgets/event-center';

/** The transport's 결재함 button: the queue's launcher that stays on every page. */
const transportInbox = () =>
  document.querySelector<HTMLButtonElement>('button[data-testid="approval-inbox"]');
/** The transport's play/pause button: the clock the report's 끝까지 진행 started. */
const transportClock = () => {
  const found = [
    ...document.querySelectorAll<HTMLButtonElement>(
      '[data-ui="season-transport"] [role="group"] button[data-ui="icon"]',
    ),
  ];
  return found.find((button) => button.getClientRects().length) ?? found[0];
};

/**
 * Remembers which of the line's buttons opened a dialog. The line's button can go while that
 * dialog is open — resolving the last request or starting the clock from the report turns the line
 * to another matter — and a disconnected launcher takes no focus back. Once the dialog's whole
 * workflow has closed (`open` false again) and focus fell to the document, it goes to the
 * transport's `fallback` control that stays on every page instead.
 */
function useLauncherReturn(open: boolean, fallback: () => HTMLElement | null | undefined) {
  const launched = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open || !launched.current) return;
    const button = launched.current;
    launched.current = null;
    if (button.isConnected) return;
    // After the dialog's own return (one frame), only a focus left on the document moves.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body) return;
        fallback()?.focus({ preventScroll: true });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, fallback]);
  return launched;
}

/**
 * Opens 결재함 from home's line through the queue's own launcher record (`openApprovalInbox`), so
 * the queue returns focus to that button as it does for every launcher; when the button left
 * while the queue was open, the transport's 결재함 takes the focus.
 */
export function useInboxLauncher() {
  const open = useTaskMemory((memory) => !!memory.values[APPROVAL_INBOX_OPENER]);
  const launched = useLauncherReturn(open, transportInbox);
  return useCallback(
    (button: HTMLButtonElement) => {
      launched.current = button;
      openApprovalInbox(button);
    },
    [launched],
  );
}

/**
 * Records the line's 보고 열기 as the report's launcher (`open` asks the clock for it). The
 * report's own dialog returns focus to it; when 끝까지 진행 started the clock, the line has
 * moved on and the transport's play/pause button takes the focus.
 */
export function useReportLauncher(open: () => void) {
  const opened = useEventDialog((state) => !!state.opened);
  const launched = useLauncherReturn(opened, transportClock);
  return useCallback(
    (button: HTMLButtonElement) => {
      launched.current = button;
      open();
    },
    [launched, open],
  );
}
