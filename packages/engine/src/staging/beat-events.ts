import type { StageEvent } from './staging';

/** Each advance contributes only the new events, sometimes completing an earlier beat. */
export function indexBeatEvents(
  events: readonly StageEvent[],
  byBeat = new Map<number, StageEvent[]>(),
): Map<number, StageEvent[]> {
  for (const e of events) {
    const list = byBeat.get(e.beat) ?? [];
    list.push(e);
    byBeat.set(e.beat, list);
  }
  return byBeat;
}
