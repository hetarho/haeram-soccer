// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { withOwner } from '../../../../../../packages/engine/src/testing';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import type { GameClient } from '../../../runtime/client';
import type { Reply, View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { injectionLimit, ownMoney } from '../lib/ownerFigures';
import { OwnerFunds } from './OwnerSheet';

let root: Root | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  gameStore.setState(initialClientState, true);
  vi.unstubAllGlobals();
});

function owned(country: 'ENG' | 'ESP' = 'ENG') {
  const w = careerWorld({ country, seed: `owner-board-${country}` });
  withOwner(w);
  return w;
}
const own = (w: World) => w.clubs.find((club) => club.id === w.playerClub)!;
function show(w: World, clockRunning = false) {
  gameStore.setState(
    {
      ...initialClientState,
      busy: false,
      processing: false,
      clockRunning,
      view: { world: w } as View,
    },
    true,
  );
}
/** Renders the board's owner group (→WEB-116) with a client whose commands this test answers. */
async function board(w: World, clockRunning = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  show(w, clockRunning);
  const command = vi.fn<GameClient['command']>();
  command.mockResolvedValue({ ok: true, requestId: 'owner' } satisfies Reply);
  const client = {
    command,
    get state() {
      return gameStore.getState();
    },
  } as unknown as GameClient;
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(OwnerFunds, { client, strategy: true })));
  const inject = container.querySelector<HTMLElement>('[data-control="inject"]')!;
  return {
    command,
    inject,
    slider: () => inject.querySelector<HTMLInputElement>('input[type="range"]'),
    button: () => inject.querySelector<HTMLButtonElement>('button[data-ui="primary"]')!,
    // The group's result reads under 넣기, the group's first button.
    message: () => inject.querySelector('[data-testid="owner-message"]')!.textContent,
  };
}
async function slide(input: HTMLInputElement, value: number) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      String(value),
    );
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('자금 투입 on the board’s owner group (→OWNER-9/10, WEB-114/116)', () => {
  it('previews a share of the room and sends owner-inject once, then clears the draft', async () => {
    const w = owned();
    const { command, inject, slider, button, message } = await board(w);
    expect(inject.textContent).toContain(korean.messages['copy.OwnerSheet.266a5d0ae2']);
    expect(button().disabled).toBe(true);
    await slide(slider()!, 25);
    const amount = ((BigInt(injectionLimit(w).max) * 25n) / 100n).toString();
    expect(slider()!.value).toBe('25');
    // The preview: both purses and 팬 민심 before anything is sent.
    expect(inject.querySelector('dl')!.textContent).toContain(ownMoney(w, w.cash));
    expect(button().disabled).toBe(false);
    expect(button().textContent).toBe(`${ownMoney(w, amount)} 넣기`);
    await act(async () => button().click());
    expect(command).toHaveBeenCalledExactlyOnceWith(
      { type: 'owner-inject', amount },
      { background: true },
    );
    expect(message()).toBe(`구단에 ${ownMoney(w, amount)} 투입했어요.`);
    expect(slider()!.value).toBe('0');
  });
  it('refuses beyond the FFP room and locks the button while the clock runs', async () => {
    const w = owned('ESP');
    w.year = 2015;
    own(w).tier = 0;
    w.owner!.fortune = '9000000000';
    w.owner!.ffpInjections = [{ season: 2014, amount: '3000000000' }];
    const spent = await board(w);
    expect(spent.slider()).toBeNull();
    expect(spent.inject.querySelector('[data-testid="owner-ffp"]')).not.toBeNull();
    expect(spent.inject.textContent).toContain(korean.messages['copy.OwnerSheet.903a277fe8']);
    expect(spent.button().disabled).toBe(true);
    await act(async () => root!.unmount());
    root = undefined;

    w.owner!.ffpInjections = [];
    const locked = await board(w, true);
    // Why 넣기 is disabled reads beside it, above the stake and the dividend.
    expect(locked.inject.querySelector('[data-testid="owner-lock"]')!.textContent).toBe(
      korean.messages['copy.ownerFigures.dd737e80ef'],
    );
    // The draft still previews while locked; nothing is sent.
    await slide(locked.slider()!, 50);
    expect(locked.slider()!.value).toBe('50');
    expect(locked.button().disabled).toBe(true);
    await act(async () => locked.button().click());
    expect(locked.command).not.toHaveBeenCalled();
  });
});
