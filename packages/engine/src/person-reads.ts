/**
 * Reads of a person wherever the world keeps him (→SAVE-32, →ARCH-36): memory first, then the cold
 * rows of the attached record store, with the registry's cached lists, the restore of a cold person
 * for a write and the historic mark (→HIST-25). A leaf beside the types, so read leaves, the
 * player records and the UI's engine imports reach it without the career writers
 * (`person-careers.ts` re-exports it).
 */
import {
  isDeleted,
  recordReader,
  recordStoreOf,
  type RecordReader,
} from '../../contracts/src/record-store';
import type { PersonCareer, World } from '../../contracts/src/types';

/**
 * Each world's cold persons parsed from its record store, by ID (→SAVE-32). A cold row is
 * immutable while it is cold, so a parse stands until the person is restored to memory
 * (`forgetColdPerson`).
 */
const coldPeople = new WeakMap<World, Map<string, PersonCareer>>();
/** The cold row of `id` in `w`'s attached store, parsed once; rows still held in memory are not. */
function coldPerson(w: World, id: string, read?: RecordReader): PersonCareer | undefined {
  const store = recordStoreOf(w);
  if (!store || isDeleted(w, 'person', id)) return undefined;
  let parsed = coldPeople.get(w);
  const hit = parsed?.get(id);
  if (hit) return hit;
  const row = read ? read(id) : store.get('person', id);
  if (!row?.cold) return undefined;
  const person = JSON.parse(row.data) as PersonCareer;
  if (!parsed) coldPeople.set(w, (parsed = new Map()));
  parsed.set(id, person);
  return person;
}
/** Drops the parse of a cold person brought back into `w.people` (T1014). */
export function forgetColdPerson(w: World, id: string) {
  coldPeople.get(w)?.delete(id);
}
/**
 * The person `id`, wherever the world keeps him: in memory first, else as a cold row of the
 * attached record store (→SAVE-32, →ARCH-36). A read only: a cold person is changed only after
 * he is restored to memory. Only cold rows are read from the store, since every other row is
 * the saved copy of someone memory holds or has removed.
 */
export function personOf(w: World, id: string): PersonCareer | undefined {
  return w.people?.[id] ?? coldPerson(w, id);
}
/** Reads a group of people within one operation, with live world facts still taking precedence. */
export function personReader(w: World, ids: () => Iterable<string>) {
  const read = recordReader(w, 'person', () => {
    const parsed = coldPeople.get(w);
    return [...ids()].filter((id) => !w.people?.[id] && !parsed?.has(id));
  });
  return (id: string) => w.people?.[id] ?? coldPerson(w, id, read);
}
/** Whether the world keeps a person `id`, in memory or as a cold row of its store. */
export function hasPerson(w: World, id: string, read?: RecordReader): boolean {
  if (w.people?.[id]) return true;
  if (isDeleted(w, 'person', id)) return false;
  return !!(read ? read(id) : recordStoreOf(w)?.get('person', id))?.cold;
}
/**
 * The IDs of every person the world keeps starting with `prefix`, in memory or as cold rows:
 * what an ID-uniqueness check reads, so a new person never takes a cold person's ID.
 */
export function personIdsWithPrefix(w: World, prefix: string): Set<string> {
  const ids = new Set<string>();
  for (const id of Object.keys(w.people ?? {})) if (id.startsWith(prefix)) ids.add(id);
  const store = recordStoreOf(w);
  if (store)
    for (const id of store.keysWithPrefix('person', prefix))
      if (!ids.has(id) && !isDeleted(w, 'person', id) && store.get('person', id)?.cold) ids.add(id);
  return ids;
}

type Registry = NonNullable<World['people']>;
/** Each registry's `Object.values`, read once (T450); `retainPerson` replaces it as it enrolls. */
export const peopleLists = new WeakMap<Registry, readonly PersonCareer[]>();
const NOBODY: readonly PersonCareer[] = [];
/**
 * Everyone in `w.people`, in its own order: `Object.values(w.people)` without copying the
 * registry on every read, which a century of retired people made the season's largest history
 * cost (T450). The list is a snapshot, never changed in place, so a caller that enrolls someone
 * while it walks one keeps walking what it read; enrolment goes through `retainPerson`.
 */
export function peopleOf(w: World): readonly PersonCareer[] {
  const registry = w.people;
  if (!registry) return NOBODY;
  let list = peopleLists.get(registry);
  if (!list) peopleLists.set(registry, (list = Object.values(registry)));
  return list;
}
/** Each world's active players by club, from `peopleOf`'s list (T450); dropped as one moves. */
const playingIndexes = new WeakMap<
  World,
  { people: readonly PersonCareer[]; byClub: Map<string, PersonCareer[]> }
>();
/**
 * The people playing for `club` now (`playing` active, `club` it), in the registry's order:
 * `peopleOf(w).filter(...)` read from an index rebuilt after anyone joins the registry or changes
 * whom or whether he plays for (`playingChanged`).
 */
export function playingFor(w: World, club: string): readonly PersonCareer[] {
  const people = peopleOf(w);
  let hit = playingIndexes.get(w);
  if (!hit || hit.people !== people) {
    const byClub = new Map<string, PersonCareer[]>();
    for (const person of people) {
      if (person.playing !== 'active' || person.club === undefined) continue;
      const list = byClub.get(person.club);
      if (list) list.push(person);
      else byClub.set(person.club, [person]);
    }
    hit = { people, byClub };
    playingIndexes.set(w, hit);
  }
  return hit.byClub.get(club) ?? NOBODY;
}
/** Every write of a person's `playing` or `club` ends with this, so `playingFor` reads it. */
export function playingChanged(w: World) {
  playingIndexes.delete(w);
}
/**
 * The person `id` as held in memory, for a writer: a change only lasts on a person `w.people`
 * holds, so a cold person is restored first (`restorePerson`). Every read of someone who may lack
 * a current role goes through `personOf` instead.
 */
export function resolvePerson(w: World, id: string) {
  return w.people?.[id] ?? restorePerson(w, id);
}
/**
 * Brings the cold person `id` back into `w.people` for a write (→SAVE-32): at the place his stored
 * `seq` gives him among those memory holds, so `peopleOf` reads everyone in the order a world that
 * never moved him would. A person already in memory is returned as he is; one the world does not
 * keep returns undefined. He is saved like any current person until he leaves memory again.
 */
export function restorePerson(w: World, id: string): PersonCareer | undefined {
  const held = w.people?.[id];
  if (held) return held;
  const store = recordStoreOf(w);
  const stored = store?.get('person', id);
  if (!store || !stored?.cold || isDeleted(w, 'person', id)) return undefined;
  const person = personOf(w, id)!;
  forgetColdPerson(w, id);
  // Memory holds people in stored `seq` order, then those not saved yet, who came after him.
  const people: Registry = {};
  let placed = false;
  for (const [key, other] of Object.entries(w.people ?? {})) {
    if (!placed) {
      const seq = store.get('person', key)?.seq;
      if (seq === undefined || seq > stored.seq) {
        people[id] = person;
        placed = true;
      }
    }
    people[key] = other;
  }
  if (!placed) people[id] = person;
  w.people = people;
  playingChanged(w);
  return person;
}
/**
 * Brings the cold people `ids` back into `w.people` at once (→SAVE-32), each at the place his
 * stored `seq` gives him, as `restorePerson` places one: the registry is rebuilt once however many
 * come back. IDs memory already holds or the world does not keep cold are skipped.
 */
export function restorePeople(w: World, ids: Iterable<string>) {
  const store = recordStoreOf(w);
  if (!store) return;
  const back: { id: string; seq: number; person: PersonCareer }[] = [];
  for (const id of new Set(ids)) {
    if (w.people?.[id]) continue;
    const stored = store.get('person', id);
    if (!stored?.cold || isDeleted(w, 'person', id)) continue;
    back.push({ id, seq: stored.seq, person: personOf(w, id)! });
    forgetColdPerson(w, id);
  }
  if (!back.length) return;
  back.sort((a, b) => a.seq - b.seq);
  const people: Registry = {};
  let next = 0;
  for (const [key, other] of Object.entries(w.people ?? {})) {
    const seq = store.get('person', key)?.seq;
    while (next < back.length && (seq === undefined || seq > back[next]!.seq))
      people[back[next]!.id] = back[next++]!.person;
    people[key] = other;
  }
  for (; next < back.length; next++) people[back[next]!.id] = back[next]!.person;
  w.people = people;
  playingChanged(w);
}
/**
 * Turns on the historic mark of person `id` (→HIST-25): once a retained record names him he is
 * kept whatever role he holds, and nothing turns it off. A cold person is restored first, since
 * his row is immutable while cold. Idempotent; returns whether the world keeps such a person.
 */
export function markHistoric(w: World, id: string): boolean {
  const person = resolvePerson(w, id);
  if (!person) return false;
  if (!person.historic) person.historic = true;
  return true;
}
