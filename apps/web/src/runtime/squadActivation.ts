import type { World } from '../../../../packages/contracts/src/types';
import {
  attachRecordStore,
  cloneWorld,
  type RecordStore,
} from '../../../../packages/contracts/src/record-store';
import { message } from '../../../../packages/contracts/src/messages';
import { foundSquads } from '../../../../packages/engine/src/persisted-squads';
import { restorePlayerLinks } from '../../../../packages/engine/src/player-records';
import { deriveHistoricMarks } from '../../../../packages/engine/src/person-careers';

/** Writer activation only; an inspection must never call this compatibility step. */
export function adoptSquads(w: World, revised: boolean): World {
  if (w.squads !== undefined) return w;
  const candidate = cloneWorld(w);
  foundSquads(candidate);
  restorePlayerLinks(candidate);
  if (!revised) {
    if (!Number.isSafeInteger(candidate.revision + 1))
      throw new Error(message('copy.host.b53dad7fec'));
    candidate.revision++;
  }
  return candidate;
}

/**
 * Writer activation of an earlier label only (→SAVE-10, HIST-25): the historic marks derived once
 * from what the career already links, reading its cold rows from `store`. `w` itself when no mark
 * turns on; otherwise a copy, its revision moved once unless `revised` already moved it.
 */
export function adoptHistoricMarks(w: World, revised: boolean, store: RecordStore): World {
  const candidate = attachRecordStore(cloneWorld(w), store);
  if (!deriveHistoricMarks(candidate)) return w;
  if (!revised) {
    if (!Number.isSafeInteger(candidate.revision + 1))
      throw new Error(message('copy.host.b53dad7fec'));
    candidate.revision++;
  }
  return candidate;
}
