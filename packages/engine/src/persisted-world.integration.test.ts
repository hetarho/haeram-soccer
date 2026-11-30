import { personOf } from './person-reads';
import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../../catalogs/src/index';
import type { Player, World } from '../../contracts/src/types';
import { clubRegistration } from './registration';
import { historyWorld } from './history';
import { LINE_MINIMUM, NPC_SQUAD, clubStyle, xiRating } from './world';
import { lineOf } from './player';
import { advanceDays, advanceRound } from './season';
import { NPC_WAGE_DECISIONS, npcWageBill, npcWageLimit } from './books';
import { FREE_AGENT_CONFIG, FREE_AGENT_FLOW } from './free-agents';
import { npcMarketDays, PLAYER_MOVE_FLOW } from './npc-market';
import { transferWindowDays } from './transfer-window';
import { SEASON_END_DAY } from './calendar';
import { SQUAD_MINIMUM } from './squad-size';
import { freeSigningSourceWitness } from './free-signing-source.testkit';

/**
 * The openings after the war gap keep the squads seven summers without a window left (→WORLD-14),
 * so LEAGUE-10 holds its division order on every other season's first day and from 1949 again.
 */
const POST_WAR_OPENINGS = new Set([1946, 1947, 1948]);

/** Full lived-world regression: the coordinator runs this only at the integrated batch gate. */
function firstDay(w: World) {
  expect(w.round).toBe(0);
  const live = new Set<string>();
  for (const c of w.clubs.filter((c) => !c.representative)) {
    const players = w.squads![c.id]!;
    expect(c.strength, `${w.year}:${c.id}:strength`).toBe(
      xiRating(players.slice(0, 11), clubStyle(c)),
    );
    expect(players.length, `${w.year}:${c.id}`).toBeGreaterThanOrEqual(NPC_SQUAD.size);
    for (const line of Object.keys(LINE_MINIMUM) as (keyof typeof LINE_MINIMUM)[])
      expect(
        players.filter((p) => lineOf(p.position) === line).length,
        `${w.year}:${c.id}:${line}`,
      ).toBeGreaterThanOrEqual(LINE_MINIMUM[line]);
    const registered = clubRegistration(c, w.year, players);
    expect(registered.total).toBeLessThanOrEqual(registered.ceiling);
    expect(registered.counted).toBeLessThanOrEqual(registered.allowed);
    for (const p of players) {
      expect(w.year - p.born).toBeLessThan(42);
      expect(live.has(p.id)).toBe(false);
      live.add(p.id);
    }
  }
  for (const p of w.freeAgents ?? []) {
    expect(live.has(p.id)).toBe(false);
    live.add(p.id);
  }
  if (POST_WAR_OPENINGS.has(w.year)) return live;
  for (const cp of COUNTRIES) {
    const means = cp.groups.map((_, tier) => {
      const clubs = w.clubs.filter((c) => c.country === cp.code && c.tier === tier);
      return clubs.reduce((n, c) => n + c.strength, 0) / clubs.length;
    });
    for (let tier = 1; tier < means.length; tier++)
      expect(means[tier]!, `${w.year}:${cp.code}:${tier}`).toBeLessThan(means[tier - 1]!);
  }
  return live;
}

/** Copy mutable rating inputs each day. Only a changed strength needs the full comparison. */
function squadFacts(players: readonly Player[]) {
  return players.map(({ id, attrs, positions }) => ({
    id,
    attrs: { ...attrs },
    positions: { ...positions },
  }));
}

// This limit caps the 1930–1970 integration run. World generation has its own ARCH-28 budget.
const LIVED_WORLD_LIMIT_MS = 900000;

describe('the persisted world from 1930 to 1970', () => {
  it(
    'keeps full legal squads, unique identities and ordered division means across the war',
    () => {
      const w = historyWorld('persisted-world-invariants');
      const years = [w.year];
      firstDay(w);
      advanceRound(w, undefined, false);
      expect(w.npcSeason!.year).toBe(1930);
      expect(w.npcSeason!.competitions.some((c) => c.players.length > 0)).toBe(true);
      let decisions = 0;
      const previous = NPC_WAGE_DECISIONS.observe;
      const previousMove = PLAYER_MOVE_FLOW.observe;
      const previousFree = FREE_AGENT_FLOW.observe;
      const freeSource = freeSigningSourceWitness();
      FREE_AGENT_FLOW.observe = (kind, player, club) => {
        if (kind === 'release') freeSource.release(w, player.id);
        else freeSource.consume(player.id);
        previousFree?.(kind, player, club);
      };
      let moves = 0;
      PLAYER_MOVE_FLOW.observe = (world, id, move) => {
        moves++;
        expect(world.clubs.some((c) => c.id === move.from)).toBe(true);
        expect(world.clubs.some((c) => c.id === move.to)).toBe(true);
        const last = world.playerRecords?.[id]?.moves.at(-1);
        if (last) expect(last.to, `${id}:${move.year}:${move.day}`).toBe(move.from);
        const held = world.squads?.[move.from]?.some((p) => p.id === id);
        const released = world.people?.[id]?.employment.some(
          (job) => job.role === 'player' && job.club === move.from,
        );
        const arrived = world.squads?.[move.to]?.filter((p) => p.id === id) ?? [];
        if (arrived.length) {
          // A free signing registers the destination before movePerson records the known prior
          // affiliation. Paid market moves are observed before their squad move instead.
          expect(move.fee, `${id}:${move.from}:${move.to}`).toBe('0');
          expect(held).not.toBe(true);
          expect(released || freeSource.accepts(world, id, move), `${id}:${move.from}`).toBe(true);
          expect(arrived).toHaveLength(1);
        } else {
          expect(
            held || released || freeSource.accepts(world, id, move),
            `${id}:${move.from}`,
          ).toBe(true);
        }
      };
      const overAtClose = new Set<string>();
      // A club over its funded envelope lists its highest-paid players (→WORLD-17); when nobody
      // buys, its unsupported commitments stay observable (→ECON-42), but the window never adds to
      // them: its bill at the summer close is at most its bill on the season's first day.
      const openingBill = new Map<string, bigint>();
      NPC_WAGE_DECISIONS.observe = (club, bill, limit, allowed, fee) => {
        decisions++;
        expect(allowed, `${w.year}:${club.id}:${bill}:${fee}:${limit}`).toBe(
          limit === undefined || bill + fee <= limit,
        );
      };
      try {
        while (w.year < 1970) {
          const before = new Map(
            w.clubs
              .filter((c) => !c.representative)
              .map((c) => [
                c.id,
                {
                  strength: c.strength,
                  players: squadFacts(w.squads![c.id]!),
                },
              ]),
          );
          const year = w.year;
          if (w.calendar!.day === SEASON_END_DAY)
            for (const c of w.clubs.filter((c) => !c.representative)) {
              const limit = npcWageLimit(w, c);
              if (limit !== undefined && npcWageBill(w, c) > limit) overAtClose.add(c.id);
            }
          advanceDays(w, 1, undefined, false);
          const day = w.calendar!.day,
            dates = transferWindowDays(w.year);
          if (day === dates.summerClose || day === dates.winterClose) {
            const live = Object.values(w.squads!).flatMap((ps) => ps.map((p) => p.id));
            live.push(...(w.freeAgents ?? []).map((p) => p.id));
            expect(new Set(live).size).toBe(live.length);
            for (const c of w.clubs.filter((c) => !c.representative)) {
              const players = w.squads![c.id]!,
                state = clubRegistration(c, w.year, players);
              expect(state.total).toBeLessThanOrEqual(state.ceiling);
              expect(state.counted).toBeLessThanOrEqual(state.allowed);
              expect(players.length).toBeGreaterThanOrEqual(SQUAD_MINIMUM);
              expect(players.some((p) => p.position === 'GK')).toBe(true);
              if (day === dates.summerClose && overAtClose.has(c.id)) {
                const limit = npcWageLimit(w, c),
                  bill = npcWageBill(w, c);
                expect(
                  limit === undefined ||
                    bill <= limit ||
                    players.length <= SQUAD_MINIMUM ||
                    bill <= (openingBill.get(c.id) ?? -1n),
                  `${w.year}:${c.id}:sell-down`,
                ).toBe(true);
              }
            }
            if (day === dates.summerClose) {
              overAtClose.clear();
              openingBill.clear();
            }
            const marketDays = npcMarketDays(w.year).flat();
            for (const record of Object.values(w.playerRecords ?? {}))
              for (const move of record.moves.filter(
                (m) => m.year === w.year && BigInt(m.fee) > 0n,
              ))
                expect(marketDays).toContain(move.day);
          }
          for (const c of w.clubs.filter((c) => !c.representative)) {
            const last = before.get(c.id)!;
            if (last.strength !== c.strength)
              expect(
                squadFacts(w.squads![c.id]!),
                `${w.year}:${w.calendar?.day}:${c.id}`,
              ).not.toEqual(last.players);
          }
          if (w.year !== year) {
            years.push(w.year);
            const live = firstDay(w);
            for (const place of w.history.at(-1)!.ballonDor ?? [])
              expect(w.playerRecords![place.id]!.linked).toBe(true);
            for (const [id, record] of Object.entries(w.playerRecords ?? {})) {
              const lines = record.lines ?? [];
              expect(new Set(lines.map((line) => `${line.year}:${line.club}`)).size).toBe(
                lines.length,
              );
              expect(lines.every((line) => line.appearances > 0)).toBe(true);
              if (record.retired) {
                // Kept by the link, or with the person a later post keeps in football (→HIST-23/25).
                expect(record.linked || !!personOf(w, id), `${w.year}:${id}:retired`).toBe(true);
                expect(record.retired.profile.id).toBe(id);
                expect(live.has(id), `${w.year}:${id}:retired`).toBe(false);
              }
            }
            expect((w.freeAgents ?? []).length).toBeLessThanOrEqual(FREE_AGENT_CONFIG.cap);
            for (const c of w.clubs.filter((c) => !c.representative)) {
              const limit = npcWageLimit(w, c),
                bill = npcWageBill(w, c);
              if (limit !== undefined && bill > limit) overAtClose.add(c.id);
              if (overAtClose.has(c.id)) openingBill.set(c.id, bill);
            }
          }
        }
      } finally {
        NPC_WAGE_DECISIONS.observe = previous;
        PLAYER_MOVE_FLOW.observe = previousMove;
        FREE_AGENT_FLOW.observe = previousFree;
      }
      expect(decisions).toBeGreaterThan(0);
      expect(moves).toBeGreaterThan(0);
      expect(w.history.filter((h) => h.year < 1955).every((h) => h.ballonDor === undefined)).toBe(
        true,
      );
      expect(years).toEqual([
        1930, 1931, 1932, 1933, 1934, 1935, 1936, 1937, 1938, 1946, 1947, 1948, 1949, 1950, 1951,
        1952, 1953, 1954, 1955, 1956, 1957, 1958, 1959, 1960, 1961, 1962, 1963, 1964, 1965, 1966,
        1967, 1968, 1969, 1970,
      ]);
    },
    LIVED_WORLD_LIMIT_MS,
  );
});
