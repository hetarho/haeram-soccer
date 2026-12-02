import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import {
  defaultSettings,
  manualDefaults,
  settingsInForce,
} from '../../../../../../packages/engine/src/responsibilities';
import { pendingWorkPreview } from '../../../../../../packages/engine/src/pending-work-preview';
import { manualSettings } from '../../../../../../packages/engine/src/testing';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { modeSwitchBlocked } from './officeChanges';
import { modeSwitchPreview, settingsForMode, switchProgressMode } from './progressMode';

vi.mock('../../../../../../packages/engine/src/pending-work-preview', () => ({
  pendingWorkPreview: vi.fn(() => []),
}));

const world = () =>
  ({ id: 'career', year: 1950, calendar: { day: 12 }, settings: defaultSettings() }) as World;
const publish = (w: World) => gameStore.setState({ view: { world: w } as View });
beforeEach(() => {
  vi.mocked(pendingWorkPreview).mockReturnValue([]);
  gameStore.setState({ ...initialClientState, busy: false, processing: false }, true);
  publish(world());
});
afterEach(() => gameStore.setState(initialClientState, true));
function ports(idle = async () => {}) {
  const command = vi.fn(async (command) => {
    publish({ ...gameStore.getState().view!.world, settings: command.settings });
    return { ok: true };
  });
  const pause = vi.fn();
  return {
    command,
    pause,
    client: { command, whenIdle: idle } as unknown as GameClient,
    controller: { pause } as unknown as ProgressionController,
  };
}
describe('progression mode shortcut', () => {
  it('enables the match report and restores the manual choices on manual entry', () => {
    const w = world();
    w.settings!.observations = { matchEve: false, windowOpen: true };
    const original = structuredClone(w);
    const settings = settingsForMode(w, 'manual');
    expect(settings).toEqual({
      responsibilities: manualDefaults(),
      mode: 'manual',
      observations: { matchEve: true, windowOpen: true },
    });
    expect(w).toEqual(original);
    // Entering automatic keeps the reports and the owner's choices aside, delegating them all.
    expect(settingsForMode({ ...w, settings }, 'automatic')).toEqual({
      ...defaultSettings(),
      observations: { matchEve: true, windowOpen: true },
    });
  });
  it('names the work a switch delegates or gives back, with the waiting work that moves', () => {
    const manual = { ...world(), settings: manualSettings() } as World;
    const moved = [{ key: 'contracts' as const, to: 'delegated' as const, count: 2, refs: ['a'] }];
    vi.mocked(pendingWorkPreview).mockReturnValue([
      ...moved,
      { key: 'manager', to: 'delegated', count: 0, refs: [] },
    ]);
    expect(modeSwitchPreview(manual, 'automatic')).toEqual({
      responsibilities: ['manager', 'contracts', 'recruitment', 'sales'],
      pending: moved,
    });
    expect(vi.mocked(pendingWorkPreview).mock.lastCall![1]).toEqual(
      settingsForMode(manual, 'automatic'),
    );
    vi.mocked(pendingWorkPreview).mockReturnValue([]);
    expect(modeSwitchPreview(world(), 'manual')).toEqual({
      responsibilities: ['manager', 'contracts', 'recruitment', 'sales'],
      pending: [],
    });
    // A switch that changes no responsibility names none.
    const delegated = { ...world(), settings: { ...defaultSettings() } } as World;
    delegated.settings!.manualResponsibilities = defaultSettings().responsibilities;
    expect(modeSwitchPreview(delegated, 'manual').responsibilities).toEqual([]);
  });
  it('sends the settings in force and rejects a switch whose waiting work moved since review', async () => {
    publish({ ...world(), settings: manualSettings() });
    const preview = modeSwitchPreview(gameStore.getState().view!.world, 'automatic');
    vi.mocked(pendingWorkPreview).mockReturnValue([
      { key: 'sales', to: 'delegated', count: 1, refs: ['bid'] },
    ]);
    const stale = ports();
    await expect(
      switchProgressMode(stale.client, stale.controller, { id: 'career', mode: 'manual', preview }),
    ).rejects.toThrow('대기 업무가 변경');
    expect(stale.command).not.toHaveBeenCalled();
    vi.mocked(pendingWorkPreview).mockReturnValue([]);
    const p = ports();
    const before = gameStore.getState().view!.world;
    await switchProgressMode(p.client, p.controller, { id: 'career', mode: 'manual', preview });
    // The engine puts the request in force as the preview read it (→WEB-120).
    const sent = p.command.mock.calls[0][0].settings;
    expect(sent).toEqual({ ...manualSettings(), mode: 'automatic' });
    expect(settingsInForce(before.settings!, sent)).toEqual({
      ...defaultSettings(),
      observations: manualSettings().observations,
    });
  });
  it('settles admitted work, pauses and switches without advancing the date', async () => {
    const { command, pause, client, controller } = ports();
    await switchProgressMode(client, controller, { id: 'career', mode: 'automatic' });
    expect(pause).toHaveBeenCalledOnce();
    expect(command).toHaveBeenCalledOnce();
    expect(command.mock.calls[0][0].type).toBe('settings');
    expect(gameStore.getState().view!.world.calendar!.day).toBe(12);
  });
  it.each([
    'error',
    'busy',
    'processing',
    'clockRunning',
    'pendingActions',
    'critical',
    'bankrupt',
  ] as const)('protects %s state', async (key) => {
    const { command, client, controller } = ports();
    if (key === 'critical' || key === 'bankrupt')
      publish({ ...world(), [key]: 'blocked' } as unknown as World);
    else gameStore.setState({ [key]: key === 'pendingActions' ? 1 : true });
    expect(modeSwitchBlocked(gameStore.getState())).toBe(true);
    await expect(
      switchProgressMode(client, controller, { id: 'career', mode: 'automatic' }),
    ).rejects.toThrow();
    expect(command).not.toHaveBeenCalled();
  });
  it('rejects switching during play without pausing the running clock', async () => {
    const p = ports();
    gameStore.setState({ clockRunning: true });
    await expect(
      switchProgressMode(p.client, p.controller, { id: 'career', mode: 'automatic' }),
    ).rejects.toThrow('정지');
    expect(p.pause).not.toHaveBeenCalled();
    expect(p.command).not.toHaveBeenCalled();
  });
  it.each(['world', 'mode'])('rejects a changed %s after waiting', async (change) => {
    const p = ports(async () =>
      publish(
        change === 'world'
          ? { ...world(), id: 'other' }
          : { ...world(), settings: { ...defaultSettings(), mode: 'manual' } },
      ),
    );
    await expect(
      switchProgressMode(p.client, p.controller, { id: 'career', mode: 'automatic' }),
    ).rejects.toThrow();
    expect(p.command).not.toHaveBeenCalled();
  });
  it('surfaces a rejected settings command', async () => {
    const p = ports();
    p.command.mockResolvedValue({ ok: false });
    await expect(
      switchProgressMode(p.client, p.controller, { id: 'career', mode: 'automatic' }),
    ).rejects.toThrow('변경되지');
  });
});
