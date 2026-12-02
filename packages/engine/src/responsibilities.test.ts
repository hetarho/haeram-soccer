import { describe, expect, it } from 'vitest';
import type { GameSettings, World } from '../../contracts/src/types';
import { gameSettingsSchema } from '../../contracts/src/schema';
import {
  activePlayers,
  AUTOMATIC_DIRECT_MESSAGE,
  coachDelegated,
  contractTalks,
  defaultSettings,
  delegateWorkHeldWhileAutomatic,
  holdsWorkWhileAutomatic,
  isDelegated,
  manualChoicesOf,
  manualDefaults,
  operate,
  RESPONSIBILITY_KEYS,
  settingsInForce,
  settingsOf,
  STAFF_ROLES,
} from './index';
import { pendingWorkPreview } from './pending-work';
import { careerWorld } from './career.testkit';
import { manualSettings } from './testing';

const world = () => careerWorld({ seed: 'responsibilities' });
const delegatedKeys = (w: World) => RESPONSIBILITY_KEYS.filter((k) => isDelegated(w, k));
/** A career gone manual, the owner holding →WEB-45's default responsibilities. */
function manualWorld() {
  const w = world();
  operate(w, { type: 'settings', settings: { ...settingsOf(w), mode: 'manual' } });
  return w;
}
const withMode = (w: World, mode: GameSettings['mode']) => ({ ...settingsOf(w), mode });

describe('game-owned responsibility and time settings', () => {
  it('starts automatic with every responsibility delegated and the manual choices at their defaults', () => {
    const w = world();
    expect(w.settings).toEqual({
      responsibilities: Object.fromEntries(RESPONSIBILITY_KEYS.map((k) => [k, 'delegated'])),
      manualResponsibilities: {
        manager: 'direct',
        staff: 'delegated',
        contracts: 'direct',
        recruitment: 'direct',
        sales: 'direct',
        academy: 'delegated',
        sponsors: 'delegated',
      },
      mode: 'automatic',
      observations: { matchEve: true, windowOpen: false },
    });
    expect(w.settings).toEqual(defaultSettings());
    expect(RESPONSIBILITY_KEYS).toHaveLength(7);
    expect(delegatedKeys(w)).toEqual(RESPONSIBILITY_KEYS);
  });
  it('restores the manual choices on entering manual and keeps them aside on entering automatic', () => {
    const w = manualWorld();
    expect(w.settings).toEqual({
      responsibilities: manualDefaults(),
      mode: 'manual',
      observations: { matchEve: true, windowOpen: false },
    });
    expect(delegatedKeys(w)).toEqual(['staff', 'academy', 'sponsors']);
    // A mixed map of the owner's own survives a round trip through automatic.
    const mixed = structuredClone(w.settings!);
    mixed.responsibilities.academy = 'direct';
    mixed.responsibilities.recruitment = 'delegated';
    operate(w, { type: 'settings', settings: mixed });
    operate(w, { type: 'settings', settings: withMode(w, 'automatic') });
    expect(delegatedKeys(w)).toEqual(RESPONSIBILITY_KEYS);
    expect(w.settings!.manualResponsibilities).toEqual(mixed.responsibilities);
    operate(w, { type: 'settings', settings: withMode(w, 'manual') });
    expect(w.settings).toEqual(mixed);
  });
  it('takes a change asked for with the entry to manual over the restored choice', () => {
    const w = world();
    const settings = withMode(w, 'manual');
    settings.responsibilities = { ...settings.responsibilities, staff: 'direct' };
    operate(w, { type: 'settings', settings });
    expect(w.settings).toEqual({
      responsibilities: { ...manualDefaults(), staff: 'direct' },
      mode: 'manual',
      observations: { matchEve: true, windowOpen: false },
    });
    // Asked again, the same request puts the same settings in force.
    expect(settingsInForce(w.settings!, w.settings!)).toEqual(w.settings);
  });
  it('puts a request’s own responsibilities in force on entering manual when it carries no manual choices', () => {
    const w = world();
    const settings = manualSettings();
    for (const key of RESPONSIBILITY_KEYS) settings.responsibilities[key] = 'delegated';
    operate(w, { type: 'settings', settings });
    expect(w.settings).toEqual(settings);
    // The mode switch's own request, the settings in force for manual, is one of these.
    const restored = settingsInForce(defaultSettings(), withMode(world(), 'manual'));
    expect(restored.responsibilities).toEqual(manualDefaults());
    expect(settingsInForce(defaultSettings(), restored)).toEqual(restored);
  });
  it('keeps the responsibilities in force as the manual choices on entering automatic', () => {
    const w = manualWorld();
    // Choices carried from elsewhere do not stand for the owner's current ones.
    const settings = {
      ...withMode(w, 'automatic'),
      manualResponsibilities: defaultSettings().responsibilities,
    };
    operate(w, { type: 'settings', settings });
    expect(w.settings!.manualResponsibilities).toEqual(manualDefaults());
  });
  it('refuses a direct responsibility while automatic, before any effect', () => {
    const w = world();
    for (const key of RESPONSIBILITY_KEYS) {
      const settings = structuredClone(w.settings!);
      settings.responsibilities[key] = 'direct';
      const before = JSON.stringify(w);
      expect(() => operate(w, { type: 'settings', settings })).toThrow(AUTOMATIC_DIRECT_MESSAGE);
      expect(JSON.stringify(w)).toBe(before);
    }
  });
  it('keeps the manual choices and every delegation through other automatic changes', () => {
    const w = world();
    const settings = structuredClone(w.settings!);
    settings.observations = { matchEve: false, windowOpen: true };
    operate(w, { type: 'settings', settings });
    expect(w.settings).toEqual(settings);
    // A request that leaves out the manual choices keeps the ones in force.
    const plain = structuredClone(settings);
    delete plain.manualResponsibilities;
    plain.observations = { matchEve: true, windowOpen: false };
    operate(w, { type: 'settings', settings: plain });
    expect(w.settings).toEqual(defaultSettings());
  });
  it('leaves observations to their own choices in either mode', () => {
    const w = world();
    const settings = structuredClone(w.settings!);
    settings.observations = { matchEve: false, windowOpen: true };
    operate(w, { type: 'settings', settings });
    operate(w, { type: 'settings', settings: withMode(w, 'manual') });
    expect(w.settings!.observations).toEqual({ matchEve: false, windowOpen: true });
    operate(w, { type: 'settings', settings: withMode(w, 'automatic') });
    expect(w.settings!.observations).toEqual({ matchEve: false, windowOpen: true });
  });
  it('hands the owner-held work over on entering automatic exactly as delegating it does', () => {
    const w = manualWorld();
    w.cash = w.income = '999999999999';
    w.calendar!.day = 0;
    const player = activePlayers(w)[0];
    player.until = w.year + 1;
    contractTalks(w);
    expect(player.talk).toBeDefined();
    w.calendar!.day = 2;
    const delegating = structuredClone(w),
      switching = structuredClone(w);
    const delegated: GameSettings = {
      ...w.settings!,
      responsibilities: Object.fromEntries(
        RESPONSIBILITY_KEYS.map((k) => [k, 'delegated']),
      ) as GameSettings['responsibilities'],
    };
    const automatic = settingsInForce(w.settings!, withMode(w, 'automatic'));
    expect(pendingWorkPreview(switching, automatic)).toEqual(
      pendingWorkPreview(delegating, delegated),
    );
    expect(pendingWorkPreview(switching, automatic).map((item) => item.key)).toEqual([
      'manager',
      'contracts',
      'recruitment',
      'sales',
    ]);
    operate(delegating, { type: 'settings', settings: delegated });
    operate(switching, { type: 'settings', settings: withMode(switching, 'automatic') });
    expect(activePlayers(switching).some((p) => p.talk)).toBe(false);
    expect(switching.settings).toEqual({
      ...delegated,
      manualResponsibilities: manualDefaults(),
      mode: 'automatic',
    });
    delete delegating.settings;
    delete switching.settings;
    expect(JSON.stringify(switching)).toBe(JSON.stringify(delegating));
  });
  it('reads a save kept before the manual choices were, and puts the rule in force on its next change', () => {
    const legacy = { ...structuredClone(manualSettings()), mode: 'automatic' as const };
    expect(gameSettingsSchema.safeParse(legacy).success).toBe(true);
    expect(manualChoicesOf(legacy)).toEqual(manualDefaults());
    const w = world();
    w.settings = structuredClone(legacy);
    operate(w, {
      type: 'settings',
      settings: {
        ...structuredClone(legacy),
        observations: { matchEve: false, windowOpen: false },
      },
    });
    expect(delegatedKeys(w)).toEqual(RESPONSIBILITY_KEYS);
    expect(w.settings!.manualResponsibilities).toEqual(manualDefaults());
    w.settings = structuredClone(legacy);
    operate(w, { type: 'settings', settings: { ...structuredClone(legacy), mode: 'manual' } });
    expect(w.settings).toEqual(manualSettings());
  });
  it('delegates an older save’s direct work held while automatic, its choices kept, only once', () => {
    const legacy = { ...structuredClone(manualSettings()), mode: 'automatic' as const };
    const w = world();
    w.settings = structuredClone(legacy);
    expect(holdsWorkWhileAutomatic(w)).toBe(true);
    expect(delegateWorkHeldWhileAutomatic(w)).toBe(true);
    expect(w.settings).toEqual(defaultSettings());
    expect(holdsWorkWhileAutomatic(w)).toBe(false);
    expect(delegateWorkHeldWhileAutomatic(w)).toBe(false);
    // Manual direct work and a world without settings are left as they are.
    const manual = manualWorld();
    expect(delegateWorkHeldWhileAutomatic(manual)).toBe(false);
    expect(manual.settings).toEqual(manualSettings());
    expect(holdsWorkWhileAutomatic({})).toBe(false);
    // An ended career is only read, its held work left as it is (→OWNER-16, ECON-24).
    for (const end of [
      { bankrupt: { year: 1950, round: 1, day: 2 } },
      { ended: 'club' as const },
    ]) {
      const ended = { ...world(), ...end };
      ended.settings = structuredClone(legacy);
      const before = JSON.stringify(ended);
      expect(holdsWorkWhileAutomatic(ended)).toBe(false);
      expect(delegateWorkHeldWhileAutomatic(ended)).toBe(false);
      expect(JSON.stringify(ended)).toBe(before);
    }
  });
  it('makes a world built without settings manual, every decision the owner’s', () => {
    const settings = settingsOf({});
    expect(settings.mode).toBe('manual');
    expect(RESPONSIBILITY_KEYS.every((k) => settings.responsibilities[k] === 'direct')).toBe(true);
  });
  it('rejects malformed modes, keys and manual choices', () => {
    const s = defaultSettings();
    expect(gameSettingsSchema.safeParse({ ...s, mode: 'fast' }).success).toBe(false);
    expect(
      gameSettingsSchema.safeParse({
        ...s,
        responsibilities: { ...s.responsibilities, training: 'direct' },
      }).success,
    ).toBe(false);
    expect(
      gameSettingsSchema.safeParse({
        ...s,
        manualResponsibilities: { ...s.manualResponsibilities, contracts: 'owner' },
      }).success,
    ).toBe(false);
    expect(
      gameSettingsSchema.safeParse({ ...s, observations: { matchEve: 1, windowOpen: false } })
        .success,
    ).toBe(false);
  });
  for (const authority of ['direct', 'delegated'] as const) {
    it(`allows manual with match eve off and every responsibility ${authority}`, () => {
      const w = manualWorld(),
        s = manualSettings();
      for (const k of RESPONSIBILITY_KEYS) s.responsibilities[k] = authority;
      s.observations = { matchEve: false, windowOpen: true };
      operate(w, { type: 'settings', settings: s });
      expect(w.settings).toEqual(s);
    });
  }
  it.each(RESPONSIBILITY_KEYS)('changes only %s when all other categories stay direct', (key) => {
    const w = manualWorld(),
      settings = manualSettings();
    for (const category of RESPONSIBILITY_KEYS) settings.responsibilities[category] = 'direct';
    operate(w, { type: 'settings', settings });
    settings.responsibilities[key] = 'delegated';
    operate(w, { type: 'settings', settings });
    expect(delegatedKeys(w)).toEqual([key]);
  });
  it('fills delegated staff posts without changing unrelated authority and keeps owner actions independent', () => {
    const w = manualWorld();
    w.cash = '999999999999';
    const settings = structuredClone(w.settings!);
    settings.responsibilities.staff = 'direct';
    operate(w, { type: 'settings', settings });
    settings.responsibilities.staff = 'delegated';
    operate(w, { type: 'settings', settings });
    expect(STAFF_ROLES.every((role) => coachDelegated(w, role))).toBe(true);
    operate(w, { type: 'release-staff', role: 'scout' });
    expect(w.settings).toEqual(settings);
  });
});
