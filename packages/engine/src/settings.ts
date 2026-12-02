import type { GameSettings, World } from '../../contracts/src/types';
import { gameSettingsSchema } from '../../contracts/src/schema';
import { careerEnded } from '../../contracts/src/owner';
import {
  changedResponsibilities,
  RESPONSIBILITY_KEYS,
  settingsInForce,
  settingsOf,
} from './responsibilities';
import { handoverPendingWork } from './pending-work';
import { applyDelegatePlans } from './delegation';
import { isBudgetResponsibility } from './delegation-info';

export function validateSettings(settings: GameSettings): GameSettings {
  const result = gameSettingsSchema.safeParse(settings);
  if (!result.success) throw new Error(result.error.issues.map((i) => i.message).join(' · '));
  return result.data;
}
/**
 * The one way settings change (→WEB-45/120): every entry point puts in force what
 * `settingsInForce` makes of the request, so automatic mode holds every responsibility delegated.
 * Work whose responsibility changed is handed over (→WEB-82) and a newly delegated person makes
 * his plan at once (→`applyDelegatePlans`).
 */
export function applySettings(w: World, settings: GameSettings) {
  const validated = settingsInForce(settingsOf(w), validateSettings(settings));
  const changed = changedResponsibilities(w, validated);
  w.settings = validated;
  handoverPendingWork(w, changed);
  const delegated = changed
    .filter(isBudgetResponsibility)
    .filter((key) => validated.responsibilities[key] === 'delegated');
  if (delegated.length) applyDelegatePlans(w, 'delegated', delegated);
}
/**
 * Whether `w` is automatic yet holds a direct responsibility, as a save from before automatic mode
 * delegated everything does (→WEB-120). An ended career is only read: nobody takes work on for it
 * (→OWNER-16, ECON-24).
 */
export function holdsWorkWhileAutomatic(w: Pick<World, 'settings' | 'bankrupt' | 'ended'>) {
  const settings = w.settings;
  return (
    !careerEnded(w) &&
    settings?.mode === 'automatic' &&
    RESPONSIBILITY_KEYS.some((key) => settings.responsibilities[key] === 'direct')
  );
}
/**
 * Puts →WEB-120 in force on such a save when it is loaded: its responsibilities in force become
 * the owner's manual choices and every one is delegated, the work they held handed over and plans
 * made exactly as a delegation does (`applySettings`). Whether `w` changed.
 */
export function delegateWorkHeldWhileAutomatic(w: World) {
  if (!holdsWorkWhileAutomatic(w)) return false;
  const settings = w.settings!;
  applySettings(w, { ...settings, manualResponsibilities: { ...settings.responsibilities } });
  return true;
}
