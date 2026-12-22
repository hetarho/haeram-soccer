import { beforeAll, describe, expect, it } from 'vitest';
import { canonical } from '../../contracts/src/index';
import type { Player, Position, World } from '../../contracts/src/types';
import { legendsMatch } from './legends-match';
import { FORMATIONS } from './player';
import { makePlayer, squadPlaces } from './world';
import { worldMarketFixture } from './world-market.testkit';

const APPS: Record<string, number> = {};
/** A former player: sold in 1948 after two seasons, with `apps` appearances and `goals` for us. */
function leave(w: World, id: string, position: Position, apps: number, goals = 0): Player {
  const p = makePlayer('ENG', w.seed, id, w.year, 45, position, 30, 0);
  p.status = 'sold';
  p.positions = { [position]: 3 };
  p.career[0] = goals;
  w.players.push(p);
  (w.playerRecords ??= {})[id] = {
    moves: [
      { year: 1946, day: 1, from: 'foreign', to: 'own', fee: '0' },
      { year: 1948, day: 1, from: 'own', to: 'foreign', fee: '0' },
    ],
    lines: [1946, 1947].map((year) => ({
      year,
      club: 'own',
      appearances: apps / 2,
      goals: goals / 2,
      assists: 0,
    })),
  };
  APPS[id] = apps;
  reads(w);
  return p;
}
function reads(w: World) {
  w.careerReads = {
    players: Object.fromEntries(
      Object.entries(APPS).map(([id, apps]) => [id, { year: 1947, apps: [0, apps] }]),
    ),
  } as unknown as World['careerReads'];
}
/** Eighteen former players in squad order, the first of them the most capped. */
function career(): World {
  for (const id of Object.keys(APPS)) delete APPS[id];
  const w = worldMarketFixture();
  squadPlaces('balanced').forEach(({ position }, i) =>
    leave(w, `old:${i}`, position, 200 - i * 10),
  );
  return w;
}
const ids = (w: World) => legendsMatch(w).elevens!.map((eleven) => eleven.map((p) => p.id));

describe('the eleven of former players (LEGEND-2)', () => {
  let w: World;
  beforeAll(() => {
    w = career();
  });

  it('fills our formation with a real goalkeeper, and nobody plays twice or for both sides', () => {
    const read = legendsMatch(w);
    expect(read).toMatchObject({ found: 18, missing: [] });
    const [ours, theirs] = read.elevens!;
    const slots = FORMATIONS.balanced.slots.map((slot) => slot.position);
    expect(ours.map((p) => p.position)).toEqual(slots);
    expect(theirs.map((p) => p.position)).toEqual(slots);
    const goal = slots.indexOf('GK');
    expect(w.players.find((p) => p.id === theirs[goal]!.id)!.position).toBe('GK');
    expect(new Set([...ours, ...theirs].map((p) => p.id)).size).toBe(22);
    expect(theirs[goal]!.former).toEqual({
      seasons: 2,
      appearances: APPS[theirs[goal]!.id],
      goals: 0,
    });
    expect(ours[0]!.former).toBeUndefined();
  });

  it('takes appearances, then goals, then identity', () => {
    const w = career();
    const slot = FORMATIONS.balanced.slots.find((s) => s.position !== 'GK')!;
    const holders = FORMATIONS.balanced.slots.filter((s) => s.position === slot.position).length;
    for (let i = 0; i < holders; i++) leave(w, `many:${i}`, slot.position, 500);
    leave(w, 'scorer', slot.position, 500, 40);
    const theirs = ids(w)[1]!;
    expect(theirs).toContain('scorer');
    if (holders > 1) expect(theirs).toContain('many:0');
    expect(theirs).not.toContain(`many:${holders - 1}`);
  });

  it('moves a versatile man rather than leave out a more capped one', () => {
    const w = career();
    const [a, b] = [...new Set(FORMATIONS.balanced.slots.map((s) => s.position))].filter(
      (p) => p !== 'GK',
    );
    const seats = FORMATIONS.balanced.slots.filter((s) => s.position === a).length;
    leave(w, 'versatile', a!, 900).positions = { [a!]: 3, [b!]: 2 };
    for (let i = 0; i < seats; i++) leave(w, `only:${i}`, a!, 800);
    const theirs = ids(w)[1]!;
    expect(theirs).toEqual(
      expect.arrayContaining([
        'versatile',
        ...Array.from({ length: seats }, (_, i) => `only:${i}`),
      ]),
    );
  });

  it('never picks a man at a position he is only awkward in', () => {
    const w = career();
    leave(w, 'awkward', 'GK', 999).positions = { GK: 1 };
    expect(ids(w)[1]).not.toContain('awkward');
  });

  it('keeps a re-signed player ours only, and leaves out loans', () => {
    const w = career();
    const back = w.players.find((p) => p.id === 'old:0')!;
    back.status = 'active';
    for (const p of w.players.filter((p) => p.id.startsWith('own:'))) p.fatigue = 90;
    const out = leave(w, 'lent', FORMATIONS.balanced.slots[1]!.position, 990);
    out.loanUntil = 1951;
    leave(w, 'borrowed', FORMATIONS.balanced.slots[1]!.position, 980);
    w.playerRecords!.borrowed!.moves.forEach((move) => (move.loan = true));
    const read = legendsMatch(w);
    expect(read.found).toBe(17);
    const theirs = read.elevens![1].map((p) => p.id);
    for (const id of ['old:0', 'lent', 'borrowed']) expect(theirs).not.toContain(id);
  });

  it('stays locked with the positions still missing when too few can fill it', () => {
    const w = career();
    const keepers = w.players.filter((p) => p.status === 'sold' && p.position === 'GK').length;
    w.players = w.players.filter((p) => p.status === 'active' || p.position !== 'GK');
    const read = legendsMatch(w, 1);
    expect(read).toMatchObject({ found: 18 - keepers, missing: ['GK'] });
    expect(read.elevens).toBeUndefined();
    expect(read.playback).toBeUndefined();
    expect(legendsMatch(worldMarketFixture())).toMatchObject({
      found: 0,
      missing: FORMATIONS.balanced.slots.map((slot) => slot.position),
    });
  });
});

describe('the exhibition itself (LEGEND-1/3/4)', () => {
  it('repeats a seed, differs on another, scripts cleanly and leaves the career alone', () => {
    const w = career();
    const hurt = w.players.find((p) => p.id === 'own:1')!;
    hurt.fatigue = 80;
    hurt.injury = { until: 9999 } as unknown as Player['injury'];
    const before = canonical(JSON.parse(JSON.stringify(w)));
    const plays = Array.from({ length: 10 }, (_, seed) => legendsMatch(w, seed).playback!);
    for (const p of plays) {
      expect(p.problems).toBeUndefined();
      expect(p.script).toBeDefined();
      expect(p.staging).toBeDefined();
      expect(p.record).toMatchObject({ home: 'own', away: 'legends', exhibition: true });
      expect(p.squads.flat().every((player) => !player.injury && !player.fatigue)).toBe(true);
    }
    expect(legendsMatch(w, 3).playback!.record).toEqual(plays[3]!.record);
    expect(
      new Set(plays.map((p) => canonical(JSON.parse(JSON.stringify(p.record.players))))).size,
    ).toBe(10);
    expect(canonical(JSON.parse(JSON.stringify(w)))).toBe(before);
    expect(w.clubs.some((club) => club.id === 'legends')).toBe(false);
  });

  it('dresses the former players in a kit apart from ours, with our crest', () => {
    const { club, playback } = legendsMatch(career(), 1);
    const { appearance } = playback!.record;
    expect(appearance!.warnings).not.toContain('teams');
    expect(club.identity).toBeDefined();
  });
});
