/** Offline matched career replay for T1135. Run once per source tree and sample. */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import type { CareerDate, Player, PlayerMove, World } from '../packages/contracts/src/types';
import { BALLON_DOR_CONFIG } from '../packages/engine/src/ballon-dor';
import { currentDay, SEASON_END_DAY } from '../packages/engine/src/calendar';
import { pricedClubs, tierFortune } from '../packages/engine/src/club-value';
import { FREE_AGENT_FLOW } from '../packages/engine/src/free-agents';
import { historyWorld } from '../packages/engine/src/history';
import { NPC_BID_FLOW, PLAYER_MOVE_FLOW, type MoveReason } from '../packages/engine/src/npc-moves';
import {
  careerDate,
  careerOrdinal,
  compareCareerDates,
} from '../packages/engine/src/person-careers';
import { compareIds } from '../packages/engine/src/primitives';
import { defaultSettings, RESPONSIBILITY_KEYS } from '../packages/engine/src/responsibilities';
import { advanceDays } from '../packages/engine/src/season';
import { takeOver } from '../packages/engine/src/takeover';
import { transferWindowDays } from '../packages/engine/src/transfer-window';

type Phase = 'generated' | 'owned';
type Deal = {
  at: CareerDate;
  from: string;
  to: string;
  kind: 'paid' | 'free' | 'undated';
  reason: MoveReason | 'census';
  phase: Phase;
  npc: boolean;
  age: number;
  window?: string;
};
type Spell = {
  club: string;
  since: CareerDate;
  leftCensored?: true;
  uncertainStart?: true;
  until?: CareerDate;
  end?: 'move' | 'release' | 'retirement' | 'census';
};
type Award = {
  season: number;
  place: number;
  id: string;
  club: string;
  playing: string | null;
  parent: string | null;
  expected: string | null;
  rated: boolean;
};
type Win = Award & { employers: string[]; moveIntoAwardClub: Deal | null };
type Career = {
  born: number;
  employers: Set<string>;
  spells: Spell[];
  moves: Deal[];
  last?: string;
  gap?: CareerDate;
  retired?: { after: CareerDate; by: CareerDate };
  missing: number;
  wins: Win[];
  bids: Partial<Record<Phase, Record<string, number>>>;
};

const samples = {
  'tr01-a': { start: 1996, target: 2016 },
  'tr01-b': { start: 1966, target: 1986 },
  'tr01-c': { start: 1986, target: 2018 },
  'tr01-lived': { start: 1930, target: 1970, owned: 3 },
  'tr01-held-out': { start: 1930, target: 1985 },
};
const [seed, output, archivedSource] = process.argv.slice(2);
const sample = samples[seed as keyof typeof samples];
if (!sample || !output) {
  console.error(JSON.stringify({ code: 'INVALID_REPLAY_ARGS', seed, output }));
  process.exit(1);
}
const source =
  archivedSource ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const startTime = performance.now();
const w = historyWorld(seed!, undefined, sample.start);
let phase: Phase = 'generated';
const careers = new Map<string, Career>();
const cohort = new Set<string>();
const npcCohort = new Set<string>();
const phases: object[] = [];
let awards: Award[] = [];
let closed: number[] = [];
let warGap: { after: number; next: number } | null = null;
let ownership: object | null = null;
const founding = { year: w.year, day: currentDay(w) };
const preferredClub = 'POR:0:0:3';

function career(id: string, born: number) {
  let row = careers.get(id);
  if (!row) {
    row = { born, employers: new Set(), spells: [], moves: [], missing: 0, wins: [], bids: {} };
    careers.set(id, row);
  }
  return row;
}

function openSpell(row: Career) {
  const spell = row.spells.at(-1);
  return spell?.until === undefined ? spell : undefined;
}

function endSpell(row: Career, at: CareerDate, end: NonNullable<Spell['end']>) {
  const spell = openSpell(row);
  if (spell) {
    spell.until = at;
    spell.end = end;
  }
}

function observeEmployer(
  id: string,
  born: number,
  club: string,
  at: CareerDate,
  kind: Deal['kind'],
  reason: Deal['reason'],
  flags: Pick<Spell, 'leftCensored' | 'uncertainStart'> = {},
) {
  const row = career(id, born);
  cohort.add(id);
  if (club !== w.playerClub) npcCohort.add(id);
  if (openSpell(row)?.club === club) return;
  if (row.last && row.last !== club) {
    const npc = row.last !== w.playerClub && club !== w.playerClub;
    const deal: Deal = {
      at,
      from: row.last,
      to: club,
      kind,
      reason,
      phase,
      npc,
      age: at.year - born,
    };
    if (kind === 'paid') {
      const d = transferWindowDays(at.year);
      if (at.day <= d.summerClose) deal.window = `${at.year}:summer`;
      else if (at.day >= d.winterOpen && at.day <= d.winterClose) deal.window = `${at.year}:winter`;
    }
    row.moves.push(deal);
    if (kind === 'undated') row.missing++;
    endSpell(row, at, kind === 'undated' ? 'census' : 'move');
  } else if (row.gap && kind === 'undated') {
    row.missing++;
  }
  row.employers.add(club);
  row.last = club;
  delete row.gap;
  row.spells.push({ club, since: at, ...flags });
}

function observeMove(world: World, id: string, move: PlayerMove, reason: MoveReason) {
  if (move.loan || reason === 'loan' || reason === 'loan-return') return;
  const person = world.people?.[id];
  if (!person && !careers.has(id))
    throw new Error(JSON.stringify({ code: 'UNKNOWN_MOVE_PLAYER', id }));
  const born = person?.born ?? careers.get(id)!.born;
  const row = career(id, born);
  const at = { year: move.year, day: move.day };
  if (row.last !== move.from && row.last !== move.to)
    observeEmployer(id, born, move.from, at, 'undated', 'census', { uncertainStart: true });
  observeEmployer(id, born, move.to, at, move.fee === '0' ? 'free' : 'paid', reason);
}

function registeredPlayers() {
  const active = new Map<string, { player: Player; club: string; parent?: string }>();
  const squads = Object.entries(w.squads ?? {}).filter(([club]) => club !== w.playerClub);
  if (w.playerClub) squads.push([w.playerClub, w.players.filter((p) => p.status === 'active')]);
  for (const [club, squad] of squads)
    for (const player of squad) {
      const loan = w.playerRecords?.[player.id]?.loan ?? w.people?.[player.id]?.loan;
      active.set(player.id, { player, club, parent: loan ? loan.club : club });
    }
  return active;
}

function census(at: CareerDate, initial = false) {
  const active = registeredPlayers();
  for (const [id, { player, parent }] of active) {
    if (parent)
      observeEmployer(
        id,
        player.born,
        parent,
        at,
        'undated',
        'census',
        initial ? { leftCensored: true } : { uncertainStart: true },
      );
    else career(id, player.born).missing++;
  }
  const free = new Set((w.freeAgents ?? []).map((p) => p.id));
  return new Set([...active.keys(), ...free]);
}

function trackRetirements(before: Set<string>, after: Set<string>, at: CareerDate) {
  for (const id of before) {
    const row = careers.get(id);
    if (!row || row.retired || after.has(id)) continue;
    const known = w.people?.[id]?.retirement?.at;
    // A senior no longer in either the first teams or free pool has left active play.
    row.retired = known ? { after: known, by: known } : { after: at, by: careerDate(w) };
    endSpell(row, known ?? at, 'retirement');
  }
}

function leagueClubs() {
  const totals = new Map<string, Map<string, number>>();
  for (const competition of w.npcSeason?.competitions ?? []) {
    if (competition.kind !== 'league') continue;
    for (const player of competition.players) {
      let byClub = totals.get(player.id);
      if (!byClub) totals.set(player.id, (byClub = new Map()));
      for (const part of player.clubs)
        if (part.appearances > 0)
          byClub.set(part.club, (byClub.get(part.club) ?? 0) + part.appearances);
    }
  }
  return totals;
}

function playSeason() {
  const year = w.year;
  advanceDays(w, SEASON_END_DAY - currentDay(w), undefined, false);
  if (currentDay(w) !== SEASON_END_DAY || w.year !== year)
    throw new Error(
      JSON.stringify({ code: 'INCOMPLETE_SEASON', year: w.year, day: currentDay(w) }),
    );
  const at = { year, day: SEASON_END_DAY + 1 };
  const before = census(at);
  const registration = registeredPlayers();
  const league = year >= 1955 ? leagueClubs() : new Map<string, Map<string, number>>();
  const beforeAward = new Map(
    [...registration].map(([id]) => {
      const row = careers.get(id)!;
      const spell = openSpell(row);
      return [id, { employers: [...row.employers], move: row.moves.at(-1), spell: spell?.club }];
    }),
  );
  // An unattached podium player also needs their pre-close employer list.
  for (const p of w.freeAgents ?? []) {
    const row = careers.get(p.id);
    if (row)
      beforeAward.set(p.id, { employers: [...row.employers], move: undefined, spell: undefined });
  }
  advanceDays(w, 1, undefined, false);
  const archive = w.history.at(-1);
  if (!archive || archive.year !== year || w.year === year)
    throw new Error(JSON.stringify({ code: 'MISSING_SEASON_ARCHIVE', year }));
  closed.push(year);
  if (w.year > year + 1) warGap = { after: year, next: w.year };
  // The podium only: places below it carry no award to attribute (→PLAYER-27).
  for (const [i, place] of (archive.ballonDor ?? []).slice(0, BALLON_DOR_CONFIG.podium).entries()) {
    const holding = registration.get(place.id);
    const expected =
      holding?.club ??
      [...(league.get(place.id) ?? [])].sort(
        ([a, aApps], [b, bApps]) => bApps - aApps || compareIds(a, b),
      )[0]?.[0] ??
      null;
    const award: Award = {
      season: year,
      place: i + 1,
      id: place.id,
      club: place.club,
      playing: holding?.club ?? null,
      parent: holding?.parent ?? null,
      expected,
      rated: place.rating !== undefined,
    };
    awards.push(award);
    if (i === 0) {
      const row = careers.get(place.id);
      const snapshot = beforeAward.get(place.id);
      if (!row || !snapshot)
        throw new Error(JSON.stringify({ code: 'UNKNOWN_WINNER', year, id: place.id }));
      const move = snapshot.move;
      row.wins.push({
        ...award,
        employers: snapshot.employers,
        moveIntoAwardClub:
          move &&
          move.to === place.club &&
          snapshot.spell === place.club &&
          move.kind !== 'undated' &&
          move.age >= 24 &&
          move.age <= 30
            ? move
            : null,
      });
    }
  }
  const after = census(careerDate(w));
  trackRetirements(before, after, at);
  if (closed.length % 5 === 0) console.error(JSON.stringify({ seed, phase, lastClosed: year }));
}

function metrics(ids: Iterable<string>, boundary: CareerDate, npcOnly: boolean) {
  const rows = [...ids].map((id) => careers.get(id)!);
  const employers = [0, 0, 0, 0];
  let long = 0,
    successive = 0,
    resale = 0,
    complete = 0,
    retired = 0,
    leftCensored = 0,
    missing = 0;
  let moves = 0,
    paidMoves = 0,
    resales = 0,
    forcedResales = 0;
  for (const row of rows) {
    employers[Math.min(3, row.employers.size)]!++;
    if (row.retired) retired++;
    if (row.spells[0]?.leftCensored) leftCensored++;
    if (row.missing || (row.retired && compareCareerDates(row.retired.after, row.retired.by) !== 0))
      missing++;
    if (row.retired && !row.spells[0]?.leftCensored) complete++;
    const years = new Set<number>();
    const arrivals = new Map<string, Deal>();
    let resold = false;
    for (const deal of row.moves) {
      if (deal.phase !== phase || (npcOnly && !deal.npc) || deal.kind === 'undated') continue;
      moves++;
      years.add(deal.at.year);
      if (deal.kind === 'paid') paidMoves++;
      if (deal.window) {
        if (arrivals.get(deal.window)?.to === deal.from) {
          resold = true;
          resales++;
          if (deal.reason === 'forced-sale' || deal.reason === 'sell-down') forcedResales++;
        }
        arrivals.set(deal.window, deal);
      } else arrivals.clear();
    }
    if ([...years].some((year) => years.has(year + 1))) successive++;
    if (resold) resale++;
    if (
      row.spells.some((s) => {
        const until = s.end === 'census' ? s.since : (s.until ?? boundary);
        const fiveYears = careerOrdinal({ year: s.since.year + 5, day: s.since.day });
        return careerOrdinal(until) >= fiveYears;
      })
    )
      long++;
  }
  return {
    population: rows.length,
    employers,
    long,
    successive,
    resale,
    moves,
    paidMoves,
    resales,
    forcedResales,
    retired,
    complete,
    leftCensored,
    activeOrFree: rows.length - retired,
    missing,
  };
}

function report() {
  const boundary = careerDate(w);
  const wins = awards.filter((award) => award.place === 1);
  const winnerIds = [...new Set(wins.map((win) => win.id))].sort(compareIds);
  const winners = winnerIds.map((id) => {
    const row = careers.get(id)!;
    const phaseWins = row.wins.filter((win) => closed.includes(win.season));
    const spells = row.spells.map((spell) => ({
      ...spell,
      observedDays:
        spell.end === 'census'
          ? null
          : careerOrdinal(spell.until ?? boundary) - careerOrdinal(spell.since),
    }));
    return {
      id,
      born: row.born,
      awards: [...row.wins],
      phaseWins: phaseWins.map((win) => win.season),
      employers: [...row.employers],
      spells,
      moves: [...row.moves],
      retired: row.retired ?? null,
      openFreeSince: row.gap ?? null,
      missing: row.missing,
      bids: row.bids,
    };
  });
  const repeat = winners.filter((row) => row.phaseWins.length > 1);
  phases.push({
    phase,
    boundary,
    closed,
    warGap,
    awards,
    repeat: repeat.length,
    multipleAwardClubs: repeat.filter(
      (row) =>
        new Set(row.awards.filter((win) => closed.includes(win.season)).map((win) => win.club))
          .size > 1,
    ).length,
    winners: metrics(winnerIds, boundary, false),
    npcs: metrics(npcCohort, boundary, true),
    seniorCohort: cohort.size,
    careers: winners,
  });
  writeFileSync(
    output!,
    JSON.stringify({
      seed,
      source,
      sample,
      runtime: process.version,
      engine: w.engine,
      matchModel: w.matchModel,
      catalog: w.catalog,
      ownership,
      phases,
      elapsedSeconds: Math.round((performance.now() - startTime) / 1000),
    }) + '\n',
  );
}

census(founding, true);
PLAYER_MOVE_FLOW.observe = observeMove;
FREE_AGENT_FLOW.observe = (kind, player, club) => {
  const at = careerDate(w);
  const row = career(player.id, player.born);
  if (kind === 'sign' && club)
    observeEmployer(player.id, player.born, club, at, 'free', 'free-signing');
  if (kind === 'release') {
    if (club && row.last !== club)
      observeEmployer(player.id, player.born, club, at, 'undated', 'census', {
        uncertainStart: true,
      });
    endSpell(row, at, 'release');
    row.gap = at;
  }
  if (kind === 'retire') {
    row.retired = { after: at, by: at };
    endSpell(row, at, 'retirement');
  }
};
NPC_BID_FLOW.observe = ({ playerId, outcome }) => {
  const person = w.people?.[playerId];
  const row = person ? career(playerId, person.born) : careers.get(playerId);
  if (!row) return;
  const counts = (row.bids[phase] ??= {});
  counts[outcome] = (counts[outcome] ?? 0) + 1;
};

while (w.year < sample.target) playSeason();
report();
if ('owned' in sample) {
  const priced = pricedClubs(w);
  const fortune = BigInt(tierFortune(w, 'oil', priced));
  const affordable = priced.filter(({ pricePounds }) => BigInt(pricePounds) <= fortune);
  const chosen =
    affordable.find(({ club }) => club.id === preferredClub) ??
    affordable.find(({ club }) => club.country === 'POR' && club.tier === 0) ??
    affordable[0];
  if (!chosen) throw new Error(JSON.stringify({ code: 'NO_AFFORDABLE_TAKEOVER', preferredClub }));
  takeOver(w, chosen.club.id, { tier: 'oil', traits: [] });
  w.settings = defaultSettings();
  for (const key of RESPONSIBILITY_KEYS) w.settings.responsibilities[key] = 'delegated';
  ownership = {
    club: w.playerClub,
    preferredClub,
    tier: 'oil',
    traits: [],
    direction: 'default',
    responsibilities: w.settings.responsibilities,
    businessStake: 0,
    dividend: 0,
    injections: 0,
  };
  phase = 'owned';
  closed = [];
  awards = [];
  warGap = null;
  cohort.clear();
  npcCohort.clear();
  census(careerDate(w));
  for (let i = 0; i < sample.owned; i++) playSeason();
  report();
}
