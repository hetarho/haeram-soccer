import { RESULT_POINTS } from '../../contracts/src/league-points';
import { liveRound } from './live-round';
import { applyPendingDeductions } from './distress';
import { hasOwnMatch, ownMatchById, ownMatchesOfSeason } from './own-matches';
import { archiveLeagueDeductions } from './league-fixtures';
import { closePlayerLines, linkClosedSeason, linkOwnMatchPlayers } from './player-records';
import { message as sourceMessage } from '../../contracts/src/messages';
import { refreshReadModels } from './read-models';
import { applyDelegatePlans } from './delegation';
import { openNeed } from './replacements';
import { callUpFor, callUpProspects } from './squad-target';
import { foundSquads } from './persisted-squads';
import { closeNpcSummer, closeNpcWindow, settleNpcGrowth } from './npc-careers';
import { npcMarket } from './npc-market';
import { SQUAD_TARGET } from './squad-size';
import { isDelegated } from './responsibilities';
import { countApprovalWaits } from './approvals';
import { registrationRoom } from './registration';
import { finishTerm, settleReputation } from './reputation';
import { judgePromises } from './promises';
import { qualifyManagers } from './manager-entry';
import { refreshCoachingMarket, settleNpcCoaching } from './coaching-market';
import { atCareerDate, deleteLeavers } from './person-careers';
import { materializePeople, movePerson, returnLoan } from './npc-continuity';
import { settleClubRounds, settleCohesion, settleStarts, settleSubs } from './adaptation';
import { seasonTour } from './bases';
import { advanceEconomy } from './economy';
import {
  prepareEurope,
  advanceEurope,
  finishEurope as finishContinental,
  europeFinal,
} from './europe';
import { advanceCups, cupKey, finishCups, prepareCups } from './cups';
import { associationCoefficients } from './europe-coefficients';
import { archivedRounds, finalOf, ownReached, type Settlement } from './knockout';
import { clubValuation, eloOf, eloRange, eloRank, settleElo, squadValue } from './ratings';
import { evolveClubs } from './dynamics';
import { announceRetirements, clearHealed, drawInjury, injure, retireAtClose } from './careers';
import { gate, settleLeagueMerit, settleRound } from './settlement';
import { assessOperatingExpenses } from './finance';
import { reduceSeasonMaterial } from './material';
import { delegatedBusiness, sponsorReminder, yearlySponsor } from './ops-commercial';
import { settleManagerTrust, yearlyStaff } from './ops-staff';
import type {
  BracketArchive,
  Club,
  CupRun,
  Fixture,
  MatchPlayback,
  MatchRecord,
  Player,
  TableRow,
  World,
} from '../../contracts/src/types';
import { COUNTRIES } from '../../catalogs/src/index';
import { addMetrics, clamp, random, zeroMetrics, compareIds } from './primitives';
import { activePlayers, clubOf } from './player-state';
import { addEvent } from './events';
import {
  joinClub,
  makePlayer,
  ownStarters,
  refillPosition,
  rating,
  refreshNpcSquads,
} from './world';
import { lineOf } from './player';
import {
  applyClauses,
  contractTalks,
  endAmbition,
  expireContracts,
  signingClauses,
  transferRequests,
} from './contracts';
import { simulateMatch } from './match';
import {
  jobPlayback,
  ownFixture,
  readCopy,
  roundJobs,
  type FixtureReadCopy,
  type RoundJob,
  type RoundJobResult,
  type RoundSimulator,
} from './round-jobs';
import { fatigueCost } from './strategy';
import { developAnnually, settleTraining } from './training';
import { runAcademyIntake, seasonAcademy } from './academy';
import { continueFacilityWorks, progressFacilityWorks } from './facilities';
import { tryDebit } from './transactions';
import { dailyMarket } from './transfers';
import { moraleAfterMatch } from './morale';
import { managerStyleEffects } from './styles';
import { synergyEffects } from './synergy';
import { buildEffects } from './build';
import { MARKET_REFRESH_ROUNDS, refreshManagerMarket } from './managerMarket';
import { refreshStaffMarket } from './club-staff';
import { drawShortlist } from './signings';
import { dailyStaff, seasonStaff } from './staff';
import { fansAfterMatch } from './fans';
import { applyDiscipline, closeDisciplineSeason, recordNpcInjury, serveBans } from './discipline';
import { captureAppearance } from './match-appearance';
import { assertFullMatchRecord } from './match-model';
import { attributeOwnMatch, captureSeasonClose } from './manager-history-capture';
import { openNpcSeason, settleNpcSeason } from './npc-stats';
import { ballonDorPodium, payBallonDorBonus } from './ballon-dor-award';
import { activeMatchModel } from '../../contracts/src/match-model';
import { recordRecentResult, retainRecentResults } from './recent-results';
import { careerEnded, hasOwner, ownerClose, ownerDay } from './owner';
import { crossWar, seasonAfter } from './wartime';
import { capFreeAgents, refreshFreeAgents, signFreeAgentAtClose } from './free-agents';
import { booksClose, settleNpcDistress } from './books';
import { fanMoodAfterLeagueMatch, fanMoodClose, fanMoodRound } from './fan-mood';
import {
  currentDay,
  ROUND_INTERVAL_DAYS,
  SEASON_END_DAY,
  SEASON_ROUNDS,
  seasonLength,
} from './calendar';
import {
  archivedScorerIds,
  archivedScorers,
  ensureScorers,
  prepareScorers,
  recordScorers,
  snapshotScorers,
} from './scoring';
import { groupKey, leagueGroups, buildSeasonFixtures, emptyTable, ranked } from './league-fixtures';
export { emptyTable, ranked } from './league-fixtures';
export { groupKey, fixturesFor } from './league-fixtures';

/**
 * The average strength of the other clubs in the division the own club plays in, or its league
 * group: the level their squads are generated at, the scale `makePlayer` rates a player on. It
 * reads the clubs as they are, so after the close's promotions it is the division the club will
 * play in, before its fixtures exist.
 */
export function divisionStrength(w: World) {
  const own = clubOf(w),
    key = groupKey(own);
  const peers = w.clubs.filter((c) => c.id !== own.id && !c.representative && groupKey(c) === key);
  return peers.length
    ? peers.reduce((sum, c) => sum + c.strength, 0) / peers.length
    : rating(w, own);
}
export function prepareSeason(w: World, continental = true, lifecycle = true) {
  const deductions = !lifecycle ? archiveLeagueDeductions(w).leagueDeductions : undefined;
  w.fixtures = [];
  w.tables = {};
  for (const c of w.clubs) w.tables[c.id] = { ...emptyTable(), ...deductions?.[c.id] };
  if (lifecycle) applyPendingDeductions(w);
  w.fixtures = buildSeasonFixtures(w);
  w.round = 0;
  w.calendar = { day: 0 };
  // The season turns here only on a lifecycle run; a save's fixture rebuild changes nothing.
  if (lifecycle) {
    foundSquads(w);
    refreshNpcSquads(w);
    closeDisciplineSeason(w);
    materializePeople(w);
    // An active model's complete aggregates start the new season empty and tracked whole.
    if (activeMatchModel(w) !== undefined) openNpcSeason(w);
  }
  prepareScorers(w);
  w.rankHistory = (w.rankHistory || []).filter((s) => s.year >= w.year - 9 && s.year < w.year);
  w.cupWinners = {};
  if (continental) {
    prepareEurope(w);
    prepareCups(w);
  }
  snapshotStandings(w);
}
/** Each played club is ranked within its old division/group, before promotion changes tiers. */
export function leagueFinishes(w: World) {
  const groups = leagueGroups(w.clubs, (club) => !club.id.startsWith('euro:'));
  const finishes = new Map<string, number>();
  for (const clubs of groups.values())
    ranked(w, clubs).forEach((club, index) => {
      if ((w.tables[club.id]?.played ?? 0) > 0)
        finishes.set(club.id, finishTerm(index + 1, clubs.length));
    });
  return finishes;
}
/** The own league's clubs in world order: its division's, or its group's. */
export function ownLeagueClubs(w: World) {
  if (!hasOwner(w)) return [];
  const key = groupKey(clubOf(w));
  return w.clubs.filter((c) => groupKey(c) === key && !c.representative);
}
/** Preserve the league membership at this point, even after promotion or relegation. */
export function snapshotStandings(w: World) {
  if (!hasOwner(w)) return;
  const own = clubOf(w);
  const members = ownLeagueClubs(w);
  const snapshots = (w.rankHistory || []).filter(
    (s) =>
      !(s.year === w.year && s.round === w.round && s.tier === own.tier && s.group === own.group),
  );
  w.rankHistory = [
    ...snapshots,
    {
      year: w.year,
      round: w.round,
      day: currentDay(w),
      tier: own.tier,
      group: own.group,
      ...archiveLeagueDeductions(
        w,
        members.map((club) => club.id),
      ),
      rows: ranked(w, members).map((c) => {
        const row = w.tables[c.id] || emptyTable();
        return [w.clubs.indexOf(c), row.points, row.gf, row.ga];
      }),
    },
  ];
}
function settleTable(row: TableRow, gf: number, ga: number) {
  row.played++;
  row.gf += gf;
  row.ga += ga;
  if (gf > ga) {
    row.won++;
    row.points += RESULT_POINTS.win;
  } else if (gf === ga) {
    row.drawn++;
    row.points += RESULT_POINTS.draw;
  } else {
    row.lost++;
    row.points += RESULT_POINTS.loss;
  }
}
/**
 * Settles one played fixture's facts into the world, once: its callers settle a scheduled fixture
 * only while it has no score, and an own result already saved is a no-op here. Fixture, discipline,
 * Elo, table, scorer, own-club, injury and complete-aggregate effects all read the same record;
 * a full-model record passes the shared check first (→MATCH-27).
 */
export function recordMatch(w: World, playback: MatchPlayback, league = false) {
  const m = playback.record;
  const own = m.home === w.playerClub || m.away === w.playerClub;
  if (own && hasOwnMatch(w, m.id)) return;
  if (m.model !== undefined) assertFullMatchRecord(m);
  // The shirts and crests worn, frozen before the live playback and the saved record share it.
  if (own) captureAppearance(w, m);
  // Earlier bans serve this fixture before its own cards make new ones (→MATCH-19).
  serveBans(w, m);
  applyDiscipline(w, m);
  // Elo reads the 90-minute result; extra time and a shoot-out decide the tie only.
  settleElo(w, { ...m, score: m.regulation ?? m.score });
  if (league) {
    settleTable(w.tables[m.home], m.score.home, m.score.away);
    settleTable(w.tables[m.away], m.score.away, m.score.home);
    recordScorers(w, playback);
  }
  if (own) {
    const ownSide = m.home === w.playerClub ? 0 : 1;
    const ownIds = new Set(playback.squads[ownSide].map((p) => p.id));
    const players = m.players.filter((p) => ownIds.has(p.id));
    // Only the own lines are kept, so the split counts them on the own side alone.
    const lineCounts: [number, number] | undefined = m.lineCounts
      ? ownSide === 0
        ? [players.length, 0]
        : [0, players.length]
      : undefined;
    // The manager in charge is frozen on the kept record as it settles (→HIST-18).
    const saved = attributeOwnMatch(w, { ...m, players, ...(lineCounts ? { lineCounts } : {}) });
    w.ownMatches.push(saved);
    linkOwnMatchPlayers(w, m, playback.squads);
    refreshReadModels(w);
    gate(w, m);
    // Every starter settles a little by the slot he played, a substitute by the slot of the
    // player he replaced (→PLAYER-12).
    const xi = playback.squads[ownSide].slice(0, 11);
    settleStarts(w, xi, m.tactics[ownSide]);
    settleSubs(w, substitutes(m, ownSide, xi), m.tactics[ownSide]);
    // A pressing manager adds load; a synergy built for pressing takes some of it off.
    const extraLoad = managerStyleEffects(w).fatigueCost - synergyEffects(w).fatigueRelief;
    for (const line of saved.players) {
      const p = w.players.find((p) => p.id === line.id);
      if (p) {
        p.season = addMetrics(p.season, line.metrics);
        p.career = addMetrics(p.career, line.metrics);
        // Fatigue by the minutes he played.
        const minutes = line.metrics[10]!;
        if (minutes > 0)
          p.fatigue = clamp(
            p.fatigue +
              Math.max(
                1,
                Math.round(((fatigueCost(p, m.tactics[ownSide]) + extraLoad) * minutes) / 90),
              ),
          );
      }
    }
    const side = m.home === w.playerClub ? 0 : 1;
    const win = side === 0 ? m.score.home > m.score.away : m.score.away > m.score.home;
    const club = clubOf(w);
    club.fans = fansAfterMatch(club.fans, win, buildEffects(w).winFans);
    moraleAfterMatch(w, saved);
    if (league) fanMoodAfterLeagueMatch(w, saved);
  }
  injuriesFromMatch(w, m);
  // Before the takeover every fixture is results-only (→MATCH-22, WORLD-13) and the season's
  // aggregates feed player careers from the first season (→HIST-23); awards still start in 1955.
  if (hasOwner(w)) settleNpcSeason(w, playback);
  else settleNpcSeason(w, playback, true);
  recordRecentResult(w, m);
}
/** The own substitutes who came on, each with the XI slot of the player he replaced. */
function substitutes(m: MatchRecord, side: 0 | 1, xi: readonly Player[]) {
  const slotOf = new Map(xi.map((p, i) => [p.id, i]));
  const subs: { id: string; slot: number }[] = [];
  for (const x of m.incidents ?? []) {
    if (x.kind !== 'sub' || x.side !== side || !x.other) continue;
    const slot = slotOf.get(x.player);
    if (slot === undefined) continue;
    // A substitute replaced later takes the same slot on to his own replacement.
    slotOf.set(x.other, slot);
    subs.push({ id: x.other, slot });
  }
  return subs;
}
/**
 * The match's injuries (→MATCH-21): an own player is hurt by CLUB-23's bands and reported, another
 * club's player is out for days drawn from the same bands (→LEAGUE-15).
 */
function injuriesFromMatch(w: World, m: MatchRecord) {
  for (const x of m.incidents ?? []) {
    if (x.kind !== 'injury') continue;
    const r = random(`${w.seed}:injury:${m.id}:${x.player}`);
    const club = x.side === 0 ? m.home : m.away;
    if (club === w.playerClub) {
      const p = w.players.find((one) => one.id === x.player);
      if (p && p.status === 'active') injure(w, p, r);
    } else recordNpcInjury(w, x.player, club, drawInjury(r).days);
  }
}
export function resolveTie(w: World, f: Fixture) {
  const existing = ownMatchById(w, f.id);
  if (existing) return winnerOf(f, existing);
  // A single match that must produce a winner: extra time, then a shoot-out (→MATCH-6).
  const p = simulateMatch(w, f, false, { awayGoals: false });
  recordMatch(w, p);
  return winnerOf(f, p.record);
}
/** The winner of a one-match tie by its score, then its shoot-out. */
function winnerOf(f: Fixture, m: Pick<MatchRecord, 'score' | 'shootout'>) {
  const [home, away] =
    m.score.home !== m.score.away || !m.shootout
      ? [m.score.home, m.score.away]
      : [m.shootout.home, m.shootout.away];
  return home > away ? f.home : f.away;
}
function tournament(w: World, clubs: Club[], key: string) {
  let list = [...clubs].sort((a, b) => compareIds(a.id, b.id));
  let stage = 0;
  while (list.length > 1) {
    const next: Club[] = [];
    for (let i = 0; i < list.length; i += 2) {
      if (!list[i + 1]) {
        next.push(list[i]);
        continue;
      }
      const f: Fixture = {
        id: `${w.year}:${key}:${stage}:${i}`,
        year: w.year,
        round: 46 + stage,
        kind: 'playoff',
        home: list[i].id,
        away: list[i + 1].id,
        country: list[i].country,
        groupKey: key,
      };
      const winnerId = resolveTie(w, f);
      next.push(w.clubs.find((c) => c.id === winnerId)!);
    }
    list = next;
    stage++;
  }
  return list[0];
}
/**
 * Promotion and relegation between the professional tiers (→LEAGUE-2/3/4); the last division
 * relegates nobody (→LEAGUE-16): its promotion places go up and the division above relegates
 * into it, so every division keeps its capacity.
 */
function promotionResults(w: World) {
  const transfers: { club: Club; tier: number }[] = [];
  for (const cp of COUNTRIES) {
    for (let tier = 0; tier < cp.groups.length - 1; tier++) {
      const upper = w.clubs.filter(
        (c) => c.country === cp.code && c.tier === tier && !c.representative,
      );
      const lower = w.clubs.filter(
        (c) => c.country === cp.code && c.tier === tier + 1 && !c.representative,
      );
      const sortedUpper = ranked(w, upper);
      const count = cp.moves[tier];
      let promoted: Club[] = [];
      if (cp.groups[tier + 1].length > 1) {
        promoted = cp.groups[tier + 1].map(
          (_, g) =>
            ranked(
              w,
              lower.filter((c) => c.group === g),
            )[0],
        );
        const pool = cp.groups[tier + 1].flatMap((_, g) =>
          ranked(
            w,
            lower.filter((c) => c.group === g),
          ).slice(1, 4),
        );
        promoted.push(tournament(w, pool, `promotion:${cp.code}:${tier}`));
      } else {
        const order = ranked(w, lower),
          automatic = cp.automatic[tier];
        promoted = order.slice(0, automatic);
        if (count > automatic) {
          const challenger = tournament(
            w,
            order.slice(automatic, automatic + 4),
            `promotion:${cp.code}:${tier}`,
          );
          if (['GER', 'FRA', 'POR', 'NED', 'BEL'].includes(cp.code)) {
            const defender = sortedUpper[sortedUpper.length - count];
            const f: Fixture = {
              id: `${w.year}:barrage:${cp.code}:${tier}`,
              year: w.year,
              round: 50,
              kind: 'playoff',
              home: defender.id,
              away: challenger.id,
              country: cp.code,
              groupKey: 'promotion',
            };
            if (resolveTie(w, f) === challenger.id) promoted.push(challenger);
          } else promoted.push(challenger);
        }
      }
      for (const c of promoted) transfers.push({ club: c, tier });
      for (const c of sortedUpper.slice(-promoted.length))
        transfers.push({ club: c, tier: tier + 1 });
    }
  }
  return transfers;
}
function applyPromotion(w: World, transfers: ReturnType<typeof promotionResults>) {
  for (const t of transfers) t.club.tier = t.tier;
  for (const cp of COUNTRIES) {
    for (let tier = 0; tier < cp.groups.length; tier++) {
      const members = w.clubs
        .filter((c) => c.country === cp.code && c.tier === tier && !c.representative)
        .sort((a, b) => compareIds(a.id, b.id));
      let offset = 0;
      for (let group = 0; group < cp.groups[tier].length; group++) {
        for (const c of members.slice(offset, offset + cp.groups[tier][group])) c.group = group;
        offset += cp.groups[tier][group];
      }
    }
  }
}
/** Standalone promotion retains the same settlement and tier-change boundary. */
export function promote(w: World) {
  applyPromotion(w, promotionResults(w));
}
/** How far the own club went in this season's cups (→HIST-12). */
function cupRuns(w: World): CupRun[] {
  const own = clubOf(w),
    runs: CupRun[] = [];
  const cup = w.cups?.find((c) => c.country === own.country);
  const domestic = cup && ownReached(w, cup.rounds);
  if (cup && domestic)
    runs.push({
      key: 'cup',
      name: cup.name,
      reached: domestic.label,
      ...(domestic.champion ? { champion: true } : {}),
    });
  for (const t of w.europe) {
    if (t.key === 'super' || !t.clubs.includes(w.playerClub)) continue;
    const rounds = t.rounds || [];
    const knockout = ownReached(
      w,
      rounds.filter((r) => !r.label.startsWith(sourceMessage('copy.bracketTree.dbad85ccbc'))),
    );
    const played = (marker: string) =>
      t.fixtures.some(
        (f) => f.id.includes(marker) && (f.home === w.playerClub || f.away === w.playerClub),
      );
    const reached =
      knockout?.label ??
      (played(':second:')
        ? sourceMessage('copy.cupRoute.be35e01438')
        : played(':phase:')
          ? t.format === 'league'
            ? sourceMessage('copy.competitionLabels.6b9ab4d59c')
            : sourceMessage('copy.competitionLabels.6fcd805067')
          : (ownReached(w, rounds)?.label ?? sourceMessage('copy.bracketTree.dbad85ccbc')));
    runs.push({
      key: t.key,
      name: t.name,
      reached,
      ...(t.winner === w.playerClub ? { champion: true } : {}),
    });
  }
  return runs;
}
/**
 * The own league position after each round, from the snapshots the live rank graph draws (pruned
 * after ten seasons). None unless every round was recorded: older saves began mid-season, and a
 * shorter series would put each rank against the wrong round.
 */
function seasonRanks(w: World, tier: number, group: number) {
  const snapshots = (w.rankHistory || [])
    .filter((s) => s.year === w.year && s.round > 0 && s.tier === tier && s.group === group)
    .sort((a, b) => a.round - b.round);
  const ranks = snapshots.map(
    (s) => s.rows.findIndex(([index]) => w.clubs[index]?.id === w.playerClub) + 1,
  );
  return snapshots.length === w.round &&
    snapshots.every((s, i) => s.round === i + 1) &&
    ranks.every((rank) => rank > 0)
    ? ranks
    : undefined;
}
/** The brackets of the own country's cup and every continental knockout but the Super Cup. */
function seasonBrackets(w: World): BracketArchive[] {
  const cup = hasOwner(w) ? w.cups?.find((c) => c.country === clubOf(w).country) : undefined;
  const sources = [
    ...(cup
      ? [{ key: 'cup', id: cupKey(cup.country), rounds: cup.rounds, fixtures: cup.fixtures }]
      : []),
    ...w.europe
      .filter((t) => t.key !== 'super')
      .map((t) => ({ key: t.key, id: t.key, rounds: t.rounds || [], fixtures: t.fixtures })),
  ];
  return sources.flatMap(({ key, id, rounds, fixtures }) => {
    const archived = archivedRounds(w, id, rounds, fixtures);
    return archived ? [{ key, rounds: archived }] : [];
  });
}
/**
 * What a closed season's pages show once its live tables are gone: the league's leading scorers,
 * the own rank after every round, the Club Elo spread against `league` and the brackets.
 */
function seasonRecords(w: World, league: Club[], tier: number, group: number) {
  const scorers = archivedScorers(w),
    ranks = seasonRanks(w, tier, group);
  return {
    ...(scorers ? { scorers } : {}),
    ...(ranks ? { ranks } : {}),
    ...(league.length ? { eloRange: eloRange(w, league) } : {}),
    brackets: seasonBrackets(w),
  };
}
/** Every country's champion and cup winner, with its cup final (→HIST-2, LEAGUE-5). */
function seasonChampions(w: World) {
  return COUNTRIES.map((c) => {
    const cup = w.cups?.find((entry) => entry.country === c.code);
    const cupFinal = cup && finalOf(w, cupKey(c.code), cup.rounds, cup.fixtures);
    return {
      country: c.code,
      club: ranked(
        w,
        w.clubs.filter((cl) => cl.country === c.code && cl.tier === 0 && !cl.representative),
      )[0].id,
      cup: w.cupWinners[c.code],
      ...(cupFinal ? { cupFinal } : {}),
    };
  });
}
/** Every league club's final row: [club index, tier, group, points, goals for, against]. */
function worldStandings(w: World) {
  return w.clubs
    .filter((c) => !c.representative)
    .map((c) => {
      const t = w.tables[c.id];
      return [w.clubs.indexOf(c), c.tier, c.group, t.points, t.gf, t.ga];
    });
}
/** Capture the same domestic clubs as the standings before squads and divisions change. */
function closingClubOvr(w: World, own?: Club) {
  const clubs: Record<string, number> = {};
  for (const club of w.clubs) {
    if (!club.representative && club.id !== own?.id) clubs[club.id] = rating(w, club);
  }
  return { ...(own ? { ownClub: own.id } : {}), clubs };
}
/** Every continental competition decided this season, with its standings and final. */
function europeArchive(w: World) {
  return w.europe
    .filter((t) => t.winner)
    .map((t) => {
      const final = europeFinal(w, t);
      return {
        kind: t.key,
        name: t.name,
        winner: t.winner!,
        field: t.field,
        standings: t.firstStandings,
        secondStandings: t.secondStandings,
        ...(final ? { final } : {}),
      };
    });
}
export function closeSeason(w: World, finishEurope?: (w: World) => void) {
  if (!hasOwner(w)) return closeWorldSeason(w, finishEurope);
  // Clubs of our league as it was played, to see who went down once the season is closed.
  const leagueTiers = new Map(ownLeagueClubs(w).map((club) => [club.id, club.tier]));
  if (w.round < 46 || w.fixtures.some((f) => !f.score))
    throw new Error(sourceMessage('copy.season.fcf04b4e69'));
  // Every path closes on the day after the final round, the day a day step closes on (→LEAGUE-9).
  if (currentDay(w) < SEASON_END_DAY + 1) w.calendar = { day: SEASON_END_DAY + 1 };
  finishCups(w);
  (finishEurope || finishContinental)(w);
  const own = clubOf(w),
    oldTier = own.tier,
    oldGroup = own.group;
  const table = w.tables[own.id],
    order = ranked(w, ownLeagueClubs(w));
  settleLeagueMerit(w, order.findIndex((c) => c.id === own.id) + 1, order.length);
  // An ambitious player's resentment ends with the season (→CLUB-27).
  endAmbition(w);
  const champions = seasonChampions(w);
  // The Ballon d'Or reads the season as played, before any club or player moves (→PLAYER-27);
  // a won bonus clause is booked in the closing season's ledger (→CLUB-29).
  const ballonDor = ballonDorPodium(w, champions);
  payBallonDorBonus(w, ballonDor);
  // The season's money is in: the owner's close settles before the archive records the cash.
  ownerClose(w);
  const valuation = clubValuation(w);
  const europeCoefficients = associationCoefficients(w);
  w.history.push({
    year: w.year,
    tier: oldTier,
    group: oldGroup,
    rank: order.findIndex((c) => c.id === own.id) + 1,
    points: table.points,
    ...(table.deducted !== undefined
      ? { deducted: table.deducted, deductionReason: table.deductionReason }
      : {}),
    played: table.played,
    won: table.won,
    drawn: table.drawn,
    lost: table.lost,
    gf: table.gf,
    ga: table.ga,
    cash: w.cash,
    currency: w.currency,
    income: w.income,
    expense: w.expense,
    fans: own.fans,
    rating: rating(w, own),
    closingClubOvr: closingClubOvr(w, own),
    manager: w.manager.name,
    metrics: ownMatchesOfSeason(w, w.year).reduce(
      (s, m) => addMetrics(s, m.metrics[m.home === w.playerClub ? 0 : 1]),
      zeroMetrics(),
    ),
    standings: worldStandings(w),
    ...archiveLeagueDeductions(w),
    champions,
    ...(europeCoefficients ? { europeCoefficients } : {}),
    europe: europeArchive(w),
    elo: Math.round(eloOf(own)),
    eloRank: eloRank(w),
    squadValue: squadValue(w),
    clubValue: valuation.total,
    runs: cupRuns(w),
    ...seasonRecords(w, order, oldTier, oldGroup),
    ...(ballonDor ? { ballonDor } : {}),
  });
  linkClosedSeason(w, ballonDor, archivedScorerIds(w));
  // The playoff is part of these player lines, while the existing season archive stays as recorded.
  const promotion = promotionResults(w);
  closePlayerLines(w);
  w.lastChampions = champions.map(({ country, club, cup }) => ({ country, club, cup }));
  // Other clubs' books close on the season as played; a founded career keeps none (→ECON-36).
  booksClose(w);
  const startersBeforeDepartures = [...ownStarters(w)];
  const tiers = new Map(w.clubs.map((c) => [c.id, c.tier]));
  const finishes = leagueFinishes(w);
  // Playoffs have settled with the closing season; only now do their clubs change division.
  applyPromotion(w, promotion);
  // Seed any untracked clubs in an older save before this season's fixture lists are discarded.
  retainRecentResults(w);
  refreshReadModels(w);
  // The season's own match material, the playoff's included, expires at the close
  // (→MATCH-5).
  reduceSeasonMaterial(w, w.history[w.history.length - 1]!);
  // The final table and any promotion are credited before the close's departures (→HIST-19).
  captureSeasonClose(w, { tier: oldTier, group: oldGroup });
  closeNpcSummer(w);
  retireAtClose(w);
  evolveClubs(w, tiers);
  settleReputation(w, finishes);
  if (own.tier !== oldTier)
    addEvent(
      w,
      own.tier < oldTier ? 'promotion' : 'relegation',
      own.tier < oldTier
        ? sourceMessage('copy.season.a04944d36e')
        : sourceMessage('copy.season.d1a6287927'),
      sourceMessage('copy.fan_mood.93306a044e', { p0: oldTier + 1, p1: own.tier + 1 }),
    );
  // Titles, promotion and relegation are known: the supporters judge the owner's season.
  fanMoodClose(w);
  addEvent(
    w,
    'season',
    sourceMessage('copy.season.09891565b6'),
    sourceMessage('copy.season.f51bc92c53', {
      p0: w.year,
      p1: String(w.year + 1).slice(2),
      p2: table.points,
    }),
  );
  refreshReadModels(w);
  // The next season opens on 1 August; after 1938/39 the war skips to 1946 (→WORLD-14).
  const closed = w.year;
  w.year = seasonAfter(closed);
  w.calendar = { day: 0 };
  crossWar(w, closed);
  for (const players of Object.values(w.squads ?? {}))
    for (const p of players)
      if (p.loanUntil !== undefined && p.loanUntil <= w.year) returnLoan(w, p);
  atCareerDate(w, { year: closed, day: SEASON_END_DAY + 1 }, () => {
    // The new season's books open before the close pays anything, so its renewals and hires are
    // booked where their events are (→ECON-10).
    w.income = '0';
    w.expense = '0';
    advanceEconomy(w, closed);
    // The new season's operating expenses, in its money and on the division it plays (→ECON-30),
    // before anything this rollover weighs fixed costs.
    w.operatingExpenses = assessOperatingExpenses(w);
    yearlySponsor(w);
    // Each delegated person plans the new season on its fixed costs and cash.
    applyDelegatePlans(w, 'season');
    yearlyStaff(w);
    seasonStaff(w);
    seasonAcademy(w);
    // The top-up's level is the division the club will play in, read before anyone leaves.
    const freeLevel = Math.round(divisionStrength(w));
    // Unrenewed contracts end: those players leave, before 1996 for a compensation (→CLUB-28).
    expireContracts(w);
    // The running contracts' promotion or relegation clauses apply from the first round (→CLUB-29).
    if (own.tier !== oldTier) applyClauses(w, own.tier < oldTier ? 'promotion' : 'relegation');
    for (const p of activePlayers(w)) {
      if (p.loanUntil && p.loanUntil <= w.year) {
        returnLoan(w, p);
        addEvent(
          w,
          'loan-return',
          sourceMessage('copy.careers.a1549f3110', { p0: p.name }),
          sourceMessage('copy.season.f3d7a85a92'),
        );
        continue;
      }
      developAnnually(w, p);
      p.fatigue = 0;
      p.season = zeroMetrics();
    }
    topUpAtClose(w, freeLevel);
    for (const player of startersBeforeDepartures)
      if (player.status === 'retired' || (player.status === 'sold' && !player.loanUntil))
        openNeed(w, player, currentDay(w));
    // A settled XI of grown stars rates past 100 on its adaptation multiplier (up to 1.05,
    // →PLAYER-10); the club's strength keeps the 0–100 scale every club is read on.
    own.strength = clamp(rating(w, own));
    // A summer tour pays, spreads the name and tires the rested squad as the season starts
    // (→ECON-16).
    seasonTour(w);
    settleNpcCoaching(w, true);
    refreshCoachingMarket(w);
    qualifyManagers(w);
  });
  w.europe = [];
  // Contracts may end in the skipped summer. Settle their exact end before any new-season
  // manager refresh opens mentor exposure; otherwise an expiry can close a future exposure.
  settleNpcCoaching(w);
  prepareSeason(w);
  // Relegated clubs may sack their managers into the market (→STAFF-17).
  refreshManagerMarket(
    w,
    new Set(
      w.clubs
        .filter(
          (club) => (leagueTiers.get(club.id) ?? club.tier) < club.tier && club.id !== w.playerClub,
        )
        .map((club) => club.id),
    ),
  );
  refreshStaffMarket(w);
  refreshFreeAgents(w);
  capFreeAgents(w);
  // Every retirement of the close is settled: who left football without the mark leaves (→HIST-25).
  deleteLeavers(w);
  // The new season's first day of club business opens the summer window.
  // NPC opening moves settle when this day is first advanced, after the legal opening snapshot.
  clubDay(w, false);
  sponsorReminder(w);
  refreshReadModels(w);
}
/**
 * The close's top-up (→CLUB-3, CLUB-40): the squad is filled to SQUAD_TARGET with a goalkeeper,
 * each time for the line the formation lacks most. A delegated youth director's call-ups come
 * first, then the ablest free agent of the line rated at most `level`, the average strength of the
 * division the club will play in, and only then a generated 18-year-old five below it, each on
 * that division's market wage: rated against an XI that had outgrown its division they arrived
 * on star wages. Never past the registration limit (→CLUB-44).
 */
export function topUpAtClose(w: World, level: number) {
  const own = clubOf(w),
    youthLevel = Math.max(20, level - 5);
  let i = 0;
  while (
    activePlayers(w).length < SQUAD_TARGET ||
    !activePlayers(w).some((p) => p.position === 'GK')
  ) {
    const position = !activePlayers(w).some((p) => p.position === 'GK') ? 'GK' : refillPosition(w);
    // A delegated youth director's call-ups first, then a free agent of the line, and only then
    // a generated youngster (→CLUB-3, CLUB-43).
    const delegated = isDelegated(w, 'academy');
    if (delegated && callUpProspects(w).length) {
      if (!callUpFor(w, lineOf(position), 'close')) break;
      continue;
    }
    const signed = signFreeAgentAtClose(w, lineOf(position), level);
    if (signed === 'full') break;
    if (signed) continue;
    if (delegated) {
      if (!callUpFor(w, lineOf(position), 'close')) break;
      continue;
    }
    const youth = makePlayer(
      own.country,
      w.seed,
      `${own.id}:youth:${w.year}:${i++}`,
      w.year,
      youthLevel,
      position,
      18,
      own.tier,
    );
    // A refill signs at the close with his contract's clauses (→CLUB-29).
    youth.clauses = signingClauses(w, youth);
    youth.graduate = true;
    if (registrationRoom(w, { ...youth, joined: w.year })) break;
    joinClub(youth, 'domestic', w.year, true);
    w.players.push(youth);
    movePerson(w, youth, w.playerClub, true);
  }
}
/**
 * The close of a season before anyone owns a club (→WORLD-13): the cups, Europe, the archive of
 * what HIST-2 keeps, promotion and relegation, retirements, every club's rise or fall (→LEAGUE-10)
 * and reputation (→LEAGUE-14), then the next season opens on 1 August.
 */
function closeWorldSeason(w: World, finishEurope?: (w: World) => void) {
  if (w.round < 46 || w.fixtures.some((f) => !f.score))
    throw new Error(sourceMessage('copy.season.fcf04b4e69'));
  if (currentDay(w) < SEASON_END_DAY + 1) w.calendar = { day: SEASON_END_DAY + 1 };
  finishCups(w);
  (finishEurope || finishContinental)(w);
  const champions = seasonChampions(w);
  const ballonDor = ballonDorPodium(w, champions);
  const europeCoefficients = associationCoefficients(w);
  w.history.push({
    year: w.year,
    tier: 0,
    group: 0,
    rank: 0,
    points: 0,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    cash: '0',
    currency: w.currency,
    income: '0',
    expense: '0',
    fans: 0,
    rating: 0,
    closingClubOvr: closingClubOvr(w),
    manager: '',
    metrics: zeroMetrics(),
    standings: worldStandings(w),
    ...archiveLeagueDeductions(w),
    champions,
    ...(europeCoefficients ? { europeCoefficients } : {}),
    europe: europeArchive(w),
    brackets: seasonBrackets(w),
    ...(ballonDor ? { ballonDor } : {}),
  });
  linkClosedSeason(w, ballonDor);
  // The playoff is part of these player lines, while the existing season archive stays as recorded.
  const promotion = promotionResults(w);
  closePlayerLines(w);
  w.lastChampions = champions.map(({ country, club, cup }) => ({ country, club, cup }));
  // The books close on the season as played, before anyone moves division (→ECON-36).
  booksClose(w);
  const tiers = new Map(w.clubs.map((c) => [c.id, c.tier]));
  const finishes = leagueFinishes(w);
  applyPromotion(w, promotion);
  retainRecentResults(w);
  closeNpcSummer(w);
  retireAtClose(w);
  evolveClubs(w, tiers);
  settleReputation(w, finishes);
  const closed = w.year;
  w.year = seasonAfter(closed);
  w.calendar = { day: 0 };
  crossWar(w, closed);
  for (const players of Object.values(w.squads ?? {}))
    for (const p of players)
      if (p.loanUntil !== undefined && p.loanUntil <= w.year) returnLoan(w, p);
  atCareerDate(w, { year: closed, day: SEASON_END_DAY + 1 }, () => {
    settleNpcCoaching(w, true);
    refreshCoachingMarket(w);
    qualifyManagers(w);
  });
  w.europe = [];
  settleNpcCoaching(w);
  prepareSeason(w);
  // Relegated clubs may sack their managers; old ones retire (→STAFF-17).
  refreshManagerMarket(
    w,
    new Set(w.clubs.filter((c) => (tiers.get(c.id) ?? c.tier) < c.tier).map((c) => c.id)),
  );
  refreshStaffMarket(w);
  refreshFreeAgents(w);
  capFreeAgents(w);
  deleteLeavers(w);
  clubDay(w, false);
}
/**
 * One round: the days up to and including its league match day, each lived as a day step lives it
 * (→LEAGUE-11), so midweek ties play on their own day before the league matches. Like the round
 * step always has, it carries on past a critical alert; the host stops after the round.
 */
export function advanceRound(w: World, settlement?: Settlement, observe = true) {
  if (w.round >= SEASON_ROUNDS || careerEnded(w)) return undefined;
  beginDays(w);
  const round = w.round;
  let ownPlayback: MatchPlayback | undefined;
  const capture = (world: World, p: MatchPlayback) => {
    ownPlayback = p;
    settlement?.(world, p);
  };
  while (w.round === round && !careerEnded(w)) stepDay(w, capture, observe);
  return ownPlayback;
}
/** The season's remaining rounds unobserved, then its close (→LEAGUE-9). */
export function simulateSeason(w: World) {
  while (w.round < SEASON_ROUNDS && !careerEnded(w)) advanceRound(w, undefined, false);
  // An ended career is over (→ECON-24, OWNER-16): its last season never closes, and a season after
  // an owner's end at the close never starts.
  if (careerEnded(w)) return w;
  closeSeason(w);
  w.revision++;
  return w;
}
/**
 * A league round's matches as two phases: every fixture is computed from the world as it stands at
 * kick-off, then all are recorded in fixture order. Fixtures are independent (each club plays once
 * a round, each fixture draws its own seeded streams and settles its two clubs), so this equals
 * playing and recording one after another, which a round naming a club twice still does.
 */
interface RoundPhase {
  fixtures: Fixture[];
  sequential: boolean;
  jobs: RoundJob[];
  /** Fixtures already computed: our match while the simulator computes the jobs. */
  played: Map<Fixture, MatchPlayback>;
  observe: boolean;
  collect?: () => readonly RoundJobResult[] | undefined;
}
function playFixture(w: World, f: Fixture, observe: boolean) {
  const own = ownFixture(w, f);
  return simulateMatch(w, f, own && observe);
}
/** A round's unplayed fixtures; `sequential` when a club appears in two of them. */
function roundFixtures(w: World, round: number) {
  const fixtures = w.fixtures.filter((f) => f.round === round && !f.score);
  const clubs = new Set(fixtures.flatMap((f) => [f.home, f.away]));
  return { fixtures, clubs, sequential: clubs.size < 2 * fixtures.length };
}
/**
 * Whether every job's clubs play from stored squads, which a helper reads whole from the copy. A
 * generated roster asks whether its places' identities are kept people (`departed`), and a person
 * kept only as a cold row is absent from the copy (→SAVE-32): such a round stays on the engine.
 */
function helperReadable(w: World, jobs: readonly RoundJob[]) {
  return jobs.every(({ fixture }) => !!w.squads?.[fixture.home] && !!w.squads[fixture.away]);
}
/** Phase one's start: the simulator, only on a day with our fixture, gets the other fixtures. */
function beginRound(w: World, observe: boolean, simulator?: RoundSimulator): RoundPhase {
  w.round++;
  const { fixtures, sequential } = roundFixtures(w, w.round);
  const jobs = sequential ? [] : roundJobs(w, fixtures);
  const phase: RoundPhase = { fixtures, sequential, jobs, played: new Map(), observe };
  if (simulator && !sequential && jobs.length < fixtures.length && helperReadable(w, jobs)) {
    phase.collect = simulator(readCopy(w), jobs);
    for (const f of fixtures) if (ownFixture(w, f)) phase.played.set(f, playFixture(w, f, observe));
  }
  return phase;
}
/** A league match day: the round's matches, then its settlement and snapshots. */
function playRound(
  w: World,
  phase: RoundPhase,
  results: readonly RoundJobResult[] | undefined,
  capture: Settlement,
) {
  const { fixtures, observe } = phase;
  if (phase.sequential)
    for (const f of fixtures) {
      const p = playFixture(w, f, observe);
      f.score = p.record.score;
      recordMatch(w, p, true);
      if (ownFixture(w, f)) capture(w, p);
    }
  else {
    // Every result rejoins the world's rosters before anything is recorded; a job without a
    // usable result is computed here, on the world as it stood at kick-off.
    results?.forEach((result, i) => {
      const job = phase.jobs[i];
      const p = job && jobPlayback(w, job, result);
      if (p) phase.played.set(job.fixture, p);
    });
    const playbacks = fixtures.map((f) => phase.played.get(f) ?? playFixture(w, f, observe));
    const ownIndex = observe ? fixtures.findIndex((f) => ownFixture(w, f)) : -1;
    const elsewhere = ownIndex < 0 ? undefined : liveRound(w, fixtures, playbacks, ownIndex);
    fixtures.forEach((f, i) => {
      const p = playbacks[i]!;
      f.score = p.record.score;
      recordMatch(w, p, true);
      if (ownFixture(w, f)) capture(w, elsewhere ? { ...p, elsewhere } : p);
    });
  }
  // Before the takeover only the clubs nobody owns settle: no own squad, money or staff (→WORLD-13).
  const owned = hasOwner(w);
  if (owned) {
    settleTraining(w);
    settleClubRounds(w);
  }
  settleCohesion(w);
  advanceEurope(w, capture, undefined, observe);
  advanceCups(w, capture, undefined, observe);
  if (owned) {
    const ownLeagueSettled = fixtures.some(
      (f) => ownFixture(w, f) && f.kind === 'league' && !!f.score,
    );
    settleRound(w, ownLeagueSettled);
    fanMoodRound(w, ownLeagueSettled);
    // A manager at the floor of trust may resign once the round is settled (→STAFF-47).
    settleManagerTrust(w);
  }
  settleNpcDistress(w, fixtures);
  snapshotStandings(w);
  snapshotScorers(w);
  if (w.round % MARKET_REFRESH_ROUNDS === 0) {
    settleNpcGrowth(w);
    refreshManagerMarket(w);
    // The staff markets move with the managers' (→STAFF-49).
    refreshStaffMarket(w);
    refreshFreeAgents(w);
    refreshCoachingMarket(w);
    qualifyManagers(w);
    // The chief scout redraws his shortlist with the managers' market (→CLUB-33).
    if (owned) drawShortlist(w);
  }
  w.revision++;
}
/** Records an older save may lack, set up before its first day is lived. */
function beginDays(w: World) {
  if (pendingRounds.has(w)) throw new Error(sourceMessage('copy.season.b9a483fa8a'));
  w.calendar ||= { day: currentDay(w) };
  if (!w.rankHistory) snapshotStandings(w);
  ensureScorers(w);
  // The founding world's day zero has no preceding clubDay; settle its opening before advancing.
  npcMarket(w);
}
/**
 * The next day of the world season in its one order (→LEAGUE-11): the close on the day after the
 * final round; a league match day's matches and settlement before its club business; any other
 * day's ties before its club business.
 */
function stepDay(w: World, capture: Settlement, observe: boolean) {
  const day = currentDay(w) + 1;
  w.calendar = { day };
  // The season closes the day after its final round; the empty summer is skipped.
  if (closingDay(w, day)) {
    closeSeason(w);
    w.revision++;
  } else if (leagueDay(w, day)) {
    const phase = beginRound(w, observe);
    playRound(w, phase, phase.collect?.(), capture);
    clubDay(w);
  } else {
    advanceEurope(w, capture, day, observe);
    advanceCups(w, capture, day, observe);
    clubDay(w);
    w.revision++;
  }
}
function closingDay(w: World, day: number) {
  return day > SEASON_END_DAY || day >= seasonLength(w);
}
function leagueDay(w: World, day: number) {
  return w.round < SEASON_ROUNDS && day >= (w.round + 1) * ROUND_INTERVAL_DAYS;
}

/** The world's league match day waiting between `prepareRound` and `completeRound`. */
const pendingRounds = new WeakMap<World, RoundPhase>();
/**
 * The next day's step up to its round's records, when it is a league match day with our fixture
 * and no club named twice; otherwise nothing changes and the day steps through `advanceDays`.
 * `start` receives the round's other fixtures (to post to helpers), then our match plays here.
 * The world stays mid-day, read or changed by nothing, until `completeRound`, so a host can await
 * helper results between the two while the engine itself stays synchronous (→ARCH-6).
 */
export function prepareRound(
  w: World,
  start: (copy: FixtureReadCopy, jobs: readonly RoundJob[]) => void,
  observe = true,
) {
  if (w.critical || careerEnded(w) || pendingRounds.has(w)) return false;
  const day = currentDay(w) + 1;
  if (closingDay(w, day) || !leagueDay(w, day)) return false;
  const { clubs, sequential } = roundFixtures(w, w.round + 1);
  if (sequential || !clubs.has(w.playerClub)) return false;
  beginDays(w);
  w.calendar = { day };
  const phase = beginRound(w, observe, (copy, jobs) => {
    start(copy, jobs);
    return () => undefined;
  });
  pendingRounds.set(w, phase);
  return true;
}
/**
 * The prepared day's remainder, exactly as `advanceDays(w, 1)` lives it: `results` answer the
 * jobs in job order; a missing or unusable one (a failed helper) is computed here. Returns our
 * match's playback.
 */
export function completeRound(
  w: World,
  results: readonly RoundJobResult[] | undefined,
  settlement?: Settlement,
) {
  const phase = pendingRounds.get(w);
  if (!phase) throw new Error(sourceMessage('copy.season.44c7a79148'));
  pendingRounds.delete(w);
  let ownPlayback: MatchPlayback | undefined;
  playRound(w, phase, results, (world, p) => {
    ownPlayback = p;
    settlement?.(world, p);
  });
  clubDay(w);
  return ownPlayback;
}

/**
 * Daily club business outside matches: facility works, academy intake, the transfer market, sponsors, the staff,
 * spring retirement announcements, contract talks, transfer requests and healed injuries. It opens
 * by counting the owner's waiting approvals, once a day on every progression path, the season's
 * close included (→STAFF-48), and closes with the owner's own business (→OWNER-7).
 */
export function clubDay(w: World, settleNpc = true) {
  if (!hasOwner(w)) {
    if (settleNpc) npcMarket(w);
    return worldDay(w);
  }
  countApprovalWaits(w);
  settleNpcCoaching(w);
  qualifyManagers(w);
  progressFacilityWorks(w);
  runAcademyIntake(w);
  dailyMarket(w, settleNpc);
  delegatedBusiness(w);
  dailyStaff(w);
  judgePromises(w);
  announceRetirements(w);
  contractTalks(w);
  transferRequests(w);
  clearHealed(w);
  ownerDay(w);
  continueFacilityWorks(w, tryDebit);
  refreshReadModels(w);
}
/** A day's business before anyone owns a club: other clubs' coaches, managers and retirements. */
function worldDay(w: World) {
  settleNpcCoaching(w);
  qualifyManagers(w);
  announceRetirements(w);
  closeNpcWindow(w);
}
/** Off days only move the clock. Matches and existing weekly costs settle on their due day. */
export function advanceDays(
  w: World,
  days: number,
  settlement?: (w: World, p: MatchPlayback) => void,
  observe = true,
) {
  if (!Number.isInteger(days) || days < 1 || days > 366)
    throw new Error(sourceMessage('copy.season.27d269ae1b'));
  if (w.critical || careerEnded(w)) return undefined;
  beginDays(w);
  let ownPlayback: MatchPlayback | undefined;
  const capture = (world: World, p: MatchPlayback) => {
    ownPlayback = p;
    settlement?.(world, p);
  };
  for (let n = 0; n < days; n++) {
    stepDay(w, capture, observe);
    if (w.critical || careerEnded(w)) break;
  }
  return ownPlayback;
}
