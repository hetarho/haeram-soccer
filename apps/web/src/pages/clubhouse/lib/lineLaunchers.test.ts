// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { APPROVAL_INBOX_OPEN, APPROVAL_INBOX_OPENER } from '../../../shared/routing/state';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import { useEventDialog } from '../../../widgets/event-center';
import { useInboxLauncher, useReportLauncher } from './lineLaunchers';

let root: Root, container: HTMLDivElement, transport: HTMLButtonElement, clock: HTMLElement;
/** Home's line: its 결재함 button shows while a request waits. */
function Line({ waiting }: { waiting: boolean }) {
  const launch = useInboxLauncher();
  return waiting
    ? createElement('button', {
        'data-line-inbox': '',
        onClick: (event: { currentTarget: HTMLButtonElement }) => launch(event.currentTarget),
      })
    : null;
}
/** The line's 보고 열기 on the match eve; the report opens as the shell's dialog part does. */
function Eve({ eve }: { eve: boolean }) {
  const launch = useReportLauncher(() => useEventDialog.getState().setOpened('eve'));
  return eve
    ? createElement('button', {
        'data-line-report': '',
        onClick: (event: { currentTarget: HTMLButtonElement }) => launch(event.currentTarget),
      })
    : null;
}
const frames = () => act(async () => new Promise((done) => setTimeout(done, 50)));
/** The queue closes as Rich's dialog does: its launcher record cleared, its focus dropped. */
const closeQueue = async () => {
  await act(async () =>
    useTaskMemory.setState((memory) => ({
      values: {
        ...memory.values,
        [APPROVAL_INBOX_OPEN]: false,
        [APPROVAL_INBOX_OPENER]: undefined,
      },
    })),
  );
  (document.activeElement as HTMLElement | null)?.blur();
  await frames();
};
beforeEach(() => {
  useTaskMemory.setState({ values: {} });
  transport = document.createElement('button');
  transport.dataset.testid = 'approval-inbox';
  clock = document.createElement('section');
  clock.dataset.ui = 'season-transport';
  clock.innerHTML = '<div role="group"><button data-ui="icon"></button></div>';
  container = document.createElement('div');
  document.body.append(transport, clock, container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  transport.remove();
  clock.remove();
  useTaskMemory.setState({ values: {} });
  useEventDialog.setState({ opened: undefined });
});

it('returns focus to the transport 결재함 when the line’s launcher left while the queue was open (→WEB-11)', async () => {
  await act(async () => root.render(createElement(Line, { waiting: true })));
  const button = container.querySelector<HTMLButtonElement>('[data-line-inbox]')!;
  await act(async () => button.click());
  // The queue records the line's button as its launcher, as for any launcher.
  const opener = useTaskMemory.getState().values[APPROVAL_INBOX_OPENER] as WeakRef<HTMLElement>;
  expect(opener.deref()).toBe(button);
  // The last request is resolved: the line turns to nothing-waits and its button goes.
  await act(async () => root.render(createElement(Line, { waiting: false })));
  expect(button.isConnected).toBe(false);
  await closeQueue();
  expect(document.activeElement).toBe(transport);
});

it('leaves focus to the queue’s own return while the line’s launcher is still there', async () => {
  await act(async () => root.render(createElement(Line, { waiting: true })));
  const button = container.querySelector<HTMLButtonElement>('[data-line-inbox]')!;
  await act(async () => button.click());
  await closeQueue();
  expect(document.activeElement).not.toBe(transport);
});

it('returns focus to the transport clock when the report’s 끝까지 진행 moved the line on', async () => {
  await act(async () => root.render(createElement(Eve, { eve: true })));
  const button = container.querySelector<HTMLButtonElement>('[data-line-report]')!;
  await act(async () => button.click());
  expect(useEventDialog.getState().opened).toBe('eve');
  // The clock starts from inside the report: the line leaves the eve and the report closes.
  await act(async () => root.render(createElement(Eve, { eve: false })));
  await act(async () => useEventDialog.getState().setOpened(undefined));
  (document.activeElement as HTMLElement | null)?.blur();
  await frames();
  expect(document.activeElement).toBe(clock.querySelector('button'));
});
