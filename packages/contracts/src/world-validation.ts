// World validation: parses a persisted world and checks the consistency its shapes cannot express.
import { message as sourceMessage } from './messages';
import type { RecordStore } from './record-store';
import type { SponsorSlot, World } from './types';
import { PD, TD } from './detail';
import { assertIdentityFormatVersions } from './identitySchema';
import { assertMatchModelFormat } from './match-model';
import { zodParse } from './zod-parse';
// Bindings of schema.ts are read only inside functions: schema.ts re-exports this module, so the
// two import each other and a top-level read could see an uninitialised binding.
import { personCareerSchema, sponsorContract, worldSchema } from './schema';
/** The record's player lines of one side: all of them unless `lineCounts` splits home from away. */
function sideLines(m: World['ownMatches'][number], side: 0 | 1) {
  if (!m.lineCounts) return m.players;
  return side === 0 ? m.players.slice(0, m.lineCounts[0]) : m.players.slice(m.lineCounts[0]);
}
/**
 * Advanced counters exist for every saved player or for none, and never exceed the counters they
 * refine: each shot has at most one key pass, completions never exceed attempts. With every own
 * line saved (`lineCounts`, or the eleven of the duel chain) the own players add up to the side.
 */
function detailConsistent(m: World['ownMatches'][number], side: 0 | 1) {
  const withDetail = m.players.filter((p) => p.detail).length;
  if (!m.detail) return withDetail === 0;
  if (withDetail !== m.players.length) return false;
  for (const s of [0, 1] as const) {
    const t = m.detail[s],
      row = m.metrics[s];
    if (
      t[TD.keyPasses] > row[4] ||
      t[TD.bigChancesScored] > t[TD.bigChances] ||
      t[TD.bigChancesScored] > row[0] ||
      t[TD.bigChances] > t[TD.boxShots] ||
      t[TD.boxShots] > row[4] ||
      t[TD.finalThirdCompleted] > t[TD.finalThirdPasses] ||
      t[TD.finalThirdPasses] > row[2] ||
      t[TD.progressivePasses] > row[3] ||
      t[TD.takeOns] < row[8] ||
      t[TD.buildUpPasses] > row[2] ||
      t[TD.crossesCompleted] > t[TD.crosses] ||
      t[TD.throughBallsCompleted] > t[TD.throughBalls] ||
      t[TD.penaltiesScored] > t[TD.penalties]
    )
      return false;
  }
  for (const p of m.players) {
    const d = p.detail!;
    if (
      d[PD.finalThirdCompleted] > d[PD.finalThirdPasses] ||
      d[PD.bigChancesCreated] > d[PD.keyPasses] ||
      d[PD.takeOns] < p.metrics[8] ||
      d[PD.xg] > 80 * p.metrics[4] ||
      d[PD.xa] > 80 * d[PD.keyPasses] ||
      d[PD.crossesCompleted] > d[PD.crosses] ||
      d[PD.throughBallsCompleted] > d[PD.throughBalls]
    )
      return false;
  }
  if (!m.lineCounts && m.players.length !== 11) return true;
  const own = sideLines(m, side),
    team = m.detail[side],
    sum = (index: number) => own.reduce((n, p) => n + p.detail![index], 0);
  return (
    sum(PD.keyPasses) === team[TD.keyPasses] &&
    sum(PD.yellowCards) === team[TD.yellowCards] &&
    sum(PD.redCards) === team[TD.redCards]
  );
}
/** Catalog facts a load needs to bring older rules forward; contracts never import catalogs (→ARCH-4). */
export interface LoadCatalog {
  /** Season year a sponsor slot opens in a country (→ECON-8). */
  sponsorSlotOpens(country: string, slot: SponsorSlot): number;
}
/**
 * Rules before 1.16 kept one sponsor (→SAVE-10): it becomes the 메인 스폰서 contract, or the 지역
 * 후원 one before the shirt slot opens in the club's country, keeping its amounts and end.
 */
function legacySponsor(w: World, country: string, catalog: LoadCatalog | undefined) {
  const sponsor = w.sponsor!;
  if (!catalog) throw new Error(sourceMessage('copy.schema.a283d01329'));
  // Those offers ran four seasons when exclusive and two otherwise.
  const from = Math.min(w.year, sponsor.until - (sponsor.kind === 'exclusive' ? 4 : 2));
  const contract = sponsorContract.safeParse({
    slot: catalog.sponsorSlotOpens(country, 'shirt') <= w.year ? 'shirt' : 'local',
    name: sponsor.name,
    kind: sponsor.kind,
    annual: sponsor.annual,
    bonus: sponsor.bonus,
    from,
    until: sponsor.until,
    lastPaid: sponsor.lastPaid,
    index: sponsor.index,
  });
  if (!contract.success) throw new Error(sourceMessage('copy.schema.bf5c6b4960'));
  delete w.sponsor;
  w.sponsors = [...(w.sponsors || []), contract.data];
}

/** `catalog` is needed only for a world from rules before 1.16 that has a sponsor. */
function scorerClubsValid<C extends string | number>(
  scorer: {
    club: C;
    goals: number;
    appearances: number;
    clubs?: { club: C; goals: number; appearances: number }[];
  },
  exists: (club: C) => boolean,
) {
  const parts = scorer.clubs;
  return (
    !parts ||
    (new Set(parts.map((p) => p.club)).size === parts.length &&
      parts.some((p) => p.club === scorer.club) &&
      parts.every((p) => exists(p.club)) &&
      parts.reduce((sum, p) => sum + p.goals, 0) === scorer.goals &&
      parts.reduce((sum, p) => sum + p.appearances, 0) === scorer.appearances)
  );
}

export function validateWorld(
  input: unknown,
  catalog?: LoadCatalog,
  store?: Pick<RecordStore, 'get'>,
): World {
  assertIdentityFormatVersions(input);
  assertMatchModelFormat(input);
  const w = zodParse(worldSchema, input);
  type Person = NonNullable<typeof w.people>[string];
  // A person memory no longer holds resolves through his cold row in the game's store (→SAVE-32).
  const coldPeople = new Map<string, Person | undefined>();
  const personAt = (key: string): Person | undefined => {
    const held = w.people?.[key];
    if (held || !store) return held;
    if (!coldPeople.has(key)) {
      const row = store.get('person', key);
      coldPeople.set(key, row?.cold ? personCareerSchema.parse(JSON.parse(row.data)) : undefined);
    }
    return coldPeople.get(key);
  };
  // Cursors count every own match, earlier seasons' cold ones too (→SAVE-32).
  const ownMatchCount = (w.ownMatchesBase ?? 0) + w.ownMatches.length;
  const eventCount = (w.eventsBase ?? 0) + w.events.length;
  if (
    w.careerReads &&
    (w.careerReads.matches > ownMatchCount ||
      w.careerReads.events > eventCount ||
      w.careerReads.history > (w.historyBase ?? 0) + w.history.length ||
      w.careerReads.year > w.year)
  )
    throw new Error(sourceMessage('copy.schema.5c0f9fda74'));
  if (w.newsJournal) {
    const j = w.newsJournal;
    if (
      j.matches > ownMatchCount ||
      j.events > eventCount ||
      j.year > w.year ||
      new Set(j.years).size !== j.years.length ||
      Object.keys(j.seasons).some((year) => !j.years.includes(Number(year))) ||
      j.years.some(
        (year, i) =>
          year > w.year ||
          (i > 0 && year <= j.years[i - 1]) ||
          // A season's bucket that left memory is its cold row in the game's store (→SAVE-32).
          (!j.seasons[year] && !store?.get('news_bucket', String(year))?.cold) ||
          j.seasons[year]?.some((item) => item.year !== year) ||
          (j.seasons[year] &&
            new Set(j.seasons[year].map((item) => item.id)).size !== j.seasons[year].length),
      )
    )
      throw new Error(sourceMessage('copy.schema.d80020f916'));
  }
  // SAVE-25: the parse strips an older save's owner lineup and tactic requests (`lineup`,
  // `requested`, the manager's `lastRequest`, `requestHistory`, `pending` and `conflicts`).
  // An older save's coaches kept the strain and suggestion timing of withdrawn orders.
  for (const member of w.staff ?? []) {
    const legacy = member as typeof member & { strain?: unknown; asked?: unknown };
    delete legacy.strain;
    delete legacy.asked;
  }
  // An older save kept the owner's coaching encouragement with a player's intention.
  for (const person of Object.values(w.people ?? {}))
    if (person.intention) delete (person.intention as { encouraged?: unknown }).encouraged;
  const ids = new Set(w.clubs.map((c) => c.id));
  const dateNumber = (date: { year: number; day: number }) => date.year * 366 + date.day;
  const today = { year: w.year, day: w.calendar?.day ?? w.round * 7 };
  if (w.npcMarketAt && dateNumber(w.npcMarketAt) > dateNumber(today))
    throw new Error(sourceMessage('copy.packing.5ccd8ed532'));
  for (const [playerId, record] of Object.entries(w.playerRecords ?? {})) {
    const lines = new Set<string>();
    for (const line of record.lines ?? []) {
      const key = `${line.year}:${line.club}`;
      if (
        !ids.has(line.club) ||
        line.year > w.year ||
        lines.has(key) ||
        (line.cleanSheets !== undefined && line.cleanSheets > line.appearances)
      )
        throw new Error(sourceMessage('copy.packing.5ccd8ed532'));
      lines.add(key);
    }
    if (
      record.retired &&
      (record.retired.profile.id !== playerId ||
        record.retired.year > w.year ||
        (record.retired.club !== undefined && !ids.has(record.retired.club)))
    )
      throw new Error(sourceMessage('copy.packing.5ccd8ed532'));
    let previous: (typeof record.moves)[number] | undefined;
    for (const move of record.moves) {
      if (
        !ids.has(move.from) ||
        !ids.has(move.to) ||
        move.from === move.to ||
        dateNumber(move) > dateNumber(today) ||
        (previous && (dateNumber(move) < dateNumber(previous) || previous.to !== move.from))
      )
        throw new Error(sourceMessage('copy.packing.5ccd8ed532'));
      previous = move;
    }
    if (
      record.loan &&
      (!ids.has(record.loan.club) || !previous?.loan || previous.from !== record.loan.club)
    )
      throw new Error(sourceMessage('copy.packing.5ccd8ed532'));
  }
  for (const [club, results] of Object.entries(w.recentResults ?? {})) {
    const seen = new Set<string>();
    if (!ids.has(club)) throw new Error(sourceMessage('copy.schema.df9beb0eea'));
    for (const result of results) {
      if (
        !result.score ||
        seen.has(result.id) ||
        !ids.has(result.home) ||
        !ids.has(result.away) ||
        result.home === result.away ||
        (result.home !== club && result.away !== club) ||
        result.year > w.year
      )
        throw new Error(sourceMessage('copy.schema.d86d874582'));
      seen.add(result.id);
    }
  }
  for (const [key, proposal] of Object.entries(w.playingCoachProposals || {})) {
    if (key !== proposal.person || !personAt(key))
      throw new Error(sourceMessage('copy.schema.08db35d6c8'));
    if (
      BigInt(proposal.totalWage) !== BigInt(proposal.playerWage) + BigInt(proposal.coachWage) ||
      BigInt(proposal.upfront) !== BigInt(proposal.fee) + BigInt(proposal.replacement)
    )
      throw new Error(sourceMessage('copy.schema.66925a0aed'));
  }
  const occupied = new Set<string>();
  const mediationIds = new Set<string>(),
    mediationKeys = new Set<string>();
  for (const mediation of w.mediations ?? []) {
    if (
      mediationIds.has(mediation.id) ||
      mediationKeys.has(mediation.key) ||
      dateNumber(mediation.created) > w.year * 366 + (w.calendar?.day ?? w.round * 7) ||
      !mediation.manager.name ||
      !mediation.director.name ||
      mediation.manager.id === mediation.director.id ||
      (mediation.target.kind === 'upgrade' &&
        (mediation.target.slot === undefined || !mediation.target.position)) ||
      (mediation.resolution &&
        (dateNumber(mediation.resolution.at) < dateNumber(mediation.created) ||
          dateNumber(mediation.resolution.at) > w.year * 366 + (w.calendar?.day ?? w.round * 7))) ||
      (mediation.status === 'resolved') !== !!mediation.resolution
    )
      throw new Error(sourceMessage('copy.schema.fd784f2dba'));
    mediationIds.add(mediation.id);
    mediationKeys.add(mediation.key);
  }
  const promiseIds = new Set<string>();
  for (const promise of w.promises ?? []) {
    if (
      promiseIds.has(promise.id) ||
      !mediationIds.has(promise.mediation) ||
      dateNumber(promise.deadline) < dateNumber(promise.created) ||
      (promise.resolved && dateNumber(promise.resolved) < dateNumber(promise.created)) ||
      (promise.status !== 'pending') !== !!promise.resolved
    )
      throw new Error(sourceMessage('copy.schema.207d4bbc48'));
    promiseIds.add(promise.id);
  }
  for (const mediation of w.mediations ?? [])
    if (mediation.resolution?.promise && !promiseIds.has(mediation.resolution.promise))
      throw new Error(sourceMessage('copy.schema.ad5a8a8ef9'));
  for (const arrival of w.recruitmentArrivals ?? [])
    if (
      dateNumber(arrival.at) > w.year * 366 + (w.calendar?.day ?? w.round * 7) ||
      !arrival.positions[arrival.position]
    )
      throw new Error(sourceMessage('copy.schema.cf04608c1a'));
  const beforeToday = (at: { year: number; day: number }) => dateNumber(at) <= dateNumber(today);
  const isCoach = (role: string) => !['player', 'manager', 'director', 'scout'].includes(role);
  const arrivalKeys = new Set<string>();
  for (const arrival of w.recruitmentArrivals ?? []) {
    const key = `${arrival.player}:${arrival.at.year}:${arrival.at.day}`;
    if (
      !personAt(arrival.player) ||
      personAt(arrival.player)!.name !== arrival.name ||
      arrivalKeys.has(key)
    )
      throw new Error(sourceMessage('copy.schema.25021cbb1f'));
    arrivalKeys.add(key);
  }
  const outstanding = new Set<string>();
  const targetKey = (target: { kind: string; line: string; slot?: number; position?: string }) =>
    target.kind === 'short' ? `line:${target.line}` : `slot:${target.slot}:${target.position}`;
  for (const promise of w.promises ?? []) {
    const mediation = w.mediations!.find((m) => m.id === promise.mediation)!;
    const year = mediation.created.year + (mediation.window === 'winter' ? 1 : 0);
    const day =
      mediation.window === 'summer'
        ? Math.round((Date.UTC(year + 1, 1, 1) - Date.UTC(year, 7, 1)) / 86400000)
        : 31;
    if (
      !beforeToday(promise.created) ||
      (promise.resolved && !beforeToday(promise.resolved)) ||
      promise.deadline.year !== year ||
      promise.deadline.day !== day ||
      promise.manager.id !== mediation.manager.id ||
      promise.director.id !== mediation.director.id ||
      targetKey(promise.target) !== targetKey(mediation.target) ||
      dateNumber(promise.created) < dateNumber(mediation.created)
    )
      throw new Error(sourceMessage('copy.schema.45fe80261d'));
    const key = `${promise.manager.id}:${targetKey(promise.target)}`;
    if (promise.status === 'pending') {
      if (outstanding.has(key)) throw new Error(sourceMessage('copy.schema.239cdfb4e3'));
      outstanding.add(key);
    }
    if (promise.status === 'fulfilled') {
      const arrival = (w.recruitmentArrivals ?? []).find(
        (a) =>
          a.player === promise.arrival?.player &&
          dateNumber(a.at) === dateNumber(promise.arrival!.at),
      );
      if (
        !arrival ||
        dateNumber(arrival.at) < dateNumber(promise.created) ||
        dateNumber(arrival.at) > dateNumber(promise.deadline) ||
        (promise.target.position
          ? (arrival.positions[promise.target.position] ?? 0) < 2
          : !(
              (promise.target.line === 'GK' && arrival.position === 'GK') ||
              (promise.target.line === 'DF' &&
                ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(arrival.position)) ||
              (promise.target.line === 'MF' &&
                ['DM', 'CM', 'AM', 'LM', 'RM'].includes(arrival.position)) ||
              (promise.target.line === 'FW' && ['LW', 'RW', 'ST'].includes(arrival.position))
            ))
      )
        throw new Error(sourceMessage('copy.schema.2f65a2ea89'));
    } else if (promise.arrival) throw new Error(sourceMessage('copy.schema.e1188c505d'));
  }
  for (const [key, person] of Object.entries(w.people || {})) {
    if (
      key !== person.id ||
      person.born > w.year ||
      (person.club && !ids.has(person.club)) ||
      (person.origin && !ids.has(person.origin.club)) ||
      (person.loan?.club && !ids.has(person.loan.club))
    )
      throw new Error(sourceMessage('copy.schema.dc0d6c76fb'));
    const roles = new Set<string>();
    for (const job of person.employment) {
      if (
        !ids.has(job.club) ||
        !beforeToday(job.from) ||
        (job.to && !beforeToday(job.to)) ||
        job.from.year < person.born ||
        (job.wage === undefined) !== (job.currency === undefined) ||
        (job.to && dateNumber(job.to) < dateNumber(job.from)) ||
        (job.contractUntil && dateNumber(job.contractUntil) < dateNumber(job.from)) ||
        (job.to && job.contractUntil && dateNumber(job.to) > dateNumber(job.contractUntil))
      )
        throw new Error(sourceMessage('copy.schema.207069af4a'));
      if (!job.to) {
        if (
          job.club !== person.club ||
          (job.role !== 'player' && [...roles].some((role) => role !== 'player')) ||
          (job.role === 'player' && [...roles].some((role) => !isCoach(role))) ||
          (job.role !== 'player' && !isCoach(job.role) && roles.has('player')) ||
          roles.has(job.role) ||
          (job.role === 'manager' && [...roles].some((role) => role !== 'player')) ||
          (job.role !== 'player' && job.role !== 'manager' && roles.has('manager'))
        )
          throw new Error(sourceMessage('copy.schema.33e1676423'));
        roles.add(job.role);
        if (job.role !== 'player') {
          const post = `${job.club}:${job.role}`;
          if (
            job.club === w.playerClub &&
            (job.role === 'manager'
              ? w.manager.person !== person.id
              : !w.staff?.some((member) => member.person === person.id && member.role === job.role))
          )
            throw new Error(sourceMessage('copy.schema.86e4177746'));
          if (occupied.has(post)) throw new Error(sourceMessage('copy.schema.23bd0edad3'));
          occupied.add(post);
        }
      }
    }
    // Every pair of jobs, each job's dates read once: a long career holds 40 jobs.
    const starts = person.employment.map((job) => dateNumber(job.from));
    const ends = person.employment.map((job) => dateNumber(job.to ?? today));
    for (let a = 0; a < person.employment.length; a++)
      for (let b = a + 1; b < person.employment.length; b++) {
        if (!(Math.max(starts[a], starts[b]) < Math.min(ends[a], ends[b]))) continue;
        const left = person.employment[a],
          right = person.employment[b];
        const playingCoach =
          left.club === right.club &&
          ((left.role === 'player' && isCoach(right.role)) ||
            (right.role === 'player' && isCoach(left.role)));
        if (!playingCoach) throw new Error(sourceMessage('copy.schema.2e81209877'));
      }
    if (
      (person.retirement?.at &&
        dateNumber(person.retirement.at) < dateNumber(person.retirement.announced)) ||
      (person.retirement && person.retirement.year < person.retirement.announced.year)
    )
      throw new Error(sourceMessage('copy.schema.7c19060b7e'));
    for (const at of [
      person.intention?.at,
      person.retirement?.announced,
      person.retirement?.at,
      person.coaching?.at,
      person.management?.at,
    ])
      if (at && (!beforeToday(at) || at.year < person.born))
        throw new Error(sourceMessage('copy.schema.44a9a910d7'));
    for (const exposure of person.mentors)
      if (
        !ids.has(exposure.club) ||
        !beforeToday(exposure.from) ||
        (exposure.to && !beforeToday(exposure.to)) ||
        (exposure.to && dateNumber(exposure.to) < dateNumber(exposure.from))
      )
        throw new Error(sourceMessage('copy.schema.9e9554ba46'));
  }
  for (const player of [...w.players, ...(w.academy?.players || [])]) {
    const person = personAt(player.id);
    if (player.joined !== undefined && (player.joined < player.born || player.joined > w.year))
      throw new Error(sourceMessage('copy.schema.4df6c52871'));
    if (w.people && player.qualities && !person)
      throw new Error(sourceMessage('copy.schema.36e8f15607'));
    if (
      person &&
      player.status === 'active' &&
      !person.employment.some(
        (job) => job.role === 'player' && !job.to && job.club === w.playerClub,
      )
    )
      throw new Error(sourceMessage('copy.schema.bd60052307'));
    if (
      person &&
      (person.name !== player.name ||
        person.born !== player.born ||
        person.professionalism !== player.personality.professionalism ||
        JSON.stringify(person.qualities) !== JSON.stringify(player.qualities))
    )
      throw new Error(sourceMessage('copy.schema.25325b6c22'));
  }
  for (const member of [w.manager, ...(w.staff || []), ...(w.managerMarket?.free || [])]) {
    if (!member.person) continue;
    const person = personAt(member.person);
    if (
      !person ||
      person.id !== member.id ||
      person.name !== member.name ||
      person.born !== member.born
    )
      throw new Error(sourceMessage('copy.schema.c12bc1d3e6'));
  }

  for (const member of [w.manager, ...(w.staff ?? [])]) {
    if (!member.person) continue;
    const role = 'role' in member ? member.role : 'manager';
    if (
      !personAt(member.person)?.employment.some(
        (job) => !job.to && job.club === w.playerClub && job.role === role,
      )
    )
      throw new Error(sourceMessage('copy.schema.e87876585b'));
  }
  if (ids.size !== w.clubs.length || !ids.has(w.playerClub))
    throw new Error(sourceMessage('copy.schema.98a25ad507'));
  const seasonDays = (Date.UTC(w.year + 1, 7, 1) - Date.UTC(w.year, 7, 1)) / 86400000;
  if (
    w.calendar &&
    (w.calendar.day >= seasonDays || w.round !== Math.min(46, Math.floor(w.calendar.day / 7)))
  )
    throw new Error(sourceMessage('copy.schema.4e233965db'));
  const snapshotKeys = new Set<string>();
  for (const s of w.rankHistory || []) {
    const key = `${s.year}:${s.round}:${s.tier}:${s.group}`;
    if (
      snapshotKeys.has(key) ||
      s.year > w.year ||
      s.day < s.round * 7 ||
      new Set(s.rows.map((row) => row[0])).size !== s.rows.length ||
      s.rows.some((row) => row[0] >= w.clubs.length) ||
      Object.keys(s.leagueDeductions ?? {}).some(
        (club) => !s.rows.some(([index]) => w.clubs[index]?.id === club),
      )
    )
      throw new Error(sourceMessage('copy.schema.5c3b1c6347'));
    snapshotKeys.add(key);
  }
  const playerIds = new Set(w.players.map((p) => p.id));
  if (playerIds.size !== w.players.length) throw new Error(sourceMessage('copy.schema.7d0218ff22'));
  if (w.squads) {
    if (w.clubs.some((c) => !c.representative && c.id !== w.playerClub && !w.squads![c.id]))
      throw new Error(sourceMessage('copy.schema.df9beb0eea'));
    const live = new Set(w.players.filter((p) => p.status === 'active').map((p) => p.id));
    for (const [club, players] of Object.entries(w.squads)) {
      if (club === w.playerClub || !w.clubs.some((c) => c.id === club && !c.representative))
        throw new Error(sourceMessage('copy.schema.df9beb0eea'));
      for (const p of players) {
        if (p.status !== 'active' || live.has(p.id))
          throw new Error(sourceMessage('copy.schema.7d0218ff22'));
        live.add(p.id);
      }
    }
    for (const p of w.freeAgents ?? []) {
      if (live.has(p.id)) throw new Error(sourceMessage('copy.schema.7d0218ff22'));
      live.add(p.id);
    }
  }
  for (const f of [...w.fixtures, ...w.ownMatches, ...w.europe.flatMap((t) => t.fixtures)])
    if (!ids.has(f.home) || !ids.has(f.away) || f.home === f.away)
      throw new Error(sourceMessage('copy.schema.ec2c12eba2'));
  for (const m of w.ownMatches)
    if (
      m.appearance &&
      (m.appearance.sides[0].club !== m.home || m.appearance.sides[1].club !== m.away)
    )
      throw new Error(sourceMessage('copy.schema.d35500e9ac'));
  // HIST-18: the facts are the own club's, and a record names a tenure they hold, never a guess.
  const tenures = new Set(w.managerHistory?.tenures.map((t) => t.id));
  if (w.managerHistory && w.managerHistory.club !== w.playerClub)
    throw new Error(sourceMessage('copy.schema.8edd8e9130'));
  for (const m of w.ownMatches)
    if (m.managerTenure !== undefined && !tenures.has(m.managerTenure))
      throw new Error(sourceMessage('copy.schema.8844e34077'));
  // KIT-7: a kit choice names a known unplayed own fixture of this season, not necessarily the earliest.
  if (w.kitChoice) {
    const fixtureId = w.kitChoice.fixtureId;
    const known = [
      ...w.fixtures,
      ...w.europe.flatMap((t) => t.fixtures),
      ...(w.cups || []).flatMap((cup) => cup.fixtures),
    ].some(
      (f) =>
        f.id === fixtureId &&
        !f.score &&
        f.year === w.year &&
        (f.home === w.playerClub || f.away === w.playerClub),
    );
    if (!known) throw new Error(sourceMessage('copy.schema.d8b9b356f3'));
  }
  const owner = w.clubs.find((c) => c.id === w.playerClub)!;
  if (w.scorerSeason) {
    const season = w.scorerSeason;
    const group = `${owner.country}:${owner.tier}:${owner.group}`;
    if (
      season.year !== w.year ||
      season.groupKey !== group ||
      season.trackedSinceRound > w.round + 1 ||
      new Set(season.players.map((p) => p.id)).size !== season.players.length ||
      season.players.some((p) => !ids.has(p.club))
    )
      throw new Error(sourceMessage('copy.schema.6d344fa4eb'));
    const goals = new Map<string, number>();
    const appearances = new Map<string, number>();
    const matches = new Map<string, number>();
    for (const fixture of w.fixtures) {
      if (
        !fixture.score ||
        fixture.year !== w.year ||
        fixture.groupKey !== group ||
        fixture.round < season.trackedSinceRound ||
        fixture.kind !== 'league'
      )
        continue;
      for (const [club, count] of [
        [fixture.home, fixture.score.home],
        [fixture.away, fixture.score.away],
      ] as const) {
        goals.set(club, (goals.get(club) || 0) + count);
        matches.set(club, (matches.get(club) || 0) + 1);
      }
    }
    for (const scorer of season.players) {
      if (!scorerClubsValid(scorer, (club) => ids.has(club)))
        throw new Error(sourceMessage('copy.schema.5c402186ba'));
      for (const part of scorer.clubs ?? [scorer]) {
        goals.set(part.club, (goals.get(part.club) || 0) - part.goals);
        appearances.set(part.club, (appearances.get(part.club) || 0) + part.appearances);
      }
    }
    // Each match counts its starters and the substitutes who came on: at most five in any era
    // (→MATCH-20).
    const outOfRange = [...new Set([...matches.keys(), ...appearances.keys()])].some((club) => {
      const n = matches.get(club) || 0,
        count = appearances.get(club) || 0;
      return count < 11 * n || count > 16 * n;
    });
    if ([...goals.values()].some((value) => value !== 0) || outOfRange)
      throw new Error(sourceMessage('copy.schema.cde83eb8c6'));
    let previousRound = season.trackedSinceRound - 2;
    const previous = new Map<number, number[]>();
    for (const snapshot of season.history) {
      if (
        snapshot.round <= previousRound ||
        snapshot.round > w.round ||
        snapshot.day < snapshot.round * 7 ||
        new Set(snapshot.rows.map((row) => row[0])).size !== snapshot.rows.length
      )
        throw new Error(sourceMessage('copy.schema.7af8fbad32'));
      previousRound = snapshot.round;
      for (let i = 0; i < snapshot.rows.length; i++) {
        const [index, count, played] = snapshot.rows[i];
        const scorer = season.players[index];
        const last = previous.get(index);
        const above = snapshot.rows[i - 1];
        if (
          !scorer ||
          count > scorer.goals ||
          played > scorer.appearances ||
          (last && (count < last[0] || played < last[1])) ||
          (above && (above[1] < count || (above[1] === count && above[2] > played)))
        )
          throw new Error(sourceMessage('copy.schema.81c5eabe5a'));
        previous.set(index, [count, played]);
      }
    }
    const last = season.history.at(-1);
    if (
      !last ||
      last.round !== w.round ||
      last.rows.length !== season.players.filter((p) => p.goals > 0).length ||
      last.rows.some(
        ([index, count, played]) =>
          count !== season.players[index].goals || played !== season.players[index].appearances,
      )
    )
      throw new Error(sourceMessage('copy.schema.a4623a2263'));
  }
  if (!['ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED', 'BEL'].includes(owner.country))
    throw new Error(sourceMessage('copy.schema.1b2eb15238'));
  if (w.sponsor) legacySponsor(w, owner.country, catalog);
  if (w.sponsors && new Set(w.sponsors.map((s) => s.slot)).size !== w.sponsors.length)
    throw new Error(sourceMessage('copy.schema.bf5c6b4960'));
  if (w.players.filter((p) => p.status === 'active').length < 14)
    throw new Error(sourceMessage('copy.schema.465be508ee'));
  if (w.players.some((p) => p.born > w.year))
    throw new Error(sourceMessage('copy.schema.5d4989e7a5'));
  if (w.players.filter((p) => p.status === 'active').length > 40)
    throw new Error(sourceMessage('copy.schema.ce46b6eff4'));
  for (const [clubId, row] of Object.entries(w.tables)) {
    if (
      !ids.has(clubId) ||
      Object.entries(row).some(
        ([key, n]) => key !== 'deductionReason' && (!Number.isInteger(n) || Number(n) < 0),
      ) ||
      row.played !== row.won + row.drawn + row.lost
    )
      throw new Error(sourceMessage('copy.schema.2c83d17d53'));
  }
  const matchIds = new Set(w.ownMatches.map((m) => m.id));
  if (matchIds.size !== w.ownMatches.length)
    throw new Error(sourceMessage('copy.schema.b838ba8da0'));
  for (const m of w.ownMatches)
    if (
      (m.home !== w.playerClub && m.away !== w.playerClub) ||
      m.players.some((p) => !playerIds.has(p.id))
    )
      throw new Error(sourceMessage('copy.schema.417e0ab4fb'));
  for (const h of w.history)
    for (const row of h.standings)
      if (
        row.length !== 6 ||
        row.some((n) => !Number.isInteger(n) || n < 0) ||
        row[0] >= w.clubs.length
      )
        throw new Error(sourceMessage('copy.schema.4a1531878b'));
  for (const h of w.history) {
    if (
      (h.closingClubOvr?.ownClub && !ids.has(h.closingClubOvr.ownClub)) ||
      Object.keys(
        h.closingClubOvr
          ? 'clubs' in h.closingClubOvr
            ? h.closingClubOvr.clubs
            : h.closingClubOvr.champions
          : {},
      ).some((club) => !ids.has(club))
    )
      throw new Error(sourceMessage('copy.schema.4a1531878b'));
    if (Object.keys(h.leagueDeductions ?? {}).some((club) => !ids.has(club)))
      throw new Error(sourceMessage('copy.schema.4a1531878b'));
    if (
      h.scorers?.some(
        (scorer) =>
          scorer.club >= w.clubs.length ||
          !scorerClubsValid(scorer, (club) => club < w.clubs.length),
      )
    )
      throw new Error(sourceMessage('copy.schema.ce4c384ba2'));
    for (const round of (h.brackets || []).flatMap((b) => b.rounds))
      if (
        round.byes?.some((club) => club >= w.clubs.length) ||
        round.ties.some(
          ([home, away, , , leg2Home, leg2Away, outcome]) =>
            home >= w.clubs.length ||
            away >= w.clubs.length ||
            home === away ||
            outcome > 5 ||
            // A single match has no second leg to score or to win on away goals.
            (round.legs === 1 && (leg2Home !== 0 || leg2Away !== 0 || outcome >= 4)),
        )
      )
        throw new Error(sourceMessage('copy.schema.e474a99b6d'));
  }
  for (const t of w.europe)
    if (t.clubs.some((c) => !ids.has(c)) || (t.winner && !ids.has(t.winner)))
      throw new Error(sourceMessage('copy.schema.f6479767dd'));
  if (w.players.some((p) => BigInt(p.wage) < 0) || BigInt(w.manager.wage) < 0)
    throw new Error(sourceMessage('copy.schema.6514e0af55'));
  if (!w.players.some((p) => p.status === 'active' && p.position === 'GK'))
    throw new Error(sourceMessage('copy.schema.0725a1e367'));
  if (w.priceIndex <= 0 || BigInt(w.income) < 0 || BigInt(w.expense) < 0)
    throw new Error(sourceMessage('copy.schema.96478217c2'));
  if (
    w.campaigns.some(
      (c) =>
        BigInt(c.cost) < 0 || !Number.isInteger(c.remaining) || c.remaining < 1 || c.remaining > 4,
    )
  )
    throw new Error(sourceMessage('copy.schema.cb30d05042'));
  for (const h of w.history) {
    for (const ch of h.champions)
      if (!ids.has(ch.club) || !ids.has(ch.cup))
        throw new Error(sourceMessage('copy.schema.5e781162c6'));
    for (const e of h.europe) {
      if (!ids.has(e.winner)) throw new Error(sourceMessage('copy.schema.85af867959'));
      for (const row of [...(e.standings || []), ...(e.secondStandings || [])])
        if (
          row.length !== 6 ||
          row.some((n) => !Number.isInteger(n) || n < 0) ||
          row[0] >= w.clubs.length
        )
          throw new Error(sourceMessage('copy.schema.62592cb1b7'));
    }
  }
  for (const m of w.ownMatches) {
    const side = m.home === w.playerClub ? 0 : 1;
    if (
      m.metrics[0][0] !== m.score.home ||
      m.metrics[1][0] !== m.score.away ||
      sideLines(m, side).reduce((n, p) => n + p.metrics[0], 0) !== m.metrics[side][0] ||
      m.metrics.some((row) => row[3] > row[2] || row[5] > row[4])
    )
      throw new Error(sourceMessage('copy.schema.d37624990c'));
    if (!detailConsistent(m, side)) throw new Error(sourceMessage('copy.schema.ae6fab4b7b'));
  }
  for (const t of w.europe) {
    if (new Set(t.clubs).size !== t.clubs.length || t.clubs.length !== t.field)
      throw new Error(sourceMessage('copy.schema.4b20b4e2e5'));
    for (const [id, row] of Object.entries(t.standings))
      if (
        !t.clubs.includes(id) ||
        Object.values(row).some((n) => !Number.isInteger(n) || n < 0) ||
        row.played !== row.won + row.drawn + row.lost
      )
        throw new Error(sourceMessage('copy.schema.b3c1d69d52'));
    for (const row of [...(t.firstStandings || []), ...(t.secondStandings || [])])
      if (row.some((n) => !Number.isInteger(n) || n < 0) || row[0] >= w.clubs.length)
        throw new Error(sourceMessage('copy.schema.ff6491f817'));
  }
  return w;
}
