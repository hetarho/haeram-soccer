import { message as sourceMessage } from '../../contracts/src/messages';
import type { Fixture, World } from '../../contracts/src/types';

export const SEASON_ROUNDS = 46;
export const ROUND_INTERVAL_DAYS = 7;
/** Day of the final round; the season closes the next day and the empty summer is skipped. */
export const SEASON_END_DAY = SEASON_ROUNDS * ROUND_INTERVAL_DAYS;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The clock is part of the world; browser wall time never affects outcomes. */
export function currentDay(w: World) {
  return w.calendar?.day ?? w.round * ROUND_INTERVAL_DAYS;
}
export function seasonLength(w: World) {
  return daysInSeason(w.year);
}
/** Days from 1 August of `year` to 1 August of the next year. */
export function daysInSeason(year: number) {
  return (Date.UTC(year + 1, 7, 1) - Date.UTC(year, 7, 1)) / DAY_MS;
}
/** Today counted from 1 August of `year`, so dates survive the season rollover. */
export function dayCountedFrom(w: World, year: number) {
  let day = currentDay(w);
  for (let y = year; y < w.year; y++) day += daysInSeason(y);
  return day;
}
/** League matches on the weekend; cup and continental ties three days earlier, midweek. */
export function fixtureDay(f: Pick<Fixture, 'round' | 'kind'>) {
  return f.round * ROUND_INTERVAL_DAYS - (f.kind === 'europe' || f.kind === 'cup' ? 3 : 0);
}
/** A game-calendar day as a UTC instant, for stored source dates and localized displays. */
export function seasonDayUtc(year: number, day: number) {
  return Date.UTC(year, 7, 1) + day * DAY_MS;
}
function dateLabel(year: number, day: number) {
  const date = new Date(seasonDayUtc(year, day));
  return sourceMessage('copy.calendar.d66339cc3d', {
    p0: date.getUTCFullYear(),
    p1: date.getUTCMonth() + 1,
    p2: date.getUTCDate(),
  });
}
export function seasonDate(w: World) {
  return dateLabel(w.year, currentDay(w));
}
/** Today as a numeric date, 1951.10.29: the clock's own reading on home, views and matches. */
export function todayStamp(w: World) {
  const date = new Date(seasonDayUtc(w.year, currentDay(w)));
  return date.toISOString().slice(0, 10).replaceAll('-', '.');
}
export function fixtureDate(_w: World, f: Fixture) {
  return dateLabel(f.year, fixtureDay(f));
}
/** The earliest unplayed own fixture of this season: day, then id; one pass, no copies. */
export function nextOwnFixture(w: World) {
  const club = w.playerClub;
  let best: Fixture | undefined;
  let bestDay = 0;
  const scan = (fixtures: readonly Fixture[]) => {
    for (const f of fixtures) {
      if (f.home !== club && f.away !== club) continue;
      if (f.score || f.year !== w.year || !(f.round <= SEASON_ROUNDS)) continue;
      const day = fixtureDay(f);
      if (!best || day < bestDay || (day === bestDay && f.id < best.id)) {
        best = f;
        bestDay = day;
      }
    }
  };
  scan(w.fixtures);
  for (const t of w.europe) scan(t.fixtures);
  for (const cup of w.cups || []) scan(cup.fixtures);
  return best;
}
export function daysUntilNextMatch(w: World) {
  const next = nextOwnFixture(w);
  return next ? Math.max(0, fixtureDay(next) - currentDay(w)) : undefined;
}

/** Day index of a calendar date inside the season that starts on August 1 of `seasonYear`. */
export function seasonDayOf(seasonYear: number, month: number, date: number) {
  const year = month >= 8 ? seasonYear : seasonYear + 1;
  return (Date.UTC(year, month - 1, date) - Date.UTC(seasonYear, 7, 1)) / DAY_MS;
}
/** Human date for any season day, used by schedules that are not fixtures. */
export function seasonDayLabel(seasonYear: number, day: number) {
  return dateLabel(seasonYear, day);
}
/** The European Cup starts in 1955 (→EURO). */
export const EUROPEAN_CUP_START = 1955;
