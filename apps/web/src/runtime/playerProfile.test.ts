import { describe, expect, it } from 'vitest';
import { worldMarketFixture } from '../../../../packages/engine/src/world-market.testkit';
import { squad } from '../../../../packages/engine/src/world';
import { squadPlayer } from './clubProfile';

describe('every player-profile identity on a small prepared roster', () => {
  it('resolves in order, includes players outside the eighteen, clones facts and never creates records', () => {
    const w = worldMarketFixture();
    const rep = w.clubs[2]!;
    rep.representative = true;
    const player = { ...structuredClone(w.players[0]!), id: 'moved' };
    w.squads = {
      foreign: [...Array.from({ length: 18 }, (_, i) => ({ ...player, id: `bench:${i}` })), player],
    };
    const free = { ...structuredClone(player), id: 'free', freeSince: w.year };
    w.freeAgents = [free];
    const retired = { ...structuredClone(player), id: 'retired' };
    w.playerRecords = {
      retired: {
        moves: [],
        linked: true,
        lines: [{ year: w.year - 1, club: 'foreign', appearances: 2, goals: 1, assists: 0 }],
        retired: { year: w.year - 1, club: 'foreign', profile: retired },
      },
    };
    const before = structuredClone(w);
    expect(squadPlayer(w, w.players[0]!.id)!.kind).toBe('own');
    expect(squadPlayer(w, player.id, rep.id)).toMatchObject({
      kind: 'squad',
      club: 'foreign',
      player,
    });
    expect(squadPlayer(w, free.id)!).toMatchObject({ kind: 'free', player: free });
    expect(squadPlayer(w, free.id)!).not.toHaveProperty('club');
    const read = squadPlayer(w, retired.id)!;
    expect(read).toMatchObject({
      kind: 'retired',
      club: 'foreign',
      player: retired,
      lines: w.playerRecords.retired!.lines,
      retired: { year: w.year - 1, club: 'foreign' },
    });
    read.player.attrs.passing = -1;
    read.lines[0]!.goals = -1;
    expect(squadPlayer(w, squad(w, rep)[0]!.id)!.kind).toBe('representative');
    expect(squadPlayer(w, 'unknown')).toBeUndefined();
    expect(w).toEqual(before);
  });

  it('reads a former player of ours where the world holds him now, else as he left (→WEB-59)', () => {
    const w = worldMarketFixture();
    const rep = w.clubs[2]!;
    rep.representative = true;
    const left = { ...structuredClone(w.players[0]!), id: 'left', status: 'sold' as const };
    const live = { ...structuredClone(left), status: 'active' as const, reputation: 77 };
    const gone = { ...structuredClone(left), id: 'gone' };
    const unplaced = { ...structuredClone(left), id: 'unplaced' };
    w.players.push(left, gone, unplaced);
    w.squads = { foreign: [live] };
    const move = (to: string) => ({ year: w.year, day: 1, from: w.playerClub, to, fee: '0' });
    w.playerRecords = {
      left: { moves: [move('foreign')], lines: [] },
      gone: { moves: [move(rep.id)], lines: [] },
    };
    // Sold to a club whose squad the world keeps: his live copy, not the row he left us with.
    expect(squadPlayer(w, 'left')).toMatchObject({ kind: 'squad', club: 'foreign', player: live });
    // Sold where no squad keeps him: as he left, at the club his last move took him to.
    expect(squadPlayer(w, 'gone')).toMatchObject({
      kind: 'representative',
      club: rep.id,
      player: gone,
    });
    expect(squadPlayer(w, 'unplaced')).toMatchObject({ kind: 'free', player: unplaced });
    expect(squadPlayer(w, 'unplaced')).not.toHaveProperty('club');
  });
});
