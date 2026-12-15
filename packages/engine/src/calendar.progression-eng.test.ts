import { describe, expect, it } from 'vitest';
import { canonical, type World } from '../../contracts/src/index';
import { closedProgressionSeason, progressionCareer } from './calendar.testkit';
import { careerWorld } from './career.testkit';
import { advanceDays, advanceRound, currentDay } from './index';

describe('persistent season calendar', () => {
  const { country, seed } = progressionCareer;
  it(`every progression mode records the same facts (${country} ${seed})`, () => {
    const days = structuredClone(careerWorld(progressionCareer));
    const year = days.year;
    // Halfway through the second season, on its 23rd league match day.
    const done = (w: World) => w.year > year && w.round === 23;
    // Run the daily path independently from the season and round paths.
    while (!done(days)) advanceDays(days, 1, undefined, false);
    // The season command plays the first season round by round and closes it once the final
    // round is played: the very calls the host's advance commands make, so the round and season
    // modes share it and part only in the second season.
    const season = closedProgressionSeason();
    const rounds = structuredClone(season);
    while (!done(rounds)) advanceRound(rounds, undefined, false);
    while (!done(season)) advanceDays(season, 1, undefined, false);
    // The revision counts commands and days differently per mode; it is a counter, not a fact.
    const facts = (w: World) => canonical({ ...w, revision: 0, receiptIds: [] });
    expect(days.history).toHaveLength(1);
    expect(currentDay(days)).toBe(23 * 7);
    const dailyFacts = facts(days);
    expect(facts(rounds)).toBe(dailyFacts);
    expect(facts(season)).toBe(dailyFacts);
  });
});
