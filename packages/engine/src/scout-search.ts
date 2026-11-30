import { message as sourceMessage } from '../../contracts/src/messages';
/**
 * The chief scout's search (→CLUB-51): he finds players among those the world holds (→CLUB-50) —
 * other clubs' first-team players and the free agents (→CLUB-49) within his reach — and lists the
 * best of each line as 영입's rows shape his search (→ECON-16, →ECON-22). Reading, filtering or
 * changing a setting never creates a player: switching one away and back finds the same players.
 */
import { personOf } from './person-reads';
import type { Club, FreeAgent, Line, Player, ScoutOffer, World } from '../../contracts/src/types';
import { BUILD_SLOTS } from '../../contracts/src/build';
import { LINES } from '../../contracts/src/player';
import { activePlayers, clubOf, formationOf, lineOfPlayer, overall, slotOvr } from './player-state';
import { clubById, clubPlayers, ownStarters } from './world';
import { currentDay } from './calendar';
import { compareIds } from './primitives';
import { policyEffects, policyOf } from './policy';
import { buildEffects, buildOf } from './build';
import { staffMember } from './staff-info';
import { associationAccessOrder } from './europe-access';
import { askedFeeFactor } from './owner-traits';
import { termsChance, resolvedTermsContext, termsSearchContext } from './personal-terms';
import { freeAgentsOf, nationalityOf, originClub } from './free-agents';
import {
  askingMultiplier,
  clubAvailability,
  clubPlayer,
  clubTerms,
  freeAgentTerms,
  graduateIds,
  unavailableAtClub,
} from './world-market';

export const SCOUT_CONFIG = {
  /**
   * By the chief scout's ability, a vacant post the lowest: how far he looks at home — our league
   * with the divisions directly above and below, or every division of our country, each with our
   * country's free agents — and how many he lists per line.
   */
  reachBands: [
    { below: 60, home: 'adjacent', perLine: 2 },
    { below: 80, home: 'country', perLine: 3 },
    { below: Infinity, home: 'country', perLine: 4 },
  ],
  /**
   * 해외 스카우트망 levels 1–5: the other playable countries whose top flights he adds, strongest
   * league first, with their free agents; and the places of a line kept for players abroad.
   */
  abroadCountries: [0, 1, 2, 4, 7],
  abroadPlaces: [0, 1, 1, 2, 2],
  /** The spotter ranks players this old or younger by potential before ability (→STAFF-11). */
  youngAge: 23,
  /** However the cards cut it, he lists at least this many per line. */
  minPerLine: 1,
} as const;

/** A player's chance at his demand that makes him a likely taker (→CLUB-51). */
export const SCOUT_LIST = { likelyChance: 0.3 } as const;

/**
 * T784's candidate shapes of the list (→CLUB-51), a measurement setting off in play: `line` lists a
 * club's second player of a line only once every club with a fitting player there has one listed,
 * `list` the same over the whole list. `none` is the rule in force.
 */
export const LIST_SPREAD: { inForce: 'none' | 'line' | 'list' } = { inForce: 'none' };

/**
 * 영입 기조's ability ceiling (→ECON-16, →CLUB-51): `xi`, the rule in force, keeps it at least
 * `xiMargin` above our starting XI's mean value at its slots — the margin at which the manager asks
 * for a player (→CLUB-33) — at every level, so a club stronger than the level's band still finds
 * players who would improve it. T785's other readings stay for measurement scripts only: `fixed`,
 * the level's own ceiling as released before ECON r54, and `open`, no ceiling at all.
 */
export const SEARCH_CEILING: { inForce: 'xi' | 'fixed' | 'open'; xiMargin: number } = {
  inForce: 'xi',
  xiMargin: 5,
};
/** Our starting XI's mean value at its formation slots (→CLUB-6), rounded. */
function xiLevel(w: World) {
  const slots = formationOf(w.tactic),
    starters = ownStarters(w);
  if (!starters.length) return 0;
  return Math.round(
    starters.reduce((sum, p, i) => sum + slotOvr(p, slots[i]!), 0) / starters.length,
  );
}
function searchCeiling(w: World, top: number) {
  if (SEARCH_CEILING.inForce === 'open') return 99;
  if (SEARCH_CEILING.inForce === 'xi')
    return Math.min(99, Math.max(top, xiLevel(w) + SEARCH_CEILING.xiMargin));
  return top;
}

export type ScoutHome = (typeof SCOUT_CONFIG.reachBands)[number]['home'];
export const SCOUT_HOME_LABEL: Readonly<Record<ScoutHome, string>> = {
  adjacent: sourceMessage('copy.scout_search.f7c215bd95'),
  country: sourceMessage('copy.scout_search.7156229250'),
};

/** Where and how the chief scout searches today (→CLUB-51). */
export interface ScoutReach {
  home: ScoutHome;
  perLine: number;
  /** The other countries whose top flights he searches, strongest league first (→EURO). */
  abroad: string[];
  /** A line's places kept for players abroad when it has any. */
  abroadPlaces: number;
  /** The ages and abilities (OVR) he looks at, both ends included (→ECON-16). */
  age: [number, number];
  ability: [number, number];
  /** Whom he ranks by potential before ability: everyone, those aged `youngAge` or under, nobody. */
  potentialFirst: 'all' | 'young' | 'none';
}

/** The band of a chief scout's ability (→CLUB-51); a vacant post is the lowest. */
export function reachBand(ability: number | undefined) {
  const value = ability ?? 0;
  return SCOUT_CONFIG.reachBands.find((band) => value < band.below)!;
}

/**
 * The chief scout's reach (→CLUB-51): his ability's home reach and count per line, 해외 스카우트망's
 * countries and places abroad, 영입 기조's ages and abilities (→ECON-16) and the cards' search
 * effects (→ECON-22) — the count, the band's shift at both ends, ranking and reach abroad.
 */
export function scoutReach(w: World): ScoutReach {
  const scout = staffMember(w, 'scout'),
    band = reachBand(scout?.ability),
    build = buildEffects(w),
    policy = policyOf(w),
    search = policyEffects(policy).offer,
    level = policy.globalScouting - 1,
    own = clubOf(w).country;
  const others = associationAccessOrder(w).filter((code) => code !== own);
  const countries =
    build.scoutNoAbroad > 0
      ? 0
      : Math.min(others.length, SCOUT_CONFIG.abroadCountries[level]! + build.scoutAbroadExtra);
  const perLine = Math.max(SCOUT_CONFIG.minPerLine, band.perLine + build.scoutPerLine),
    shift = build.scoutAbilityShift;
  return {
    home: band.home,
    perLine,
    abroad: others.slice(0, countries),
    abroadPlaces: countries ? Math.min(perLine, SCOUT_CONFIG.abroadPlaces[level]!) : 0,
    age: [search.age[0], search.age[1]],
    ability: [search.ability[0] + shift, searchCeiling(w, search.ability[1] + shift)],
    potentialFirst:
      build.scoutNeverPotentialFirst > 0
        ? 'none'
        : search.potentialFirst || build.scoutPotentialFirst > 0
          ? 'all'
          : scout?.trait === 'spotter'
            ? 'young'
            : 'none',
  };
}

/**
 * Whether a player would join from abroad (→PLAYER-11): his club's country, or a free agent's
 * nationality, is not ours. A player whose country is unknown joins as one of ours.
 */
export function isForeignCandidate(w: World, id: string, club?: string) {
  const country = club ? clubById(w, club)?.country : nationalityOf(w, id);
  return !!country && country !== clubOf(w).country;
}

/** The clubs he searches: our country's divisions his home reach covers, the top flights abroad. */
function reachClubs(w: World, reach: ScoutReach) {
  const own = clubOf(w);
  return w.clubs.filter((c) => {
    if (c.id === own.id || c.representative) return false;
    if (c.country !== own.country) return c.tier === 0 && reach.abroad.includes(c.country);
    return (
      reach.home === 'country' ||
      Math.abs(c.tier - own.tier) === 1 ||
      (c.tier === own.tier && c.group === own.group)
    );
  });
}

interface Found {
  offer: ScoutOffer;
  likely: boolean;
  player: Player;
  club?: Club;
  line: Line;
  abroad: boolean;
  /** The measures he ranks by, in order: ability then potential, or potential first. */
  first: number;
  second: number;
}
/** Likely takers first, then sporting measures, free status and stable id (→CLUB-51/33). */
const byRank = (a: Found, b: Found) =>
  Number(b.likely) - Number(a.likely) ||
  b.first - a.first ||
  b.second - a.second ||
  Number(!b.club) - Number(!a.club) ||
  compareIds(a.player.id, b.player.id);

function offerOf(
  w: World,
  found: Pick<Found, 'club' | 'player' | 'abroad'>,
  multiplier: number,
  graduates: Set<string>,
): ScoutOffer {
  const source = found.club
    ? ({ kind: 'club', club: found.club.id } as const)
    : ({ kind: 'free' } as const);
  const terms = found.club
    ? clubTerms(w, found.club, found.player, multiplier, graduates)
    : freeAgentTerms(w, found.player as FreeAgent, graduates);
  return { ...terms, freeAgent: !found.club, available: true, source, foreign: found.abroad };
}

/**
 * Each player's OVR in a squad or the pool, kept per list: a club's derived squad and the pool
 * are new lists whenever they change, and nobody in them grows while he is listed there.
 */
const measured = new WeakMap<readonly Player[], number[]>();
function abilities(players: readonly Player[]) {
  let ovrs = measured.get(players);
  if (ovrs?.length !== players.length) measured.set(players, (ovrs = players.map(overall)));
  return ovrs;
}

/**
 * The players within the reach (→CLUB-51) whose age and ability fit the search, ranked
 * by willingness at his demand, ability and potential (potential first where the search says so),
 * then free status and id; per line the reach's count, keeping its places abroad for the ablest found there. With
 * `everyone`, every player within the reach whatever his age and ability (the search's bands
 * shape the list alone, →ECON-16), all of them. Our players, players on loan at their club and
 * announced retirements are never listed.
 */
function search(w: World, reach: ScoutReach, everyone = false): ScoutOffer[] {
  const own = clubOf(w).country,
    owned = new Set(activePlayers(w).map((p) => p.id)),
    found: Found[] = [],
    context = termsSearchContext(w),
    multiplier = askingMultiplier(w),
    graduates = graduateIds(w);
  const consider = (player: Player, ovr: number, club: Club | undefined, country: string) => {
    const age = w.year - player.born;
    if (owned.has(player.id)) return;
    if (!everyone && (age < reach.age[0] || age > reach.age[1])) return;
    if (!everyone && (ovr < reach.ability[0] || ovr > reach.ability[1])) return;
    const potentialFirst =
      reach.potentialFirst === 'all' ||
      (reach.potentialFirst === 'young' && age <= SCOUT_CONFIG.youngAge);
    const offer = offerOf(w, { player, club, abroad: country !== own }, multiplier, graduates),
      terms = resolvedTermsContext(w, { player, club, offer, step: 1 }, context);
    found.push({
      offer,
      likely: termsChance(terms).chance >= SCOUT_LIST.likelyChance,
      player,
      ...(club ? { club } : {}),
      line: lineOfPlayer(player),
      abroad: country !== own,
      first: potentialFirst ? player.potential : ovr,
      second: potentialFirst ? ovr : player.potential,
    });
  };
  const rosters = reachClubs(w, reach).map((club) => ({ club, players: clubPlayers(w, club) }));
  const available = clubAvailability(w, () => rosters.flatMap(({ players }) => players));
  for (const { club, players } of rosters) {
    const ovrs = abilities(players);
    players.forEach((player, i) => {
      if (available(player)) consider(player, ovrs[i]!, club, club.country);
    });
  }
  const pool = freeAgentsOf(w),
    ovrs = abilities(pool);
  pool.forEach((agent, i) => {
    // A free agent of unknown nationality counts as one of ours.
    const country = nationalityOf(w, agent.id) ?? own;
    if (agent.status === 'active' && (country === own || reach.abroad.includes(country)))
      consider(agent, ovrs[i]!, undefined, country);
  });
  const spread = LIST_SPREAD.inForce,
    listedClubs = new Set<string>();
  return LINES.flatMap((line) => {
    const ranked = found.filter((f) => f.line === line).sort(byRank);
    if (everyone) return ranked.map((f) => f.offer);
    if (spread === 'none') {
      const kept = new Set(ranked.filter((f) => f.abroad).slice(0, reach.abroadPlaces));
      for (const f of ranked) if (kept.size < reach.perLine) kept.add(f);
      return ranked.filter((f) => kept.has(f)).map((f) => f.offer);
    }
    const seen = spread === 'list' ? listedClubs : new Set<string>(),
      kept = new Set<Found>();
    // A club's first fitting player before anyone's second, then the rest by rank.
    const take = (pool: Found[], limit: number) => {
      for (const f of pool)
        if (kept.size < limit && !kept.has(f) && !(f.club && seen.has(f.club.id))) {
          kept.add(f);
          if (f.club) seen.add(f.club.id);
        }
      for (const f of pool) if (kept.size < limit) kept.add(f);
    };
    take(
      ranked.filter((f) => f.abroad),
      reach.abroadPlaces,
    );
    take(ranked, reach.perLine);
    return ranked.filter((f) => kept.has(f)).map((f) => f.offer);
  });
}

/**
 * Everything the list depends on besides the free-agent pool, which is replaced whole on every
 * change: the world's revision and day, our squad, the reach and what sets the asking fees.
 */
function listKey(w: World, reach: ScoutReach) {
  const own = clubOf(w),
    scout = staffMember(w, 'scout'),
    director = staffMember(w, 'director'),
    build = buildOf(w);
  return JSON.stringify([
    w.revision,
    w.year,
    currentDay(w),
    own.id,
    own.tier,
    own.group,
    w.tactic,
    ownStarters(w),
    // Club-level inputs are cheap to read even on a hit; never walk the world's players here.
    w.clubs.map((club) => [club.id, club.reputation]),
    w.europe.map((entry) => [entry.key, entry.name, entry.clubs]),
    w.players.length,
    activePlayers(w).length,
    reach,
    BUILD_SLOTS.map((slot) => build[slot] ?? ''),
    scout?.trait ?? '',
    director?.ability ?? '',
    director?.trait ?? '',
    askedFeeFactor(w),
    LIST_SPREAD.inForce,
  ]);
}
const lists = new WeakMap<
  World,
  { key: string; pool: readonly FreeAgent[] | undefined; offers: ScoutOffer[] }
>();

/**
 * The chief scout's list (→CLUB-51), the shortlist's source (→CLUB-33): existing players found
 * within his reach, line by line in line order, each carrying his source (→CLUB-50); a free agent
 * asks no fee and is never loaned. The same world state always gives the same list, kept per
 * world until anything it depends on changes, so the daily view and the 단장 read it cheaply.
 */
export function transferOffers(w: World): ScoutOffer[] {
  const reach = scoutReach(w),
    key = listKey(w, reach),
    cached = lists.get(w);
  if (cached && cached.key === key && cached.pool === w.freeAgents) return cached.offers;
  const offers = search(w, reach);
  lists.set(w, { key, pool: w.freeAgents, offers });
  return offers;
}

const reaches = new WeakMap<
  World,
  { key: string; pool: readonly FreeAgent[] | undefined; offers: ScoutOffer[] }
>();
/**
 * Everyone within the chief scout's reach (→CLUB-51), not only the count he lists and whatever the
 * search's age and ability bands (they shape the list alone, →ECON-16): the 단장's candidates after
 * the shortlist (→CLUB-33), line by line in line order and by the list's ranking, each carrying his
 * source. Kept per world like the list.
 */
export function reachOffers(w: World): ScoutOffer[] {
  const reach = scoutReach(w),
    key = listKey(w, reach),
    cached = reaches.get(w);
  if (cached && cached.key === key && cached.pool === w.freeAgents) return cached.offers;
  const offers = search(w, reach, true);
  reaches.set(w, { key, pool: w.freeAgents, offers });
  return offers;
}

/**
 * A player by his id wherever the world holds him now, on today's terms, the reach aside: at the
 * club named, else at his recorded club or the club his id names, else in the pool. Undefined
 * when he is not there — a generated candidate of an older save among them (→CLUB-50).
 */
export function locateOffer(w: World, id: string, club?: string): ScoutOffer | undefined {
  const owned = activePlayers(w).some((p) => p.id === id);
  const at = (c: Club | undefined): ScoutOffer | undefined => {
    const player = c && c.id !== w.playerClub ? clubPlayer(w, c, id) : undefined;
    if (!c || !player) return undefined;
    return {
      ...clubTerms(w, c, player),
      freeAgent: false,
      available: !owned && !unavailableAtClub(w, player),
      source: { kind: 'club', club: c.id },
      foreign: c.country !== clubOf(w).country,
    };
  };
  if (club) return at(clubById(w, club));
  const recorded = personOf(w, id)?.club;
  const found = (recorded ? at(clubById(w, recorded)) : undefined) ?? at(originClub(w, id));
  if (found) return found;
  const agent = freeAgentsOf(w).find((p) => p.id === id);
  if (!agent) return undefined;
  return {
    ...freeAgentTerms(w, agent),
    freeAgent: true,
    available: !owned && agent.status === 'active',
    source: { kind: 'free' },
    foreign: isForeignCandidate(w, id),
  };
}
