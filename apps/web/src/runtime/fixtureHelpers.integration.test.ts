import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { canonical } from '../../../../packages/contracts/src/index';
import type { World } from '../../../../packages/contracts/src/types';
import {
  advanceDays,
  completeRound,
  MATCH_MODEL_RELEASE,
  nextWork,
  prepareRound,
  workDays,
} from '../../../../packages/engine/src/index';
import { careerWorld } from '../../../../packages/engine/src/career.testkit';
import {
  currentDay,
  daysInSeason,
  ROUND_INTERVAL_DAYS,
  seasonLength,
} from '../../../../packages/engine/src/calendar';
import { movePerson } from '../../../../packages/engine/src/npc-continuity';
import { persistedFixturePlayer } from '../../../../packages/engine/src/player-fixtures.testkit';
import { createFixtureHelper } from './fixtureHelper';
import { HelperPool, playDay, type HelperPort } from './helperPool';

/** Real helper code across cloned messages; only thread scheduling is replaced by a microtask. */
function channel() {
  const answer = createFixtureHelper();
  const traffic = { copies: 0, patches: 0, sessions: new Set<string>() };
  const port: HelperPort = {
    onmessage: null,
    postMessage(job) {
      const received = structuredClone(job);
      if (received.copy !== undefined) traffic.copies++;
      if (received.patch !== undefined) traffic.patches++;
      traffic.sessions.add(received.session);
      queueMicrotask(() => port.onmessage?.({ data: structuredClone(answer(received)) }));
    },
  };
  return { port, traffic };
}

function expectSameWorld(helped: World, reference: World) {
  const expected = canonical(reference);
  // Structurally identical worlds share this encoding. Optional fields absent on one side
  // can still be canonically equal, so compare both encodings when the structures differ.
  if (!isDeepStrictEqual(helped, reference)) expect(canonical(helped)).toBe(expected);
}

function transfer(w: World) {
  const held = persistedFixturePlayer(w);
  expect(held).toBeDefined();
  const { club: from, player } = held!;
  const to = w.clubs.find(
    (c) => c.id !== from.id && c.id !== w.playerClub && !c.representative && w.squads?.[c.id],
  )!;
  expect(w.people?.[player.id]).toMatchObject({ club: from.id, playing: 'active' });
  movePerson(w, player, to.id);
}

/**
 * A complete season, a retained-player transfer, a reload and the next season's opening, played
 * once by the engine alone and once through `pool`; the worlds stay equal throughout.
 */
async function playSeasonAgainstReference(pool: HelperPool) {
  // Synthetic funding avoids bankruptcy while every club, fixture and business day is simulated.
  let reference = careerWorld({ country: 'BEL', seed: 'replica-season' }, MATCH_MODEL_RELEASE);
  reference.cash = '99999999999';
  const completion = ROUND_INTERVAL_DAYS;
  const trainingLevel = reference.trainingGround + 1;
  reference.facilityAutoUpgrade = { training: 'armed' };
  reference.facilityWorks = {
    training: {
      to: trainingLevel,
      year: reference.year - 1,
      day: daysInSeason(reference.year - 1) + completion - workDays('training', trainingLevel),
    },
  };
  const successor = nextWork({ ...reference, trainingGround: trainingLevel }, 'training')!;
  let helped = structuredClone(reference);
  const year = reference.year,
    maxDays = seasonLength(reference) + 15;
  let days = 0;
  while (reference.year === year || currentDay(reference) < 8) {
    expect(days++).toBeLessThan(maxDays);
    for (const w of [reference, helped]) {
      // The host's explicit acknowledgement resumes an informational critical stop.
      if (w.critical) {
        delete w.critical;
        w.revision++;
      }
    }
    if (days === 29) {
      transfer(reference);
      transfer(helped);
    }
    if (days === 43) {
      reference = structuredClone(reference);
      helped = structuredClone(helped);
    }
    const before = [reference.year, currentDay(reference)];
    advanceDays(reference, 1, undefined, false);
    await playDay(pool, helped, false, { advanceDays, prepareRound, completeRound });
    expect(reference.bankrupt).toBeFalsy();
    expect([reference.year, currentDay(reference)]).not.toEqual(before);
    if (days === completion) {
      expect(helped.facilityWorks?.training).toEqual({
        to: successor.to,
        year,
        day: completion,
      });
      expect(helped.events.filter((event) => event.kind === 'facility')).toMatchObject([
        { amount: successor.cost },
      ]);
    }
    if (days % 7 === 0 || reference.year !== year) expectSameWorld(helped, reference);
  }
  expect(helped.year).toBe(year + 1);
  expect(helped.round).toBeGreaterThan(0);
  expectSameWorld(helped, reference);
  expect(pool.active).toBe(true);
}

// One configuration per test: each plays its own season against the engine alone (ARCH-6).
describe('incremental fixture helpers through campaign transitions', () => {
  it('matches a complete season, a retained-player transfer, reload and the next season', async () => {
    const ports = [channel(), channel()];
    await playSeasonAgainstReference(
      new HelperPool(
        ports.map((p) => p.port),
        undefined,
        undefined,
        false,
      ),
    );
    for (const { traffic } of ports) {
      expect(traffic.copies).toBeGreaterThanOrEqual(3);
      expect(traffic.patches).toBeGreaterThan(0);
      expect(traffic.sessions.size).toBe(2);
    }
  });

  it('matches the same season when the engine worker takes a share beside two helpers', async () => {
    await playSeasonAgainstReference(new HelperPool([channel().port, channel().port]));
  });

  it('matches the same season with three helpers and the engine share', async () => {
    await playSeasonAgainstReference(
      new HelperPool([channel().port, channel().port, channel().port]),
    );
  });
});
