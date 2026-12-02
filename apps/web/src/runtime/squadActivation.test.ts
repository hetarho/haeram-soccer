import { describe, expect, it } from 'vitest';
import type { RecordStore } from '../../../../packages/contracts/src/record-store';
import type { World } from '../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../packages/engine/src/career.testkit';
import { activePlayers, contractTalks, operate } from '../../../../packages/engine/src/index';
import {
  allDelegated,
  defaultSettings,
  manualDefaults,
} from '../../../../packages/engine/src/responsibilities';
import { manualSettings } from '../../../../packages/engine/src/testing';
import { adoptAutomaticDelegation } from './squadActivation';

/** A database holding no cold rows: the test careers keep every record in memory. */
const empty: RecordStore = {
  get: () => undefined,
  has: () => false,
  keysWithPrefix: () => [],
  rows: () => [],
  count: () => 0,
  write: () => {},
  meta: () => ({}),
  close: () => {},
};
/**
 * A save from before automatic mode delegated everything (→WEB-120): automatic with a new game's
 * old owner-held responsibilities (→WEB-45), a contract talk waiting for the owner.
 */
function legacySave() {
  const w = careerWorld({ country: 'ENG', seed: 'automatic-legacy' });
  w.cash = w.income = '999999999999';
  w.settings = { ...manualSettings(), mode: 'automatic' };
  w.calendar = { day: 0 };
  activePlayers(w)[0].until = w.year + 1;
  contractTalks(w);
  expect(activePlayers(w).some((p) => p.talk)).toBe(true);
  w.calendar.day = 2;
  return w;
}
const withoutRevision = (w: World) => JSON.stringify({ ...w, revision: 0 });

describe('automatic delegation at load (→WEB-120)', () => {
  it('delegates an older automatic save’s direct work as a delegation would, keeping its choices', () => {
    const w = legacySave(),
      before = JSON.stringify(w);
    const adopted = adoptAutomaticDelegation(w, false, empty);
    expect(JSON.stringify(w)).toBe(before);
    expect(adopted).not.toBe(w);
    expect(adopted.revision).toBe(w.revision + 1);
    expect(adopted.settings).toEqual(defaultSettings());
    expect(adopted.settings!.manualResponsibilities).toEqual(manualDefaults());
    // The waiting talk went to the staff, exactly as delegating it in play would have.
    expect(activePlayers(adopted).some((p) => p.talk)).toBe(false);
    const delegating = structuredClone(w);
    operate(delegating, {
      type: 'settings',
      settings: { ...delegating.settings!, responsibilities: allDelegated() },
    });
    expect(withoutRevision(adopted)).toBe(withoutRevision(delegating));
    // Once delegated it is left alone, and a revision another upgrade moved moves no further.
    expect(adoptAutomaticDelegation(adopted, false, empty)).toBe(adopted);
    expect(adoptAutomaticDelegation(w, true, empty).revision).toBe(w.revision);
  });
  it('leaves an ended older automatic career as it is, its held work untouched (→OWNER-16)', () => {
    for (const end of [
      { bankrupt: { year: 1950, round: 1, day: 2 } },
      { ended: 'owner' as const },
    ]) {
      const w = { ...legacySave(), ...end } as World,
        before = JSON.stringify(w);
      expect(adoptAutomaticDelegation(w, false, empty)).toBe(w);
      expect(JSON.stringify(w)).toBe(before);
      expect(activePlayers(w).some((p) => p.talk)).toBe(true);
    }
  });
  it('leaves current automatic, manual and settings-less careers as they are', () => {
    const automatic = careerWorld({ country: 'ENG', seed: 'automatic-current' });
    expect(adoptAutomaticDelegation(automatic, false, empty)).toBe(automatic);
    const manual = { ...automatic, settings: manualSettings() } as World;
    expect(adoptAutomaticDelegation(manual, false, empty)).toBe(manual);
    const unset = { ...automatic, settings: undefined } as World;
    expect(adoptAutomaticDelegation(unset, false, empty)).toBe(unset);
  });
});
