// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

vi.mock('./motion', () => ({
  play: () => undefined,
  exit: () => Promise.resolve(),
  detachedCopy: (element: Element) => element.cloneNode(true),
  reducedMotion: () => true,
}));

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const dialog = (label: string, onClose: () => void, children?: ReactNode, top = false) =>
  createElement(Dialog, { label, onClose, top, children });
/** The backdrop of the dialog named `label`, the layer the stack orders. */
const layer = (label: string) =>
  [...document.querySelectorAll('[role="dialog"]')].find(
    (node) => node.querySelector('h2')?.textContent === label,
  )!.parentElement!;
const depth = (label: string) => Number(layer(label).style.getPropertyValue('--dialog-depth') || 0);

describe('global sheets above every open dialog (→WEB-58, WEB-59)', () => {
  it('opens the team sheet a career names above the career its player sheet opened', async () => {
    const close = { player: vi.fn(), career: vi.fn(), team: vi.fn(), coach: vi.fn() };
    // The shell's two hosts, side by side outside every dialog: the player sheet with 인물 경력
    // open inside it, then the team sheet a club link in that career opens.
    const shell = (team: boolean, coach = false) =>
      createElement(
        'div',
        null,
        dialog('player', close.player, dialog('career', close.career), true),
        team && dialog('team', close.team, coach && dialog('coach', close.coach), true),
      );
    await act(async () => root.render(shell(false)));
    expect([depth('player'), depth('career')]).toEqual([0, 1]);

    await act(async () => root.render(shell(true)));
    expect(depth('team')).toBe(2);
    expect(layer('team').inert).toBe(false);
    expect(layer('player').inert).toBe(true);
    expect(layer('career').inert).toBe(true);

    // A dialog the team sheet opens stacks above it, and Escape closes only the top layer.
    await act(async () => root.render(shell(true, true)));
    expect(depth('coach')).toBe(3);
    expect(layer('team').inert).toBe(true);
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    );
    expect(close.coach).toHaveBeenCalledTimes(1);
    expect([close.team, close.career, close.player].map((fn) => fn.mock.calls.length)).toEqual([
      0, 0, 0,
    ]);
  });

  it('keeps an ordinary dialog at its nesting depth', async () => {
    await act(async () =>
      root.render(
        createElement(
          'div',
          null,
          dialog(
            'page',
            () => {},
            dialog('inner', () => {}),
          ),
        ),
      ),
    );
    await act(async () =>
      root.render(
        createElement(
          'div',
          null,
          dialog(
            'page',
            () => {},
            dialog('inner', () => {}),
          ),
          dialog('sibling', () => {}),
        ),
      ),
    );
    // Not a global sheet: a dialog mounted outside the others keeps depth 0 (below them).
    expect([depth('page'), depth('inner'), depth('sibling')]).toEqual([0, 1, 0]);
    expect(layer('inner').inert).toBe(false);
  });
});
