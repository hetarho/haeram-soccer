import { message as sourceMessage } from '../../contracts/src/messages';
import { clubManager } from './managerMarket';
import type {
  CareerDate,
  Club,
  CareerEmployment,
  CareerRole,
  PersonCareer,
  Player,
  Staff,
  World,
} from '../../contracts/src/types';
import { currentDay } from './calendar';
import { retiredFromFootball } from './coaching';
import { deleteRecords, isDeleted, recordStoreOf } from '../../contracts/src/record-store';
import { deleteLeftPlayerRecords } from './player-records';
import {
  forgetColdPerson,
  hasPerson,
  markHistoric,
  peopleLists,
  peopleOf,
  personOf,
  playingChanged,
  resolvePerson,
  restorePeople,
} from './person-reads';
export {
  forgetColdPerson,
  hasPerson,
  markHistoric,
  peopleOf,
  personIdsWithPrefix,
  personOf,
  playingChanged,
  playingFor,
  resolvePerson,
  restorePeople,
  restorePerson,
} from './person-reads';
const settlementDates = new WeakMap<World, CareerDate>();
/** Rollover skips summer in the live clock; contracts settled at the close keep their actual date. */
export function atCareerDate<T>(w: World, date: CareerDate, settle: () => T): T {
  const previous = settlementDates.get(w);
  settlementDates.set(w, { ...date });
  try {
    return settle();
  } finally {
    if (previous) settlementDates.set(w, previous);
    else settlementDates.delete(w);
  }
}
export const careerDate = (w: World): CareerDate => ({
  ...(settlementDates.get(w) ?? { year: w.year, day: currentDay(w) }),
});
export const compareCareerDates = (a: CareerDate, b: CareerDate) =>
  a.year - b.year || a.day - b.day;
type Registry = NonNullable<World['people']>;
/**
 * The IDs the world's current posts and offers name (→SAVE-32): our manager, our staff, the staff
 * markets' free agents and the pending playing-coach proposals. A person they name keeps a current
 * role whatever his own record says.
 */
export function referencedPeople(w: World): Set<string> {
  const ids = new Set<string>();
  if (w.manager?.person) ids.add(w.manager.person);
  for (const member of w.staff ?? []) if (member.person) ids.add(member.person);
  for (const free of Object.values(w.staffMarket?.free ?? {}))
    for (const member of free ?? []) if (member.person) ids.add(member.person);
  for (const id of Object.keys(w.playingCoachProposals ?? {})) ids.add(id);
  return ids;
}
/**
 * Whether `person` holds a current role, so the engine may still change him and memory keeps him
 * (→SAVE-32): he plays or is free to; he holds a job or a manager beside him; he has a coaching
 * or manager's profile and has not reached the age he retires at (→STAFF-16); a loan is recorded
 * on him; or a current post or offer names him (`referencedPeople`, read once per walk by passing
 * `referenced`). Every scan of `peopleOf` reads only people this holds for, so moving the others
 * out changes no outcome.
 */
export function hasCurrentRole(
  w: World,
  person: PersonCareer,
  referenced: ReadonlySet<string> = referencedPeople(w),
): boolean {
  return (
    person.playing !== 'retired' ||
    person.employment.some((job) => !job.to) ||
    person.mentors.some((mentor) => !mentor.to) ||
    ((!!person.coaching || !!person.management) &&
      !retiredFromFootball(w, person.id, person.born)) ||
    !!person.loan ||
    referenced.has(person.id)
  );
}
/**
 * Removes `ids` from `w.people` once their rows are saved cold (→SAVE-32), keeping everyone
 * else's order, and drops every list read from the registry so the next read sees it without them.
 */
export function releasePeople(w: World, ids: Iterable<string>) {
  const registry = w.people;
  if (!registry) return;
  for (const id of ids) delete registry[id];
  peopleLists.delete(registry);
  playingChanged(w);
  employmentVersions.set(w, (employmentVersions.get(w) ?? 0) + 1);
}
/** An ID an object orders first, as an array index, rather than by insertion. */
const indexLike = (id: string) => /^(0|[1-9]\d*)$/.test(id) && Number(id) < 2 ** 32 - 1;
function enrolled(registry: Registry, person: PersonCareer) {
  const list = peopleLists.get(registry);
  if (!list) return;
  if (indexLike(person.id)) peopleLists.delete(registry);
  else peopleLists.set(registry, [...list, person]);
}
/** Idempotent enrollment; never merge two different people or invent past appearances. */
export function retainPerson(
  w: World,
  player: Player,
  club?: string,
  formerOwn = false,
): PersonCareer {
  const existing = resolvePerson(w, player.id);
  if (existing) {
    if (
      existing.name !== player.name ||
      existing.born !== player.born ||
      existing.professionalism !== player.personality.professionalism ||
      JSON.stringify(existing.qualities) !== JSON.stringify(player.qualities)
    )
      throw new Error(sourceMessage('copy.person_careers.6fe742309a'));
    if (formerOwn) {
      existing.formerOwn = true;
      existing.ownCareer = [...player.career];
      // His time with us is a retained record naming him (→HIST-25).
      existing.historic = true;
    }
    return existing;
  }
  if (!player.qualities) throw new Error(sourceMessage('copy.person_careers.6618b07b14'));
  if (club && !w.clubs.some((c) => c.id === club))
    throw new Error(sourceMessage('copy.person_careers.063ee6cae9'));
  const person: PersonCareer = {
    id: player.id,
    name: player.name,
    born: player.born,
    position: player.position,
    professionalism: player.personality.professionalism,
    qualities: { ...player.qualities },
    playing: player.status === 'retired' ? 'retired' : club ? 'active' : 'released',
    ...(club ? { club } : {}),
    ...(formerOwn ? { formerOwn: true, ownCareer: [...player.career] } : {}),
    employment: [],
    mentors: [],
  };
  // Our own career names him (→HIST-25), and so does a record that linked him before he had a
  // person: the mark follows either.
  if (formerOwn || w.playerRecords?.[player.id]?.linked) person.historic = true;
  (w.people ??= {})[person.id] = person;
  enrolled(w.people, person);
  return person;
}
/** The playing identity a staff record holds for what nobody observed: a middling midfielder. */
const UNOBSERVED_PLAYER = { position: 'CM', grade: 3 } as const;
/**
 * A coach's, chief scout's or 단장's person record (→STAFF-50, HIST-14), made the first time he
 * moves and kept under his staff ID, so his `person` names the same man. No record the world keeps
 * shows him playing: he enters retired from playing, which keeps him out of the playing,
 * retirement and coaching-entry walks, with middling grades for qualities nobody observed. With
 * `held`, a club's derived holder (→STAFF-49) brings his time at that club, open from the season
 * his holder count started (`since`) with no mentor, as nobody watched it; his move then closes
 * it. Idempotent: an existing record is returned as it stands.
 */
export function retainStaffPerson(
  w: World,
  member: Pick<Staff, 'id' | 'name' | 'role' | 'since'> & { born: number },
  held?: string,
): PersonCareer {
  const existing = resolvePerson(w, member.id);
  if (existing) {
    if (existing.name !== member.name || existing.born !== member.born)
      throw new Error(sourceMessage('copy.person_careers.6fe742309a'));
    return existing;
  }
  const person: PersonCareer = {
    id: member.id,
    name: member.name,
    born: member.born,
    position: UNOBSERVED_PLAYER.position,
    professionalism: UNOBSERVED_PLAYER.grade,
    qualities: {
      understanding: UNOBSERVED_PLAYER.grade,
      teaching: UNOBSERVED_PLAYER.grade,
      judgement: UNOBSERVED_PLAYER.grade,
    },
    playing: 'retired',
    employment: [],
    mentors: [],
  };
  (w.people ??= {})[person.id] = person;
  enrolled(w.people, person);
  if (held) {
    // A holder his club named at the close counts from the season ahead, while the close settles on
    // the closing season's last day: his time there starts no later than the move ending it.
    const since = { year: member.since, day: 0 },
      now = careerDate(w);
    openEmployment(
      w,
      person.id,
      member.role,
      held,
      compareCareerDates(since, now) > 0 ? now : since,
      false,
    );
  }
  return person;
}
function heldPerson(w: World, id: string) {
  const person = resolvePerson(w, id);
  if (!person) throw new Error(sourceMessage('copy.person_careers.8e330cf8cd'));
  return person;
}
/**
 * Opens his job of `role` at `club` from `from`. One `observed` false began before anyone watched
 * (`retainStaffPerson`): no manager is recorded beside him from then, as none was seen.
 */
export function openEmployment(
  w: World,
  id: string,
  role: CareerRole,
  club: string,
  from = careerDate(w),
  observed = true,
): CareerEmployment {
  const person = heldPerson(w, id);
  if (!w.clubs.some((c) => c.id === club))
    throw new Error(sourceMessage('copy.person_careers.063ee6cae9'));
  const active = person.employment.filter((job) => !job.to);
  const same = active.find((job) => job.role === role && job.club === club);
  if (same) {
    syncMentorExposure(w, person, from);
    return same;
  }
  if (
    active.some(
      (job) =>
        job.role === role ||
        job.club !== club ||
        (role !== 'player' && job.role !== 'player') ||
        (role === 'player' && ['manager', 'director', 'scout'].includes(job.role)) ||
        (job.role === 'player' && ['manager', 'director', 'scout'].includes(role)),
    )
  )
    throw new Error(sourceMessage('copy.person_careers.4481e925a8'));
  if (role !== 'player' && occupiedPostByOther(w, role, club, id))
    throw new Error(sourceMessage('copy.person_careers.9190eec9ae'));
  if (
    person.employment.some(
      (job) => job.role === role && job.to && compareCareerDates(job.to, from) > 0,
    )
  )
    throw new Error(sourceMessage('copy.person_careers.5f8962da34'));
  const job = { role, club, from: { ...from } };
  // Someone who already coached or had a mentor stays where `coachingPeople` has him (T669).
  const coached =
    person.mentors.length > 0 || person.employment.some((held) => isCoachingRole(held.role));
  person.employment.push(job);
  // A job at our club, playing or on the staff, is a retained record naming him (→HIST-25).
  if (club === w.playerClub) person.historic = true;
  if (isCoachingRole(role) && !coached) coachingIndexesEver.delete(w);
  employmentChanged(w, person, job, true);
  if (observed) syncMentorExposure(w, person, from);
  person.club = club;
  if (role === 'player') {
    person.playing = 'active';
  }
  playingChanged(w);
  return job;
}
export function closeEmployment(w: World, id: string, role: CareerRole, to = careerDate(w)) {
  const person = heldPerson(w, id);
  const job = person.employment.find((job) => !job.to && job.role === role);
  if (!job) return;
  if (compareCareerDates(to, job.from) < 0)
    throw new Error(sourceMessage('copy.person_careers.5f8962da34'));
  job.to = { ...to };
  employmentChanged(w, person, job, false);
  const remaining = person.employment.find((job) => !job.to);
  if (remaining) person.club = remaining.club;
  else delete person.club;
  if (role === 'player') person.playing = 'released';
  playingChanged(w);
  syncMentorExposure(w, person, to);
}

const COACHING_ROLES: readonly CareerRole[] = [
  'assistant',
  'attack',
  'defense',
  'goalkeeping',
  'fitness',
  'youth',
];
export const isCoachingRole = (role: CareerRole) => COACHING_ROLES.includes(role);
const DAY_MS = 86400000;
/** Each year's 1 August as a day number, worked out once a process (T450): it reads only the year. */
const seasonStarts = new Map<number, number>();
function seasonStart(year: number) {
  let day = seasonStarts.get(year);
  if (day === undefined) seasonStarts.set(year, (day = Math.floor(Date.UTC(year, 7, 1) / DAY_MS)));
  return day;
}
export const careerOrdinal = (date: CareerDate) => seasonStart(date.year) + date.day;
export function careerDateFromOrdinal(day: number): CareerDate {
  const date = new Date(day * DAY_MS),
    year = date.getUTCMonth() >= 7 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
  return { year, day: day - Math.floor(Date.UTC(year, 7, 1) / DAY_MS) };
}
type Interval = [number, number];
function union(intervals: Interval[]): Interval[] {
  const result: Interval[] = [];
  for (const [from, to] of intervals
    .filter(([a, b]) => b >= a)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const previous = result.at(-1);
    if (previous && from <= previous[1]) previous[1] = Math.max(previous[1], to);
    else result.push([from, to]);
  }
  return result;
}
function coachingIntervals(person: PersonCareer, at: CareerDate): Interval[] {
  const end = careerOrdinal(at);
  return union(
    person.employment
      .filter((job) => isCoachingRole(job.role) && careerOrdinal(job.from) <= end)
      .map((job) => [careerOrdinal(job.from), Math.min(end, careerOrdinal(job.to ?? at))]),
  );
}
/** A virtual anniversary advances only by the union of actually employed calendar days. */
export function coachingService(person: PersonCareer, at: CareerDate) {
  const { days, first, anniversary } = serviceOf(person, at);
  if (first === undefined) return { days, qualified: false };
  return {
    days,
    first: careerDateFromOrdinal(first),
    virtual: careerDateFromOrdinal(first + days),
    qualified: first + days >= anniversary!,
  };
}
function serviceOf(person: PersonCareer, at: CareerDate) {
  // Without a coaching job he has no service: what the intervals below give him (T450).
  if (!person.employment.some((job) => isCoachingRole(job.role))) return { days: 0 };
  const intervals = coachingIntervals(person, at),
    days = intervals.reduce((sum, [a, b]) => sum + b - a, 0),
    first = intervals[0]?.[0];
  if (first === undefined) return { days };
  const start = new Date(first * DAY_MS),
    anniversary = Math.floor(
      Date.UTC(start.getUTCFullYear() + 3, start.getUTCMonth(), start.getUTCDate()) / DAY_MS,
    );
  return { days, first, anniversary };
}
/**
 * Calendar days of service `person` still lacks at `at` for `coachingService`'s qualification: 0
 * once qualified, none before any service. Service grows by at most a day a calendar day, so he
 * cannot qualify sooner than that many days on while no job is opened (T669).
 */
export function coachingServiceShort(person: PersonCareer, at: CareerDate): number | undefined {
  const { days, first, anniversary } = serviceOf(person, at);
  return first === undefined ? undefined : Math.max(0, anniversary! - (first + days));
}
/** A mutation records the currently shared manager; profiles only read these facts. */
export function syncMentorExposure(w: World, person: PersonCareer, at = careerDate(w)) {
  const job = person.employment.find((job) => !job.to && isCoachingRole(job.role));
  const active = person.mentors.filter((mentor) => !mentor.to);
  if (!job) {
    for (const mentor of active) mentor.to = { ...at };
    return;
  }
  const club = clubById(w, job.club);
  if (!club) return;
  const manager = job.club === w.playerClub ? w.manager : clubManager(w, club);
  if (
    active.length === 1 &&
    active[0].manager === manager.id &&
    active[0].club === job.club &&
    active[0].school === manager.style
  )
    return;
  for (const mentor of active) mentor.to = { ...at };
  // The mentor link names the manager (→HIST-25, STAFF-44): his person is kept with it.
  if (manager.person) markHistoric(w, manager.person);
  person.mentors.push({
    manager: manager.id,
    name: manager.name,
    ...(manager.style ? { school: manager.style } : {}),
    club: job.club,
    from: { ...at },
  });
}
/** Each world's people who ever coached or had a mentor, from `peopleOf`'s list (T450). */
const coachingIndexesEver = new WeakMap<
  World,
  { people: readonly PersonCareer[]; coached: PersonCareer[] }
>();
/**
 * The people who ever held a coaching job or had a mentor, in the registry's order: the only ones
 * whose mentors a sync touches or whom coaching service can qualify (`coachingService`). Rebuilt
 * after anyone joins the registry or opens a coaching job, the only writes that add one.
 */
export function coachingPeople(w: World): readonly PersonCareer[] {
  const people = peopleOf(w);
  let hit = coachingIndexesEver.get(w);
  if (!hit || hit.people !== people) {
    const coached = people.filter(
      (person) =>
        person.mentors.length > 0 || person.employment.some((job) => isCoachingRole(job.role)),
    );
    hit = { people, coached };
    coachingIndexesEver.set(w, hit);
  }
  return hit.coached;
}
/** Each world's people with a coaching profile, from `peopleOf`'s list (T450). */
const profiledIndexes = new WeakMap<
  World,
  { people: readonly PersonCareer[]; profiled: PersonCareer[] }
>();
/**
 * The people with a coaching profile (`coaching`), in the registry's order: the only ones the
 * coaching market can place. Rebuilt after anyone joins the registry or is given a profile
 * (`coachingProfiled`), the only write that adds one.
 */
export function profiledCoaches(w: World): readonly PersonCareer[] {
  const people = peopleOf(w);
  let hit = profiledIndexes.get(w);
  if (!hit || hit.people !== people) {
    hit = { people, profiled: people.filter((person) => person.coaching) };
    profiledIndexes.set(w, hit);
  }
  return hit.profiled;
}
/** Every write of a person's coaching profile ends with this, so `profiledCoaches` reads it. */
export function coachingProfiled(w: World) {
  profiledIndexes.delete(w);
}
const managementIndexes = new WeakMap<
  World,
  { people: readonly PersonCareer[]; profiled: PersonCareer[] }
>();
/** Manager profiles in registry order; employment and eligibility are still read live. */
export function profiledManagers(w: World): readonly PersonCareer[] {
  const people = peopleOf(w);
  let hit = managementIndexes.get(w);
  if (!hit || hit.people !== people) {
    hit = { people, profiled: people.filter((person) => person.management) };
    managementIndexes.set(w, hit);
  }
  return hit.profiled;
}
/** The dated qualification writer calls this whenever it creates a manager profile. */
export function managementProfiled(w: World) {
  managementIndexes.delete(w);
}
export function syncMentorExposures(w: World) {
  // The date each sync would read for itself: nothing in a sync moves it (T450).
  const at = careerDate(w);
  for (const person of coachingPeople(w))
    if (
      person.mentors.some((m) => !m.to) ||
      person.employment.some((job) => !job.to && isCoachingRole(job.role))
    )
      syncMentorExposure(w, person, at);
}
/** Each clubs list by ID, the first of an ID as `find` reads it (T450); a list that grew is read again. */
const clubIndexes = new WeakMap<World['clubs'], { size: number; byId: Map<string, Club> }>();
function clubById(w: World, id: string): Club | undefined {
  let hit = clubIndexes.get(w.clubs);
  if (!hit || hit.size !== w.clubs.length) {
    const byId = new Map<string, Club>();
    for (const club of w.clubs) if (!byId.has(club.id)) byId.set(club.id, club);
    hit = { size: w.clubs.length, byId };
    clubIndexes.set(w.clubs, hit);
  }
  return hit.byId.get(id);
}
export function longestMentor(person: PersonCareer, at: CareerDate) {
  const employed = coachingIntervals(person, at),
    end = careerOrdinal(at);
  const grouped = new Map<
    string,
    {
      manager: string;
      name: string;
      school: NonNullable<PersonCareer['mentors'][number]['school']>;
      spells: Interval[];
      recent: number;
      start: number;
    }
  >();
  for (const mentor of person.mentors) {
    if (!mentor.school) continue;
    const from = careerOrdinal(mentor.from),
      to = Math.min(end, careerOrdinal(mentor.to ?? at));
    if (from > to) continue;
    const actual = employed
      .map(([a, b]) => [Math.max(a, from), Math.min(b, to)] as Interval)
      .filter(([a, b]) => b > a);
    if (!actual.length) continue;
    const entry = grouped.get(mentor.manager) ?? {
      manager: mentor.manager,
      name: mentor.name,
      school: mentor.school,
      spells: [],
      recent: -Infinity,
      start: -Infinity,
    };
    entry.spells.push(...actual);
    entry.recent = Math.max(entry.recent, ...actual.map((i) => i[1]));
    entry.start = Math.max(entry.start, from);
    grouped.set(mentor.manager, entry);
  }
  return [...grouped.values()]
    .map(({ spells, ...mentor }) => ({
      ...mentor,
      days: union(spells).reduce((sum, [a, b]) => sum + b - a, 0),
    }))
    .sort(
      (a, b) =>
        b.days - a.days ||
        b.recent - a.recent ||
        b.start - a.start ||
        (a.manager < b.manager ? -1 : a.manager > b.manager ? 1 : 0),
    )[0];
}

const employmentVersions = new WeakMap<World, number>();
type Posts = Map<CareerRole, Map<string, Set<string>>>;
const postIndexes = new WeakMap<
  World,
  { people: World['people']; version: number; posts: Posts }
>();
function occupiedPostByOther(w: World, role: CareerRole, club: string, person: string) {
  const version = employmentVersions.get(w) ?? 0;
  let hit = postIndexes.get(w);
  if (!hit || hit.people !== w.people || hit.version !== version) {
    const posts: Posts = new Map();
    for (const person of peopleOf(w))
      for (const job of person.employment)
        if (!job.to && job.role !== 'player') {
          let clubs = posts.get(job.role);
          if (!clubs) posts.set(job.role, (clubs = new Map()));
          let occupants = clubs.get(job.club);
          if (!occupants) clubs.set(job.club, (occupants = new Set()));
          occupants.add(person.id);
        }
    hit = { people: w.people, version, posts };
    postIndexes.set(w, hit);
  }
  const occupants = hit.posts.get(role)?.get(club);
  return !!occupants && (occupants.size > 1 || !occupants.has(person));
}
/** Update only an already-valid derived index, after the canonical mutation has succeeded. */
function employmentChanged(w: World, person: PersonCareer, job: CareerEmployment, active: boolean) {
  const previous = employmentVersions.get(w) ?? 0;
  employmentVersions.set(w, previous + 1);
  // Another role's job leaves the active coaching jobs as they were: their index stays (T450).
  // A coaching job that ends leaves the others in their order: the index drops it (T669).
  const coaching = coachingIndexes.get(w);
  if (coaching && coaching.people === w.people && coaching.version === previous) {
    if (!isCoachingRole(job.role)) coaching.version = previous + 1;
    else if (!active) {
      coaching.active = coaching.active.filter((entry) => entry.job !== job);
      coaching.version = previous + 1;
    }
  }
  const hit = postIndexes.get(w);
  if (!hit || hit.people !== w.people || hit.version !== previous) return;
  if (job.role !== 'player') {
    let clubs = hit.posts.get(job.role);
    if (!clubs) hit.posts.set(job.role, (clubs = new Map()));
    let occupants = clubs.get(job.club);
    if (!occupants) clubs.set(job.club, (occupants = new Set()));
    if (active) occupants.add(person.id);
    else occupants.delete(person.id);
    if (!occupants.size) clubs.delete(job.club);
  }
  hit.version = previous + 1;
}
const coachingIndexes = new WeakMap<
  World,
  {
    people: World['people'];
    version: number;
    active: { person: PersonCareer; job: CareerEmployment }[];
  }
>();
/** Derived runtime index; canonical employment remains the single authority. */
export function activeCoachingEmployment(w: World) {
  const version = employmentVersions.get(w) ?? 0,
    hit = coachingIndexes.get(w);
  if (hit && hit.people === w.people && hit.version === version) return hit.active;
  const active: { person: PersonCareer; job: CareerEmployment }[] = [];
  // Only someone who ever coached holds a coaching job (`coachingPeople`, T450).
  for (const person of coachingPeople(w))
    for (const job of person.employment)
      if (!job.to && isCoachingRole(job.role)) active.push({ person, job });
  coachingIndexes.set(w, { people: w.people, version, active });
  return active;
}
export function addCareerYears(date: CareerDate, years: number): CareerDate {
  const from = new Date(careerOrdinal(date) * DAY_MS);
  return careerDateFromOrdinal(
    Math.floor(
      Date.UTC(from.getUTCFullYear() + years, from.getUTCMonth(), from.getUTCDate()) / DAY_MS,
    ),
  );
}

/**
 * Derives the historic marks (→HIST-25) of a supported earlier career once, at its writer
 * activation (→SAVE-10): every person its retained facts already name — our former and current
 * players (`formerOwn`, `ownCareer`), a linked player record, a job at our club and a manager
 * tenure carrying his person — is marked, the cold among them restored first in one pass. Returns
 * how many marks it turned on; nothing else changes and no mark is turned off.
 */
export function deriveHistoricMarks(w: World): number {
  const ids = new Set<string>();
  const own = (person: PersonCareer) =>
    person.formerOwn ||
    !!person.ownCareer ||
    (!!w.playerClub && person.employment.some((job) => job.club === w.playerClub));
  for (const person of peopleOf(w)) if (!person.historic && own(person)) ids.add(person.id);
  for (const [id, record] of Object.entries(w.playerRecords ?? {})) if (record.linked) ids.add(id);
  for (const tenure of w.managerHistory?.tenures ?? []) if (tenure.person) ids.add(tenure.person);
  const store = recordStoreOf(w);
  if (store) {
    for (const row of store.rows('person', { cold: true })) {
      const person = JSON.parse(row.data) as PersonCareer;
      if (!person.historic && own(person)) ids.add(person.id);
    }
    for (const row of store.rows('player_record', { cold: true }))
      if (!w.playerRecords?.[row.key] && (JSON.parse(row.data) as { linked?: boolean }).linked)
        ids.add(row.key);
  }
  const unmarked = [...ids].filter((id) => !personOf(w, id)?.historic && hasPerson(w, id));
  restorePeople(w, unmarked);
  for (const id of unmarked) w.people![id]!.historic = true;
  return unmarked.length;
}

/**
 * Whether a generated squad can derive person `id` again: a representative club's generated player
 * or a vacancy refill (`${club}:vacancy:${slot}:${cohort}`), both named by seed, club and place
 * (→WORLD-6). Such a person is never deleted, so a deleted ID can never be generated again; today
 * he only gets a person by joining our club, which marks him anyway.
 */
function rederivable(w: World): (id: string) => boolean {
  const prefixes = w.clubs.filter((c) => c.representative).map((c) => `${c.id}:`);
  return (id) => id.includes(':vacancy:') || prefixes.some((prefix) => id.startsWith(prefix));
}

/**
 * The season close's deletion by the mark (→HIST-25), run after its playing and staff
 * retirements: everyone without the historic mark who has left football — no playing contract
 * or free agency, no post, no open coaching or management career (`hasCurrentRole`) — leaves the
 * game, in memory and as a cold row, with his player record, its moves and lines
 * (`deleteLeftPlayerRecords`). A marked person stays whole (→HIST-14). Memory and cold rows are
 * read alike, so a career deletes the same people whether or not it was saved in between
 * (→ARCH-5); cold rows go at the next committed save (`deleteRecords`). Returns the deleted IDs.
 */
export function deleteLeavers(w: World): Set<string> {
  const referenced = referencedPeople(w);
  // A free-agent manager is in football, and the save validates that his person exists.
  for (const free of w.managerMarket?.free ?? []) if (free.person) referenced.add(free.person);
  const kept = rederivable(w);
  const leaves = (person: PersonCareer) =>
    !person.historic && !kept(person.id) && !hasCurrentRole(w, person, referenced);
  const gone = new Set<string>();
  for (const person of peopleOf(w)) if (leaves(person)) gone.add(person.id);
  if (gone.size) releasePeople(w, gone);
  const store = recordStoreOf(w);
  if (store) {
    const cold: string[] = [];
    for (const row of store.rows('person', { cold: true })) {
      // A marked person is kept whatever his role, so his text is not parsed.
      if (
        row.data.includes('"historic":true') ||
        w.people?.[row.key] ||
        isDeleted(w, 'person', row.key)
      )
        continue;
      if (leaves(JSON.parse(row.data) as PersonCareer)) cold.push(row.key);
    }
    for (const id of cold) {
      forgetColdPerson(w, id);
      gone.add(id);
    }
    deleteRecords(w, 'person', cold);
  }
  deleteLeftPlayerRecords(w, gone);
  return gone;
}
