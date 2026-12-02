import type { GameSettings, World } from '../../contracts/src/types';
import { gameSettingsSchema } from '../../contracts/src/schema';
import { changedResponsibilities, settingsInForce, settingsOf } from './responsibilities';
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
