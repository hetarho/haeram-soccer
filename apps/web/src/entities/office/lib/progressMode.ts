import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import type { GameSettings, World } from '../../../../../../packages/contracts/src/types';
import {
  changedResponsibilities,
  settingsInForce,
  settingsOf,
} from '../../../../../../packages/engine/src/responsibilities';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import { gameStore } from '../../../runtime/store';
import { applyResponsibilitySettings } from './intervention';
import { modeSwitchBlocked, pendingMoves } from './officeChanges';

/** A switch's request: the settings in force in `mode`, entering manual turning match eve on. */
export function modeRequest(w: World, mode: GameSettings['mode']): GameSettings {
  const settings = settingsOf(w);
  return {
    ...settings,
    mode,
    observations: { ...settings.observations, ...(mode === 'manual' ? { matchEve: true } : {}) },
  };
}
/**
 * The settings a switch to `mode` puts in force (→WEB-96/120): entering manual turns the match-eve
 * report on and gives the owner back his manual choices; entering automatic keeps the reports and
 * delegates every responsibility, his choices kept aside.
 */
export function settingsForMode(w: World, mode: GameSettings['mode']): GameSettings {
  return settingsInForce(settingsOf(w), modeRequest(w, mode));
}
/**
 * What a switch to `mode` does to the owner's work: the responsibilities it delegates (entering
 * automatic) or gives back to him (entering manual), and the waiting work that moves with them.
 */
export function modeSwitchPreview(w: World, mode: GameSettings['mode']) {
  const settings = settingsForMode(w, mode);
  return {
    responsibilities: changedResponsibilities(w, settings),
    pending: pendingMoves(w, settings),
  };
}
export type ModeSwitchPreview = ReturnType<typeof modeSwitchPreview>;

/** Settle admitted work before switching; an explanation opened for another world cannot apply. */
export async function switchProgressMode(
  client: GameClient,
  controller: ProgressionController,
  expected: { id: string; mode: GameSettings['mode']; preview?: ModeSwitchPreview },
) {
  if (modeSwitchBlocked(gameStore.getSnapshot()))
    throw new Error(sourceMessage('copy.officeChanges.c9c4ad008e'));
  controller.pause();
  await client.whenIdle();
  const state = gameStore.getSnapshot(),
    w = state.view?.world;
  if (
    modeSwitchBlocked(state) ||
    !w ||
    w.id !== expected.id ||
    settingsOf(w).mode !== expected.mode
  )
    throw new Error(sourceMessage('copy.progressMode.bc0de8c791'));
  const target = expected.mode === 'automatic' ? 'manual' : 'automatic';
  // A switch reviewed in its explanation moves only the work it named (→WEB-82).
  if (
    expected.preview &&
    JSON.stringify(modeSwitchPreview(w, target)) !== JSON.stringify(expected.preview)
  )
    throw new Error(sourceMessage('copy.officeChanges.98f0960a16'));
  const reply = await applyResponsibilitySettings(client, modeRequest(w, target));
  const after = gameStore.getSnapshot().view?.world;
  if (!reply?.ok || after?.id !== expected.id || settingsOf(after).mode !== target)
    throw new Error(sourceMessage('copy.progressMode.b965d7d60c'));
}
