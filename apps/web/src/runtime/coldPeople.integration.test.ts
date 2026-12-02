import { describe, expect, it } from 'vitest';
import { canonical } from '../../../../packages/contracts/src/index';
import {
  attachRecordStore,
  type RecordStore,
} from '../../../../packages/contracts/src/record-store';
import {
  advanceDays,
  completeRound,
  prepareRound,
  simulateSeason,
} from '../../../../packages/engine/src/index';
import { currentDay, seasonLength } from '../../../../packages/engine/src/calendar';
import { manualSettings } from '../../../../packages/engine/src/testing';
import { cachedWorld } from '../../../../tests/fixtures/cached-world';
import { memoryRecordStore } from '../../../../tests/fixtures/node-sqlite';
import { simulatedWorld } from '../../../../tests/fixtures/worlds';
import { CAREER, world } from '../../../../packages/engine/src/finance.testkit';
import { saveMovingCold } from '../adapters/coldMovers';
import { RowSaver } from '../adapters/rowSaver';
import { worldFacts } from '../adapters/worldRows';
import {
  ownMatchesAgainst,
  ownMatchesFrom,
  ownMatchesOfSeason,
} from '../../../../packages/engine/src/own-matches';
import type { World } from '../../../../packages/contracts/src/types';
import { addEvent, eventsOfYear } from '../../../../packages/engine/src/events';
import { newsBefore, newsPage, newsTotal } from '../../../../packages/engine/src/news';
import { transferLedger } from '../../../../packages/engine/src/transfer-records';
import {
  archiveOf,
  archiveSummaries,
  HOT_ARCHIVE_SEASONS,
} from '../../../../packages/engine/src/archives';
import { clubRecords } from './clubRecords';
import { createFixtureHelper } from './fixtureHelper';
import { headToHead } from './headToHead';
import { HelperPool, playDay, type HelperPort } from './helperPool';
import { storedWorld } from './host';

/** Real helper code across cloned messages; only thread scheduling is replaced by a microtask. */
function port(): HelperPort {
  const answer = createFixtureHelper();
  const helper: HelperPort = {
    onmessage: null,
    postMessage(job) {
      const received = structuredClone(job);
      queueMicrotask(() => helper.onmessage?.({ data: structuredClone(answer(received)) }));
    },
  };
  return helper;
}

/** `w` opened from its database as the host opens a game: the rows not marked cold. */
function open(store: RecordStore) {
  const w = attachRecordStore(storedWorld(store), store);
  const saver = new RowSaver(store);
  saver.prime(w);
  return { w, saver };
}

/**
 * The host's own-match reads — club records, head-to-head and a season's archive — on `saved`, whose
 * earlier seasons' matches are cold, against `reference`, which holds every match (→SAVE-32).
 */
function expectSameMatchReads(saved: World, reference: World) {
  const own = reference.playerClub;
  const opponent = reference.ownMatches.map((m) => (m.home === own ? m.away : m.home))[0]!;
  expect(clubRecords(ownMatchesFrom(saved, 0), own)).toEqual(
    clubRecords(reference.ownMatches, own),
  );
  expect(headToHead(ownMatchesAgainst(saved, opponent), own, opponent)).toEqual(
    headToHead(reference.ownMatches, own, opponent),
  );
  for (const year of new Set(reference.ownMatches.map((m) => m.year)))
    expect(ownMatchesOfSeason(saved, year)).toEqual(
      reference.ownMatches.filter((m) => m.year === year),
    );
  // Events and news of seasons before last season read alike from their cold rows (T1017).
  for (const year of new Set(reference.events.map((e) => e.year)))
    expect(eventsOfYear(saved, year)).toEqual(reference.events.filter((e) => e.year === year));
  expect(transferLedger(saved)).toEqual(transferLedger(reference));
  expect(newsTotal(saved)).toBe(newsTotal(reference));
  expect(newsPage(saved, 0, 50)).toEqual(newsPage(reference, 0, 50));
  expect(newsBefore(saved)).toEqual(newsBefore(reference));
  // Season archives older than seven seasons read alike from their cold rows (T1018).
  expect(archiveSummaries(saved)).toEqual(archiveSummaries(reference));
  for (const season of reference.history) expect(archiveOf(saved, season.year)).toEqual(season);
}

describe('people, player records and own matches leaving memory at every save (→SAVE-32, →ARCH-5)', () => {
  it('plays a season alike with a cold move after every day and without saves', async () => {
    // Eight seasons after the takeover, so the run spans more than eight archived seasons and the
    // oldest archives leave memory (T1018); retired people its records link are kept (→HIST-23).
    // The owner holds his manual work (→WEB-120): with everything delegated this career ends at
    // the fans' verdict after six seasons, short of the archives the cold move is read on.
    const start = cachedWorld('owner-seasons-8', () => {
      const w = world();
      w.settings = manualSettings();
      for (let season = 0; season < 8; season++) simulateSeason(w);
      return w;
    });
    // Synthetic funding avoids bankruptcy while every club, fixture and business day is simulated.
    start.cash = '99999999999';
    const referenceStore = memoryRecordStore();
    new RowSaver(referenceStore).save(start);
    let reference = storedWorld(referenceStore);
    const store = memoryRecordStore();
    new RowSaver(store).save(start);
    let { w: saved, saver } = open(store);
    saveMovingCold(saved, saver);
    const everyone = Object.keys(reference.people!).length;
    expect(Object.keys(saved.people!).length).toBeLessThan(everyone);
    // Retired players' linked records leave with them (T1015).
    const records = (w: typeof saved) => Object.keys(w.playerRecords ?? {}).length;
    expect(records(saved)).toBeLessThan(records(reference));
    // Last season's own matches leave memory; every host read answers as before (T1016).
    expect(saved.ownMatchesBase).toBeGreaterThan(0);
    expect(saved.ownMatches.length).toBeLessThan(reference.ownMatches.length);
    expect(saved.historyBase).toBeGreaterThan(0);
    expectSameMatchReads(saved, reference);
    expect(worldFacts(saved)).toBe(canonical(reference));

    // Fixture helpers play the saved world's other matches; the reference plays alone (→ARCH-6).
    const pool = new HelperPool([port(), port()]);
    const year = reference.year,
      maxDays = seasonLength(reference) + 15;
    let days = 0;
    while (reference.year === year || currentDay(reference) < 8) {
      expect(days++).toBeLessThan(maxDays);
      for (const w of [reference, saved])
        if (w.critical) {
          // The host's explicit acknowledgement resumes an informational critical stop.
          delete w.critical;
          w.revision++;
        }
      if (days === 120) {
        // Reopening reads only the people memory held at the last save.
        expect(worldFacts(saved)).toBe(canonical(reference));
        reference = structuredClone(reference);
        ({ w: saved, saver } = open(store));
      }
      advanceDays(reference, 1, undefined, false);
      await playDay(pool, saved, false, { advanceDays, prepareRound, completeRound });
      saveMovingCold(saved, saver);
      expect(reference.bankrupt).toBeFalsy();
    }
    expect(saved.year).toBe(year + 1);
    expect(store.count('person', { cold: true })).toBeGreaterThan(0);
    expect(store.count('player_record', { cold: true })).toBeGreaterThan(0);
    expect(records(saved)).toBeLessThan(records(reference));
    expect(Object.keys(saved.people!).length).toBeLessThan(Object.keys(reference.people!).length);
    // The closed season's matches followed across the close (T1016).
    expect(saved.ownMatches.every((m) => m.year === saved.year)).toBe(true);
    expect(store.count('own_match', { cold: true })).toBe(saved.ownMatchesBase);
    expect(store.count('own_match', { cold: true, year })).toBeGreaterThan(0);
    // Events and news buckets before last season left memory too (T1017).
    expect(saved.events.every((e) => e.year >= saved.year - 1)).toBe(true);
    expect(saved.eventsBase).toBeGreaterThan(0);
    expect(store.count('event', { cold: true })).toBe(saved.eventsBase);
    expect(
      Object.keys(saved.newsJournal?.seasons ?? {}).every((y) => Number(y) >= saved.year - 1),
    ).toBe(true);
    // Archives older than seven seasons followed across the close (T1018).
    expect(saved.history.every((h) => h.year >= saved.year - HOT_ARCHIVE_SEASONS)).toBe(true);
    expect(store.count('season_archive', { cold: true })).toBe(saved.historyBase);
    expect(saved.historyBase).toBeGreaterThan(1);
    expectSameMatchReads(saved, reference);
    expect(worldFacts(saved)).toBe(canonical(reference));
  }, 900_000);

  it('seeds the next caretaker from the same departure count as the career scan (T1017)', () => {
    const w = structuredClone(simulatedWorld(CAREER, { seasons: 1 }));
    delete w.managerDepartures;
    addEvent(w, 'manager-departure', 'a', 'b');
    // `resign` names the interim by this count; it was the scan of every departure event.
    expect(w.managerDepartures).toBe(
      w.events.filter((event) => event.kind === 'manager-departure').length,
    );
  });
});
