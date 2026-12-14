// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  APPROVAL_INBOX_OPEN,
  APPROVAL_INBOX_OPENER,
  openApprovalInbox,
} from '../../../shared/routing/state';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { useEventDialog } from '../../../widgets/event-center/logic';
import { useLineLaunchers, type LineDialog } from './lineLaunchers';

let root: Root, container: HTMLDivElement, chrome: HTMLDivElement;
/** Home's line with one launcher of `shows`, or none once the line turned to another matter. */
function Line({ shows, guideOpen = false }: { shows?: LineDialog; guideOpen?: boolean }) {
  const launch = useLineLaunchers(guideOpen);
  const opens: Record<LineDialog, (button: HTMLButtonElement) => () => void> = {
    inbox: (button) => () => openApprovalInbox(button),
    // The report opens as the shell's dialog part does on the clock's request.
    report: () => () => useEventDialog.getState().setOpened('eve'),
    guide: () => onGuide,
  };
  return shows
    ? createElement('button', {
        'data-line': shows,
        onClick: (event: { currentTarget: HTMLButtonElement }) =>
          launch(shows, event.currentTarget, opens[shows](event.currentTarget)),
      })
    : null;
}
const onGuide = vi.fn();
const render = (props: Parameters<typeof Line>[0]) =>
  act(async () => root.render(createElement(Line, props)));
const press = async (dialog: LineDialog) => {
  const button = container.querySelector<HTMLButtonElement>(`[data-line="${dialog}"]`)!;
  await act(async () => button.click());
  return button;
};
/** The dialog's own return found no launcher: focus is left on the document. */
const dropFocus = async () => {
  (document.activeElement as HTMLElement | null)?.blur();
  await act(async () => new Promise((done) => setTimeout(done, 50)));
};
const closeQueue = () =>
  act(async () =>
    useTaskMemory.setState((memory) => ({
      values: {
        ...memory.values,
        [APPROVAL_INBOX_OPEN]: false,
        [APPROVAL_INBOX_OPENER]: undefined,
      },
    })),
  );
const control = (selector: string) => chrome.querySelector<HTMLElement>(selector)!;

beforeEach(() => {
  useTaskMemory.setState({ values: {} });
  // The shell around home: the HUD menu, the office toolbar's 결재함 earlier in the document and
  // the season transport with its own 결재함 and play/pause.
  chrome = document.createElement('div');
  chrome.innerHTML = `
    <header><button data-ui="icon" data-hud-menu>menu</button></header>
    <div data-office-toolbar><button data-testid="approval-inbox">office</button></div>
    <section data-ui="season-transport">
      <button data-testid="approval-inbox">transport</button>
      <div role="group"><button data-ui="icon">play</button></div>
    </section>`;
  container = document.createElement('div');
  document.body.append(chrome, container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  chrome.remove();
  useTaskMemory.setState({ values: {} });
  useEventDialog.setState({ opened: undefined });
  onGuide.mockClear();
});

it('returns focus to the transport 결재함, never the office toolbar’s, when the line’s launcher left', async () => {
  await render({ shows: 'inbox' });
  const button = await press('inbox');
  // The queue records the line's button as its launcher, as for any launcher.
  const opener = useTaskMemory.getState().values[APPROVAL_INBOX_OPENER] as WeakRef<HTMLElement>;
  expect(opener.deref()).toBe(button);
  // The last request is resolved: the line turns to nothing-waits and its button goes.
  await render({});
  await closeQueue();
  await dropFocus();
  expect(document.activeElement).toBe(
    control('[data-ui="season-transport"] [data-testid="approval-inbox"]'),
  );
});

it('leaves focus to the queue’s own return while the line’s launcher is still there', async () => {
  await render({ shows: 'inbox' });
  await press('inbox');
  await closeQueue();
  await dropFocus();
  expect(document.activeElement).toBe(document.body);
});

it('returns focus to the transport clock when the report’s 끝까지 진행 moved the line on', async () => {
  await render({ shows: 'report' });
  await press('report');
  expect(useEventDialog.getState().opened).toBe('eve');
  await render({});
  await act(async () => useEventDialog.getState().setOpened(undefined));
  await dropFocus();
  expect(document.activeElement).toBe(control('[role="group"] button'));
});

it('returns focus to the HUD menu when the first match played behind the guide ended its offer', async () => {
  await render({ shows: 'guide' });
  await press('guide');
  expect(onGuide).toHaveBeenCalledOnce();
  await render({ shows: 'guide', guideOpen: true });
  // Debut lands while the guide is open; closing it removes the offer in the same render.
  await render({ guideOpen: true });
  await render({ guideOpen: false });
  await dropFocus();
  expect(document.activeElement).toBe(control('[data-hud-menu]'));
});

it('takes no closing for a request that opened nothing', async () => {
  await render({ shows: 'guide' });
  await press('guide');
  // The host never opened the guide: the line moves on with nothing having closed.
  await render({});
  await dropFocus();
  expect(document.activeElement).toBe(document.body);
});

it('returns the menu’s guide to the HUD menu: the menu row left with the menu (→WEB-16)', async () => {
  /** The shell's menu: its 가이드 row closes the menu and opens the guide through the registry. */
  function Shell({ menu, guideOpen }: { menu: boolean; guideOpen: boolean }) {
    const launch = useLineLaunchers(guideOpen);
    return menu
      ? createElement('button', {
          'data-menu-row': '',
          onClick: () => {
            const row = document.activeElement;
            launch('guide', row instanceof HTMLElement ? row : document.body, onGuide);
          },
        })
      : null;
  }
  await act(async () => root.render(createElement(Shell, { menu: true, guideOpen: false })));
  const row = container.querySelector<HTMLButtonElement>('[data-menu-row]')!;
  row.focus();
  await act(async () => row.click());
  expect(onGuide).toHaveBeenCalledOnce();
  await act(async () => root.render(createElement(Shell, { menu: false, guideOpen: true })));
  await act(async () => root.render(createElement(Shell, { menu: false, guideOpen: false })));
  await dropFocus();
  expect(document.activeElement).toBe(control('[data-hud-menu]'));
});
