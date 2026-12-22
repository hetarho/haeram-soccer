/**
 * The exhibition between today's team and an eleven of our former players (spec/ssot/LEGEND.md).
 * A pure read of the career: both sides play as fresh copies on a temporary ground, a world copy
 * where a guest club hosts the former players, and nothing here writes to the world it is given.
 */
import { message as sourceMessage } from '../../contracts/src/messages';
import { MATCH_MODEL_REVISION } from '../../contracts/src/match-model';
import type {
  Club,
  Fixture,
  LegendsMatch,
  LegendsStarter,
  MatchPlayback,
  Player,
  World,
} from '../../contracts/src/types';
import { aggregateRecord, playAggregate } from './aggregate/engine';
import type { AggregateAttributionTrace } from './aggregate/types';
import { identityOf } from './club-identity';
import { lineup } from './lineup';
import { clubManager } from './managerMarket';
import { prepareMatch } from './match';
import { appearanceForFixture } from './match-appearance';
import { ownBench } from './match/bench';
import { M } from './match/record';
import { eraRules } from './match/rules';
import { ownMatchesFrom } from './own-matches';
import { FORMATIONS, type Slot } from './player';
import { playerRecordOf } from './player-records';
import { activePlayers, clubOf, isOwnSeason, slotOvr } from './player-state';
import { compareIds } from './primitives';
import { matchDetail } from './script/detail';
import { ownMatchPlayback } from './script/playback';

/** The temporary club the former players turn out for; no career club has this id. */
const GUEST = 'legends';

/** He plays rested, fit, settled and content (LEGEND-3), a copy with the attributes on his row. */
function fresh(p: Player): Player {
  const copy: Player = { ...p, status: 'active', fatigue: 0, adaptation: 1 };
  delete copy.injury;
  delete copy.unhappy;
  return copy;
}

/**
 * Whether an inactive own row left our first team for good (LEGEND-2): a retirement, a sale or a
 * release, not a loan of ours still running or a borrowed player who only went back.
 */
function leftUs(w: World, p: Player): boolean {
  if (p.status === 'retired') return true;
  const record = playerRecordOf(w, p.id);
  if (p.loanUntil !== undefined || record?.loan?.club === w.playerClub) return false;
  let borrowed = false;
  for (const move of record?.moves ?? [])
    if (move.to === w.playerClub) borrowed = !!move.loan;
    else if (move.from === w.playerClub && !borrowed && !move.loan) return true;
  return !borrowed;
}

/** His appearances for us, as the club's record boards count them (→HIST-13). */
function appearancesOf(w: World): (id: string) => number {
  const reads = w.careerReads;
  if (reads) return (id) => reads.players[id]?.apps[1] ?? 0;
  const counts = new Map<string, number>();
  for (const match of ownMatchesFrom(w, 0))
    for (const line of match.players)
      if (line.metrics[M.minutes]! > 0) counts.set(line.id, (counts.get(line.id) ?? 0) + 1);
  return (id) => counts.get(id) ?? 0;
}

/** The own seasons he appeared in: his closed season lines, then the season in progress. */
function seasonsOf(w: World, id: string): number {
  const years = new Set(
    (playerRecordOf(w, id)?.lines ?? [])
      .filter((line) => line.club === w.playerClub && isOwnSeason(w, line))
      .map((line) => line.year),
  );
  const read = w.careerReads?.players[id];
  if (read?.apps[0]) years.add(read.year);
  return years.size;
}

/** 준수 or better there (→PLAYER-4), and only a real goalkeeper in goal. */
const fills = (p: Player, slot: Slot) =>
  (slot.position === 'GK') === (p.position === 'GK') && (p.positions[slot.position] ?? 0) >= 2;

/**
 * Fills the slots in the players' order: each joins when the eleven can make room for him by moving
 * others between slots they fill too, so nobody is left out for one behind him. Then any two who
 * are better the other way round change places.
 */
function pickEleven(players: readonly Player[], slots: readonly Slot[]) {
  const eleven: (Player | undefined)[] = slots.map(() => undefined);
  const place = (p: Player, tried: Set<number>): boolean =>
    slots.some((slot, i) => {
      if (tried.has(i) || !fills(p, slot)) return false;
      tried.add(i);
      const holder = eleven[i];
      if (holder && !place(holder, tried)) return false;
      eleven[i] = p;
      return true;
    });
  for (const p of players) place(p, new Set());
  const gain = (i: number, j: number) => {
    const a = eleven[i],
      b = eleven[j];
    return a && b && fills(a, slots[j]!) && fills(b, slots[i]!)
      ? slotOvr(a, slots[j]!) +
          slotOvr(b, slots[i]!) -
          slotOvr(a, slots[i]!) -
          slotOvr(b, slots[j]!)
      : 0;
  };
  for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i < slots.length; i++)
      for (let j = i + 1; j < slots.length; j++)
        if (gain(i, j) > 1e-9) {
          [eleven[i], eleven[j]] = [eleven[j], eleven[i]];
          moved = true;
        }
  }
  return eleven;
}

/**
 * Both elevens in our formation and, given a `seed`, one settled and scripted match between them:
 * the same world and seed give the same match. Fewer former players than the formation needs leave
 * it locked, with the positions still missing.
 */
export function legendsMatch(w: World, seed?: number): LegendsMatch {
  const own = clubOf(w),
    slots = FORMATIONS[w.tactic].slots,
    named = eraRules(w.year);
  const apps = appearancesOf(w),
    prospects = new Set(w.academy?.players.map((p) => p.id));
  const former = w.players
    .filter((p) => p.status !== 'active' && !prospects.has(p.id) && leftUs(w, p))
    .sort(
      (a, b) =>
        apps(b.id) - apps(a.id) ||
        b.career[M.goals]! - a.career[M.goals]! ||
        compareIds(a.id, b.id),
    )
    .map(fresh);
  const picked = pickEleven(former, slots);
  const identity = identityOf(w, own.id);
  const club: Club = {
    ...own,
    id: GUEST,
    name: sourceMessage('legends.side'),
    short: sourceMessage('legends.side.short'),
    identity,
  };
  const read: LegendsMatch = {
    club,
    found: former.length,
    missing: slots.flatMap((slot, i) => (picked[i] ? [] : [slot.position])),
  };
  if (read.missing.length) return read;
  const theirs = picked as Player[];
  const ground: World = {
    ...w,
    clubs: [...w.clubs.filter((c) => c.id !== own.id), { ...own, identity }, club],
    players: activePlayers(w).map(fresh),
  };
  const ours = lineup(ground.players, w.tactic, w.manager, w.year);
  const starter = (p: Player, i: number): LegendsStarter => ({
    id: p.id,
    name: p.name,
    position: slots[i]!.position,
    ovr: Math.round(slotOvr(p, slots[i]!)),
  });
  read.elevens = [
    ours.map(starter),
    theirs.map((p, i) => ({
      ...starter(p, i),
      former: {
        seasons: seasonsOf(w, p.id),
        appearances: apps(p.id),
        goals: p.career[M.goals]!,
      },
    })),
  ];
  if (seed !== undefined) {
    const starting = new Set(theirs);
    read.playback = play(ground, seed, [
      [...ours, ...ownBench(ground, ours, named)],
      [...theirs, ...former.filter((p) => !starting.has(p)).slice(0, named.named)],
    ]);
  }
  return read;
}

/** The ordinary result path and script (→MATCH-22/38) between the rosters, ours at home. */
function play(ground: World, seed: number, rosters: [Player[], Player[]]): MatchPlayback {
  const own = clubOf(ground);
  const f: Fixture = {
    id: `${GUEST}:${seed}`,
    year: ground.year,
    round: 1,
    kind: 'league',
    home: own.id,
    away: GUEST,
    country: own.country,
    groupKey: GUEST,
  };
  const prepared = prepareMatch(ground, f, undefined, {
    xis: [rosters[0].slice(0, 11), rosters[1].slice(0, 11)],
    tactics: [ground.tactic, ground.tactic],
  });
  const trace: AggregateAttributionTrace = { moves: [[], []], fouls: [[], []] };
  const match = playAggregate(ground, f, prepared, rosters, undefined, undefined, trace);
  // We keep our home shirt and they take the clearest other one, unless another pairing of the
  // saved shirts is needed to tell the sides apart (→KIT-7).
  const home = appearanceForFixture({ ...ground, kitChoice: { fixtureId: f.id, role: 'home' } }, f);
  return ownMatchPlayback(
    {
      ...aggregateRecord(f, rosters, match, MATCH_MODEL_REVISION),
      appearance: home.warnings.includes('teams') ? appearanceForFixture(ground, f) : home,
      exhibition: true,
    },
    rosters,
    () => matchDetail(match, rosters, trace),
    {
      managers: prepared.teams.map((team) =>
        team.id === own.id ? ground.manager : clubManager(ground, team),
      ),
      seed: `${ground.seed}:${f.id}`,
      observe: true,
    },
  );
}
