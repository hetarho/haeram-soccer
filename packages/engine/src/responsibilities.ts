import { message as sourceMessage } from '../../contracts/src/messages';
import type {
  GameSettings,
  ResponsibilityKey,
  ResponsibilitySettings,
  World,
} from '../../contracts/src/types';

export const RESPONSIBILITY_KEYS: readonly ResponsibilityKey[] = [
  'manager',
  'staff',
  'contracts',
  'recruitment',
  'sales',
  'academy',
  'sponsors',
];
/** The manual-mode defaults of →WEB-45: the choices a new game keeps for when the owner goes manual. */
export function manualDefaults(): ResponsibilitySettings {
  return {
    manager: 'direct',
    staff: 'delegated',
    contracts: 'direct',
    recruitment: 'direct',
    sales: 'direct',
    academy: 'delegated',
    sponsors: 'delegated',
  };
}
/** Every responsibility delegated, as automatic mode holds them (→WEB-120). */
export function allDelegated(): ResponsibilitySettings {
  return Object.fromEntries(
    RESPONSIBILITY_KEYS.map((key) => [key, 'delegated']),
  ) as ResponsibilitySettings;
}
/**
 * A new game's settings: automatic, so every responsibility delegated, with →WEB-45's defaults kept
 * as the owner's manual choices (→WEB-120); match eve on, window opening off.
 */
export function defaultSettings(): GameSettings {
  return {
    responsibilities: allDelegated(),
    manualResponsibilities: manualDefaults(),
    mode: 'automatic',
    observations: { matchEve: true, windowOpen: false },
  };
}
/**
 * A world built without settings — every career is founded with them (→SAVE-17), tools and tests
 * build worlds by hand — leaves every decision to the owner, so it is manual (→WEB-120), and stops
 * at both observations.
 */
function ownerSettings(): GameSettings {
  return {
    responsibilities: Object.fromEntries(
      RESPONSIBILITY_KEYS.map((key) => [key, 'direct']),
    ) as ResponsibilitySettings,
    mode: 'manual',
    observations: { matchEve: true, windowOpen: true },
  };
}
export function settingsOf(w: Pick<World, 'settings'>): GameSettings {
  return w.settings ?? ownerSettings();
}
export function isDelegated(w: Pick<World, 'settings'>, key: ResponsibilityKey) {
  return settingsOf(w).responsibilities[key] === 'delegated';
}
/**
 * The owner's manual choices (→WEB-120): his responsibilities in manual mode, the ones kept aside
 * while automatic. Settings saved before they were kept aside read them from the responsibilities.
 */
export function manualChoicesOf(settings: GameSettings): ResponsibilitySettings {
  return settings.mode === 'automatic' && settings.manualResponsibilities
    ? settings.manualResponsibilities
    : settings.responsibilities;
}
/** Refusal for a direct responsibility asked for while the mode stays automatic (→WEB-120). */
export const AUTOMATIC_DIRECT_MESSAGE = sourceMessage('delegation.automatic.manualOnly');
/**
 * The settings `requested` puts in force over `current` (→WEB-120). Automatic mode holds every
 * responsibility delegated and keeps the owner's choices aside: entering it keeps the requested
 * responsibilities (his current ones) as the manual choices; while it stays automatic the manual
 * choices a request carries are kept, and a responsibility made direct is refused. Entering manual
 * restores the manual choices a request carries, as the settings in force do, with any
 * responsibility it changes from the ones in force as asked; a request without them, like one
 * staying manual, puts its responsibilities in force as they are.
 * Observations are not responsibilities and follow the request in either mode. A save from before
 * this rule, automatic with a direct responsibility, is delegated by its next change.
 */
export function settingsInForce(current: GameSettings, requested: GameSettings): GameSettings {
  const observations = { ...requested.observations };
  if (requested.mode === 'automatic') {
    const entering = current.mode !== 'automatic';
    const madeDirect = RESPONSIBILITY_KEYS.some(
      (key) =>
        requested.responsibilities[key] === 'direct' && current.responsibilities[key] !== 'direct',
    );
    if (!entering && madeDirect) throw new Error(AUTOMATIC_DIRECT_MESSAGE);
    const manual = entering
      ? requested.responsibilities
      : (requested.manualResponsibilities ?? manualChoicesOf(current));
    return {
      responsibilities: allDelegated(),
      manualResponsibilities: { ...manual },
      mode: 'automatic',
      observations,
    };
  }
  const manual = requested.manualResponsibilities;
  if (current.mode !== 'automatic' || !manual)
    return { responsibilities: { ...requested.responsibilities }, mode: 'manual', observations };
  const responsibilities = Object.fromEntries(
    RESPONSIBILITY_KEYS.map((key) => [
      key,
      requested.responsibilities[key] === current.responsibilities[key]
        ? manual[key]
        : requested.responsibilities[key],
    ]),
  ) as ResponsibilitySettings;
  return { responsibilities, mode: 'manual', observations };
}
export function changedResponsibilities(w: World, settings: GameSettings) {
  return RESPONSIBILITY_KEYS.filter(
    (key) => settingsOf(w).responsibilities[key] !== settings.responsibilities[key],
  );
}
