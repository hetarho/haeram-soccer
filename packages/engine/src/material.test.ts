import { describe, expect, it } from 'vitest';
import { TD } from '../../contracts/src/detail';
import type { MatchMaterial, MatchRecord } from '../../contracts/src/types';
import { ENABLED_RELEASE } from '../../../tests/fixtures/releases';
import { simulatedWorld } from '../../../tests/fixtures/worlds';
import { CAREER } from './finance.testkit';
import { MaterialTally } from './match/record';
import { country } from '../../catalogs/src/index';
import { closeSeason, simulateMatch } from './index';
import { careerWorld, CAREER_YEAR } from './career.testkit';
import { ranked } from './season';
import { clubOf } from './world';
import { ownSideOf, shotMap, tacticalReport, type MaterialShot } from './material';

/** A record around `material` with both sides' lines: home `h0…`, away `a0…`. */
const recordOf = (material: MatchMaterial, lines: [number, number] = [11, 11]) =>
  ({
    id: 'm',
    home: 'H',
    away: 'A',
    players: [
      ...Array.from({ length: lines[0] }, (_, i) => ({ id: `h${i}`, metrics: [] })),
      ...Array.from({ length: lines[1] }, (_, i) => ({ id: `a${i}`, metrics: [] })),
    ],
    lineCounts: lines,
    material,
  }) as unknown as MatchRecord;

describe('post-match material', () => {
  it('fills material for own matches only', () => {
    const w = careerWorld({ seed: 'material' });
    const ownFixture = w.fixtures.find((f) => f.home === w.playerClub || f.away === w.playerClub)!;
    const [home, away] = w.clubs.filter(
      (c) => c.country === 'ENG' && c.tier === 0 && c.id !== w.playerClub,
    );
    const npcFixture = { ...w.fixtures[0]!, id: 'npc', home: home!.id, away: away!.id };
    const play = (f: typeof ownFixture, observe: boolean) => simulateMatch(w, f, observe).record;

    const own = play(ownFixture, true);
    expect(play(npcFixture, false).material).toBeUndefined();
    expect(play(ownFixture, false).material).toBeUndefined();

    const m = own.material!;
    expect(Object.keys(m).sort()).toEqual(['report', 'shots']);
    expect(m.report).toHaveLength(60);
    // Every shot of both sides is on the map, at the shooter's line.
    const shots = shotMap(own);
    expect(shots.filter((s) => s.side === 0)).toHaveLength(own.metrics[0][4]);
    expect(shots.filter((s) => s.side === 1)).toHaveLength(own.metrics[1][4]);
    expect(shots.filter((s) => s.outcome === 'goal')).toHaveLength(own.score.home + own.score.away);
    for (const s of shots) {
      const line = own.players.slice(s.side === 0 ? 0 : own.lineCounts![0])[s.line]!;
      expect(s.player).toBe(line.id);
      expect(line.metrics[4]).toBeGreaterThan(0);
    }
    for (const s of [0, 1] as const) {
      const report = tacticalReport(own, s)!;
      expect(report.crosses).toBe(own.detail![s][TD.crosses]);
      expect(report.aerials.won).toBeLessThanOrEqual(report.aerials.total);
      expect(report.takeOns.won).toBe(own.metrics[s][8]);
      expect(report.tackles.won).toBe(own.metrics[s][6]);
    }
  });

  it('deletes material at the close', () => {
    // This local career must genuinely finish outside the playoff places; the next case covers
    // material from a playoff played during the close.
    const w = simulatedWorld(CAREER, { rounds: 46 });
    expect(w.year).toBe(CAREER_YEAR);
    expect(w.round).toBe(46);
    const own = clubOf(w),
      cp = country(own.country),
      automatic = cp.automatic[own.tier - 1]!;
    const division = w.clubs.filter(
      (c) => c.country === own.country && c.tier === own.tier && !c.representative,
    );
    const rank = ranked(w, division).findIndex((c) => c.id === own.id) + 1;
    expect(rank).toBeGreaterThan(0);
    expect(rank <= automatic || rank > automatic + 4, `actual non-playoff rank: ${rank}`).toBe(
      true,
    );
    const ownFixture = (f: { home: string; away: string }) =>
      f.home === w.playerClub || f.away === w.playerClub;
    const regular = w.fixtures.filter(
      (f) => f.year === w.year && f.kind === 'league' && ownFixture(f),
    );
    expect(regular).toHaveLength(46);
    expect(regular.every((f) => f.score !== undefined)).toBe(true);
    const fixtures = [
      ...w.fixtures,
      ...(w.cups ?? []).flatMap((cup) => cup.fixtures),
      ...w.europe.flatMap((tournament) => tournament.fixtures),
    ].filter((f) => f.year === w.year && ownFixture(f));
    expect(fixtures.every((f) => f.score !== undefined)).toBe(true);
    expect(fixtures.some((f) => f.kind === 'playoff')).toBe(false);
    const season = w.ownMatches.filter((m) => m.year === w.year);
    expect(regular.every((f) => season.some((m) => m.id === f.id))).toBe(true);
    const playoff = `${w.year}:promotion:${own.country}:${own.tier - 1}:`;
    expect(season.some((m) => m.id.startsWith(playoff))).toBe(false);
    const ownMatchIds = season.map((m) => m.id);
    expect(season.length).toBeGreaterThan(0);
    // Automatic matches keep no material; exercise retention with one watched result.
    expect(season.every((m) => !m.material)).toBe(true);
    season[0]!.material = new MaterialTally().finish();
    const year = w.year;

    closeSeason(w);

    expect(w.ownMatches.filter((m) => m.year === year).map((m) => m.id)).toEqual(ownMatchIds);
    expect(w.ownMatches.some((m) => m.id.startsWith(playoff))).toBe(false);
    const archive = w.history.find((h) => h.year === year)!;
    expect(archive).not.toHaveProperty('heat');
    for (const m of w.ownMatches.filter((m) => m.year === year)) {
      expect(m.material).toBeUndefined();
      // Outcomes, xG and counters stay (→MATCH-5).
      expect(m.score).toBeDefined();
      expect(m.xg).toBeDefined();
    }
  });

  it("the promotion playoff's material is reduced at the close", () => {
    // On the candidate this club plays its division's promotion playoff, which `promote` plays
    // inside the close. Where it finishes is the football's to decide, so it takes the record of
    // the club in the playoff's second place: tied there, it ranks at most one place either way,
    // still among the four the playoff takes after the direct places.
    const w = simulatedWorld(CAREER, { rounds: 46 }, ENABLED_RELEASE);
    const year = w.year;
    const own = clubOf(w),
      cp = country(own.country),
      automatic = cp.automatic[own.tier - 1]!;
    const division = w.clubs.filter(
      (c) => c.country === own.country && c.tier === own.tier && !c.representative,
    );
    w.tables[w.playerClub] = { ...w.tables[ranked(w, division)[automatic + 1]!.id]! };
    // Its ties are named by the boundary it plays for, read before the close moves any club.
    const ties = `${year}:promotion:${own.country}:${own.tier - 1}:`;

    closeSeason(w);

    // Whichever ties it played: its semi-final, and the final when it wins that (the football
    // decides which, so T445's second balls changed them).
    const playoff = w.ownMatches.filter((m) => m.id.startsWith(ties));
    expect(playoff.length).toBeGreaterThan(0);
    for (const m of playoff) {
      expect(m.material).toBeUndefined();
      // Outcomes, highlights, match xG and counters stay (→MATCH-5).
      expect(m.score).toBeDefined();
      expect(m.highlights.length).toBeGreaterThan(0);
      expect(m.xg).toHaveLength(2);
      expect(m.metrics).toHaveLength(2);
      expect(m.detail).toHaveLength(2);
    }
    expect(w.history.find((h) => h.year === year)!).not.toHaveProperty('heat');
  });

  it('decodes what it encodes', () => {
    const t = new MaterialTally();
    t.possessionAt(0, 'settled');
    t.shot(0, 9, 'goal', { x: 96.24, y: 33.96, xg: 0.314, header: false, setPiece: true });
    t.shot(1, 6, 'save', { x: 90, y: 40, xg: 0.08, header: true, setPiece: false });
    t.possessionAt(1, 'counter');
    t.shot(1, 2, 'block', { x: 82.5, y: 20, xg: 0.05, header: false, setPiece: false });
    t.regain(0, [75, 10]);
    t.regain(1, [20, 10]);
    t.entry(0, [60, 30], [72, 30]);
    t.entry(0, [80, 50], [95, 50]);
    t.aerial(1);
    t.takeOn(0);
    t.dribble(0);
    t.tackle(1);
    t.pass(0, 'cross');
    t.pass(0, 'through');
    t.pass(1, 'cutBack');
    const r = recordOf(t.finish());
    const shots: MaterialShot[] = shotMap(r);
    expect(shots).toEqual([
      {
        side: 0,
        line: 9,
        player: 'h9',
        x: 96.2,
        y: 34,
        xg: 0.31,
        outcome: 'goal',
        header: false,
      },
      { side: 1, line: 6, player: 'a6', x: 90, y: 40, xg: 0.08, outcome: 'save', header: true },
      { side: 1, line: 2, player: 'a2', x: 82.5, y: 20, xg: 0.05, outcome: 'block', header: false },
    ]);
    // On a saved record the opponent's lines are gone: the shot keeps its line, not a name.
    const saved = recordOf(r.material!, [11, 0]);
    expect(shotMap(saved)[1]).not.toHaveProperty('player');
    expect(ownSideOf(saved)).toBe(0);

    expect(tacticalReport(r, 0)).toEqual({
      finalThirdEntries: [0, 0, 1, 0, 0],
      boxEntries: [0, 0, 0, 1, 0],
      regains: [0, 0, 1],
      losses: [0, 0, 1],
      setPieceShots: 1,
      setPieceGoals: 1,
      aerials: { won: 0, total: 1 },
      takeOns: { won: 1, total: 1 },
      tackles: { won: 0, total: 0 },
      counterAttacks: 0,
      counterShots: 0,
      highRegains: 1,
      crosses: 1,
      cutBacks: 0,
      throughBalls: 1,
    });
    expect(tacticalReport(r, 1)).toMatchObject({
      regains: [1, 0, 0],
      losses: [1, 0, 0],
      aerials: { won: 1, total: 1 },
      tackles: { won: 1, total: 2 },
      counterAttacks: 1,
      counterShots: 1,
      cutBacks: 1,
    });
  });
});
