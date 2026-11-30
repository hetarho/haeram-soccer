/**
 * Season-close journeys open a typed save shortly before the season's last own match and play only
 * the final stretch and the close through the UI (→ARCH-23): about two to four minutes of UI
 * progression a season on CI runners, spent once in Node and kept in the world cache (→ARCH-21).
 */
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import type { ResponsibilityKey, World } from '../../packages/contracts/src/types';
import { careerWorld, type CareerInput } from '../../packages/engine/src/career.testkit';
import { advanceRound } from '../../packages/engine/src/season';
import { cachedWorld } from '../fixtures/cached-world';
import { continueSlot, seedSlot } from './slots';

/**
 * The modules the late-season builder runs: the career kit and, through the world fixtures, the
 * season. The builder below is part of the cache identity through `LATE_SEASON_RECIPE`, so the
 * Playwright and slot helpers this file also imports never invalidate an engine-only world.
 */
const DEPENDENCIES = [
  fileURLToPath(new URL('../../packages/engine/src/career.testkit.ts', import.meta.url)),
  fileURLToPath(new URL('../fixtures/worlds.ts', import.meta.url)),
];
/** Raise it whenever `lateSeasonWorld`'s builder changes what it builds. */
const LATE_SEASON_RECIPE = 1;

/** Every business decision delegated, as `finishSeason` sets them for the season it plays. */
const DELEGATED: ResponsibilityKey[] = [
  'manager',
  'staff',
  'contracts',
  'recruitment',
  'sales',
  'academy',
  'sponsors',
];

/** The calendar round that plays the own club's last league fixture of the season in progress. */
export function lastOwnLeagueRound(w: World) {
  const own = w.fixtures.filter(
    (f) =>
      f.kind === 'league' &&
      f.year === w.year &&
      (f.home === w.playerClub || f.away === w.playerClub),
  );
  if (!own.length) throw new Error(`No own league fixture in ${w.year}`);
  return Math.max(...own.map((f) => f.round));
}

/**
 * `input`'s takeover career with every business decision delegated, lived unobserved through the
 * calendar rounds before its last own league fixture, so that fixture, the rest of the season's
 * events and its close remain to be played. A 20-club league's last fixture can fall in round 45 of
 * the 46-round calendar, so the round is read from the fixture schedule, not counted. `input`
 * names its seed, year and club, so the fixture defaults (a 1950 lower-division club) never apply.
 */
export function lateSeasonWorld(
  input: Required<Pick<CareerInput, 'seed' | 'year' | 'club'>> & CareerInput,
) {
  return cachedWorld(
    `late-season:${JSON.stringify(input)}`,
    () => {
      const w = careerWorld(input);
      for (const key of DELEGATED) w.settings!.responsibilities[key] = 'delegated';
      const last = lastOwnLeagueRound(w);
      while (w.round < last - 1) advanceRound(w, undefined, false);
      return w;
    },
    { dependencies: DEPENDENCIES, input: LATE_SEASON_RECIPE },
  );
}

/**
 * Opens `world` from slot 1 at the start address (→WEB-62) and waits for its home; returns the own
 * club's name. Built in Node, the world takes the same import and validation as a player's file.
 */
export async function openLateSeason(page: Page, world: World) {
  await seedSlot(page, world);
  await page.goto('/');
  await continueSlot(page);
  // A late-season or multi-season world opens in seconds locally and several times that on a CI
  // runner beside other journeys, so it gets the import's minute.
  await expect(page.getByTestId('club-hub')).toBeVisible({ timeout: 60_000 });
  return world.clubs.find((club) => club.id === world.playerClub)!.name;
}
