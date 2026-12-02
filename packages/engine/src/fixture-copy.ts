import type { CareerEmployment, PersonCareer, World } from '../../contracts/src/types';

/**
 * The read-only inputs an unowned fixture consumes (ARCH-6); no campaign execution imports.
 * Fixtures draw their own streams and read disjoint clubs in a round. Persisted squads are
 * replicated per club by the runtime channel.
 */
export const FIXTURE_READ_KEYS = [
  'calendar',
  'clubs',
  'discipline',
  'freeAgents',
  'managerMarket',
  'matchModel',
  'people',
  'playerClub',
  'seed',
  'squads',
  'year',
] as const satisfies readonly (keyof World)[];
export type FixtureReadKey = (typeof FIXTURE_READ_KEYS)[number];
/**
 * Active roster identities need these fields and their player jobs of the season
 * (`seasonPlayerJobs`); inactive people only reserve their IDs.
 */
export const FIXTURE_PERSON_READ_KEYS = [
  'id',
  'name',
  'born',
  'position',
  'professionalism',
  'qualities',
  'origin',
  'playing',
  'club',
] as const satisfies readonly (keyof PersonCareer)[];
export type FixtureReadPerson = Pick<PersonCareer, 'id' | 'playing'> & Partial<PersonCareer>;
export type FixtureReadCopy = Omit<Pick<World, FixtureReadKey>, 'people' | 'freeAgents'> & {
  people?: Record<string, FixtureReadPerson>;
  /** Only who the free agents are: their old clubs' generated places stay empty (→CLUB-49). */
  freeAgents?: { id: string }[];
};

/**
 * An active person's player jobs that began or ended in season `year`: all a refill reads of his
 * career (whether a sale or a loan emptied his old place this season, →WORLD-6), and all a
 * fixture's copy carries of it.
 */
export function seasonPlayerJobs(
  person: { employment?: readonly CareerEmployment[] },
  year: number,
): CareerEmployment[] {
  return (person.employment ?? []).filter(
    (job) => job.role === 'player' && (job.from.year === year || job.to?.year === year),
  );
}

function copyPersonField<K extends (typeof FIXTURE_PERSON_READ_KEYS)[number]>(
  row: FixtureReadPerson,
  person: PersonCareer,
  key: K,
) {
  if (key in person) row[key] = person[key];
}

/**
 * The copy a helper computes a round's other fixtures from. Its people are those in memory only:
 * an inactive one is a stub that just reserves his ID, and a person kept only as a cold row of
 * the record store (→SAVE-32) is absent. A helper reads people only for stored-squad clubs
 * (season.ts sends it no other round), where every read asks after active people alone
 * (`playingFor`, `soldThisSeason`), so an absent ID reads exactly as a retired stub.
 */
export function readCopy(w: World): FixtureReadCopy {
  const copy: Partial<Record<FixtureReadKey, unknown>> = {};
  for (const key of FIXTURE_READ_KEYS)
    if (key in w && key !== 'people' && key !== 'freeAgents') copy[key] = w[key];
  if (w.freeAgents) copy.freeAgents = w.freeAgents.map(({ id }) => ({ id }));
  if (w.people)
    copy.people = Object.fromEntries(
      Object.entries(w.people).map(([id, person]) => {
        const row: FixtureReadPerson = { id: person.id, playing: person.playing };
        if (person.playing === 'active') {
          for (const key of FIXTURE_PERSON_READ_KEYS) copyPersonField(row, person, key);
          const jobs = seasonPlayerJobs(person, w.year);
          if (jobs.length) row.employment = jobs;
        }
        return [id, row];
      }),
    );
  return copy as FixtureReadCopy;
}

/**
 * Inputs of stored matchday selection and representative squad generation, in registry order:
 * `rosterContext` and the stored squads. Changes to those builders must update this signature
 * and its parity cases. Stored player changes require a fresh matchday choice.
 */
export function fixtureRosterKey(copy: FixtureReadCopy): string {
  return JSON.stringify([...rosterContext(copy), copy.squads]);
}
/**
 * `fixtureRosterKey` without the squads' contents: equal context and equal per-club squad texts in
 * equal order are exactly an equal key, so a writer that already serialized each squad compares
 * those texts instead of serializing every squad again (whether squads exist stays in here).
 */
export function fixtureRosterContext(copy: FixtureReadCopy): string {
  return JSON.stringify(rosterContext(copy));
}

/** The inputs outside the people and squad registries, shared by the key and the replica. */
export function fixtureRosterHeader(copy: FixtureReadCopy) {
  return [
    copy.seed,
    copy.year,
    copy.squads !== undefined,
    copy.clubs.map((c) => [c.id, c.country, c.strength, c.tier]),
    (copy.freeAgents ?? []).map((p) => p.id),
  ] as const;
}

/** Takes the person's roster inputs in their declared order, including absent fields. */
export function fixtureRosterPerson(person: FixtureReadPerson) {
  return person.playing === 'active'
    ? [...FIXTURE_PERSON_READ_KEYS.map((key) => person[key]), person.employment]
    : [person.id, person.playing];
}

function rosterContext(copy: FixtureReadCopy) {
  const [seed, year, hasSquads, clubs, freeAgents] = fixtureRosterHeader(copy);
  return [
    seed,
    year,
    hasSquads,
    clubs,
    Object.values(copy.people ?? {}).map(fixtureRosterPerson),
    freeAgents,
  ];
}
