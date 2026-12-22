import { describe, expect, it } from 'vitest';
import type { MatchRecord, Player, World } from '../../../../../../packages/contracts/src/types';
import type { MatchStory } from '../../../runtime/matchView';
import type { Tallies } from '../../../runtime/playerTallies';
import type { ProjectedWorld } from '../../../runtime/protocol';
import { matchStories, storyEndings } from './stories';

type Line = [goals: number, minutes: number];
const metrics = (goals = 0, minutes = 0) => {
  const row = Array<number>(12).fill(0);
  row[0] = goals;
  row[10] = minutes;
  return row;
};
const player = (id: string, over: Partial<Player> = {}) =>
  ({
    id,
    name: `Name ${id}`,
    status: 'active',
    joined: 1950,
    career: metrics(),
    ...over,
  }) as Player;
const club = (id: string, tier = 1) => ({ id, name: `Club ${id}`, country: 'ENG', tier, group: 0 });
const match = (id: string, home: string, away: string, score?: [number, number], over = {}) =>
  ({
    id,
    year: 1950,
    round: 1,
    kind: 'league',
    home,
    away,
    ...(score ? { score: { home: score[0], away: score[1] } } : {}),
    ...over,
  }) as unknown as MatchRecord;
const row = (points: number, played = 6) => ({ points, played, gf: 0, ga: 0 });
const tally = (apps: Record<string, number>) =>
  ({
    players: Object.fromEntries(Object.entries(apps).map(([id, n]) => [id, { apps: [0, n] }])),
    leagueReds: {},
  }) as unknown as Tallies;

const REGULAR = player('regular');
/** Tomorrow we visit `rival`, far ahead of us in the table; nothing else is worth a story. */
const world = (over: Record<string, unknown> = {}) =>
  ({
    id: 'career',
    year: 1950,
    playerClub: 'own',
    clubs: [club('own'), club('rival'), club('third'), club('cup', 2)],
    fixtures: [match('next', 'rival', 'own', undefined, { round: 9 })],
    cups: [],
    europe: [],
    players: [REGULAR],
    tables: { own: row(4), rival: row(12), third: row(1), cup: row(4) },
    ownMatches: [match('old', 'own', 'third', [1, 0])],
    owner: { takeover: { year: 1950 } },
    nextOpponentLineup: {
      fixture: 'next',
      club: 'rival',
      players: [
        { id: 'boy', name: 'Same Name' },
        { id: 'other', name: 'Same Name' },
      ],
    },
    ...over,
  }) as unknown as World & Pick<ProjectedWorld, 'nextOpponentLineup'>;
const APPS = { regular: 20 };
const tell = (over: Record<string, unknown> = {}, xi = [REGULAR], apps: object = {}) =>
  matchStories(world(over), xi, tally({ ...APPS, ...apps }));
const boy = player('boy', { name: 'Same Name', status: 'sold', career: metrics(12) });
const LOST = [
  match('m1', 'own', 'rival', [0, 1]),
  match('m2', 'rival', 'own', [2, 2]),
  match('m3', 'own', 'rival', [0, 3]),
];

describe('matchStories (→TALE-2)', () => {
  it('tells nothing without a story, an opponent or a next fixture', () => {
    expect(tell()).toEqual([]);
    expect(tell({ fixtures: [] })).toEqual([]);
    expect(tell({ clubs: [club('own')] })).toEqual([]);
  });

  it('names a former player by identity with his matches and goals for us', () => {
    const namesake = player('namesake', { name: 'Same Name', status: 'sold' });
    expect(tell({ players: [REGULAR, namesake, boy] }, undefined, { boy: 34 })).toEqual([
      {
        kind: 'oldBoy',
        player: 'boy',
        name: 'Same Name',
        club: 'Club rival',
        matches: 34,
        goals: 12,
      },
    ]);
    expect(tell({ players: [REGULAR, namesake] })).toEqual([]);
    // Two of them: the one who played more for us.
    const other = player('other', { status: 'sold' });
    expect(
      tell({ players: [boy, other] }, undefined, { boy: 3, other: 40 }).map(
        (story) => 'player' in story && story.player,
      ),
    ).toEqual(['other']);
  });

  it('drops a former player who signed for us again and a line-up of another fixture', () => {
    expect(tell({ players: [REGULAR, { ...boy, status: 'active' }] })).toEqual([]);
    const lineup = { club: 'rival', players: [{ id: 'boy', name: 'Same Name' }] };
    expect(tell({ players: [boy], nextOpponentLineup: { ...lineup, fixture: 'later' } })).toEqual(
      [],
    );
    expect(tell({ players: [boy], nextOpponentLineup: undefined })).toEqual([]);
    expect(matchStories(world({ players: [boy] }), [REGULAR], undefined)).toEqual([]);
  });

  it.each([
    [49, 20, { of: 'goals', mark: 50 }],
    [199, 20, { of: 'goals', mark: 200 }],
    [3, 99, { of: 'matches', mark: 100 }],
    [3, 399, { of: 'matches', mark: 400 }],
    [50, 100, undefined],
    [249, 499, undefined],
  ])('counts %i goals and %i matches towards a milestone', (goals, apps, expected) => {
    const p = player('p', { career: metrics(goals) });
    expect(tell({}, [REGULAR, p], { p: apps })).toEqual(
      expected ? [{ kind: 'milestone', player: 'p', name: 'Name p', ...expected }] : [],
    );
  });

  it('tells one debut, never a crowd, a first match or a man from before the takeover', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => player(id));
    const debut = [{ kind: 'debut', player: 'a', name: 'Name a' }];
    expect(tell({}, [REGULAR, a!])).toEqual(debut);
    expect(tell({}, [a!, b!])).toEqual(debut);
    expect(tell({}, [a!, b!, c!])).toEqual([]);
    expect(tell({ ownMatches: [] }, [a!])).toEqual([]);
    expect(tell({}, [player('a', { joined: 1948 })])).toEqual([]);
    expect(tell({}, [player('a', { joined: undefined })])).toEqual([]);
  });

  it('never tells two stories about one player', () => {
    const p = player('p', { career: metrics(49) });
    expect(tell({}, [p]).map((story) => story.kind)).toEqual(['milestone']);
  });

  it("remembers this season's reverse league defeat only", () => {
    const next = match('next', 'rival', 'own', undefined, { round: 9 });
    const reverse = (score: [number, number], over = {}) =>
      tell({ fixtures: [next, match('first', 'own', 'rival', score, over)] });
    expect(reverse([1, 3])).toEqual([{ kind: 'revenge', club: 'Club rival', ours: 1, theirs: 3 }]);
    expect(reverse([1, 1])).toEqual([]);
    expect(reverse([0, 2], { year: 1949 })).toEqual([]);
    expect(reverse([0, 2], { kind: 'cup' })).toEqual([]);
  });

  it('meets a direct rival within three points of the same table', () => {
    const near = { own: row(10), rival: row(13), third: row(1), cup: row(10) };
    expect(tell({ tables: near })).toEqual([
      { kind: 'rival', clubId: 'rival', club: 'Club rival', gap: 3, place: 2, rivalPlace: 1 },
    ]);
    expect(tell({ tables: { ...near, rival: { ...row(16), deducted: 4 } } })).toMatchObject([
      { gap: 2 },
    ]);
    expect(tell({ tables: { ...near, rival: row(14) } })).toEqual([]);
    expect(tell({ tables: { ...near, rival: row(13, 4) } })).toEqual([]);
    expect(tell({ tables: { own: row(10) } })).toEqual([]);
    // A cup opponent of another division shares no table with us.
    const cup = [match('next', 'cup', 'own', undefined, { kind: 'cup', round: 9 })];
    expect(tell({ tables: near, fixtures: cup })).toEqual([]);
  });

  it('counts the current run of meetings with them alone', () => {
    const run = (...ownMatches: MatchRecord[]) => tell({ ownMatches });
    expect(run(...LOST)).toEqual([{ kind: 'run', club: 'Club rival', without: 'win', count: 3 }]);
    expect(run(match('m0', 'own', 'rival', [2, 0]), ...LOST)).toMatchObject([{ count: 3 }]);
    expect(run(...LOST, match('m4', 'own', 'third', [2, 0]))).toMatchObject([{ count: 3 }]);
    expect(run(...LOST, match('m4', 'rival', 'own', [0, 1]))).toEqual([]);
    expect(run(...[1, 2, 3, 4].map((n) => match(`w${n}`, 'rival', 'own', [1, n])))).toMatchObject([
      { without: 'defeat', count: 4 },
    ]);
  });

  it('keeps the fixed order and at most three', () => {
    const all = {
      players: [REGULAR, boy],
      ownMatches: LOST,
      tables: { own: row(10), rival: row(11) },
      fixtures: [
        match('next', 'rival', 'own', undefined, { round: 9 }),
        match('first', 'own', 'rival', [0, 1]),
      ],
    };
    const kinds = (over: object, xi: Player[]) =>
      tell({ ...all, ...over }, xi).map((story) => story.kind);
    const scorer = player('scorer', { career: metrics(99) }),
      fresh = player('fresh');
    expect(kinds({}, [fresh, { ...scorer }])).toEqual(['oldBoy', 'milestone', 'debut']);
    expect(kinds({ players: [] }, [fresh])).toEqual(['debut', 'revenge', 'rival']);
    expect(kinds({ players: [] }, [REGULAR])).toEqual(['revenge', 'rival', 'run']);
  });
});

describe('storyEndings (→TALE-4)', () => {
  const settled = (score: [number, number], lines: Record<string, Line> = {}, over = {}) =>
    ({
      ...match('next', 'rival', 'own', score, over),
      players: Object.entries(lines).map(([id, line]) => ({ id, metrics: metrics(...line) })),
    }) as MatchRecord;
  const end = (story: MatchStory, record: MatchRecord, over = {}) =>
    storyEndings([story], record, world(over))[0];
  const person = { player: 'p', name: 'Name p' };

  it.each([
    [[1, 90], 'scored'],
    [[0, 12], 'played'],
    [[0, 0], 'absent'],
    [undefined, 'absent'],
  ] as [Line | undefined, string][])(
    'ends the men of the match by his line %j',
    (line, outcome) => {
      const record = settled([1, 1], line ? { p: line } : {});
      const oldBoy: MatchStory = { kind: 'oldBoy', ...person, club: 'R', matches: 1, goals: 0 };
      expect(end(oldBoy, record)).toEqual({ ...oldBoy, outcome });
      expect(end({ kind: 'debut', ...person }, record)?.outcome).toBe(outcome);
      // An expected starter who only came on, or never did, is judged by what he played.
      const mark = { kind: 'milestone', ...person, mark: 100 } as const;
      expect(end({ ...mark, of: 'goals' }, record)?.outcome).toBe(
        outcome === 'scored' ? 'reached' : 'waiting',
      );
      expect(end({ ...mark, of: 'matches' }, record)?.outcome).toBe(
        outcome === 'absent' ? 'waiting' : 'reached',
      );
    },
  );

  it('takes revenge with a win alone', () => {
    const story: MatchStory = { kind: 'revenge', club: 'R', ours: 0, theirs: 1 };
    expect(end(story, settled([0, 1]))?.outcome).toBe('taken');
    expect(end(story, settled([1, 1]))?.outcome).toBe('missed');
    expect(end(story, settled([2, 1]))?.outcome).toBe('missed');
  });

  it.each([
    // [our points, their points] before → after
    ['passed', [10, 12], [13, 12]],
    ['held', [10, 12], [11, 13]],
    ['away', [10, 12], [10, 15]],
    ['held', [12, 10], [12, 11]],
    ['away', [12, 10], [12, 13]],
  ])('sees the rival %s from %j to %j', (outcome, before, after) => {
    const tables = ([own, rival]: number[]) => ({ own: row(own!), rival: row(rival!) });
    const [story] = tell({ tables: tables(before) });
    const ahead = after[0]! > after[1]!;
    expect(end(story!, settled([0, 0]), { tables: tables(after) })).toMatchObject({
      outcome,
      place: ahead ? 1 : 2,
      rivalPlace: ahead ? 2 : 1,
    });
  });

  it('carries a run on or breaks it, a shoot-out counting as the draw it settled', () => {
    const run = (without: 'win' | 'defeat'): MatchStory => ({
      kind: 'run',
      club: 'R',
      without,
      count: 3,
    });
    const on = { outcome: 'on', count: 4 },
      over = { outcome: 'over', count: 3 };
    const penalties = settled([1, 1], {}, { kind: 'cup', shootout: { home: 3, away: 5 } });
    expect(end(run('win'), settled([2, 0]))).toMatchObject(on);
    expect(end(run('win'), settled([0, 1]))).toMatchObject(over);
    expect(end(run('win'), penalties)).toMatchObject(on);
    expect(end(run('defeat'), settled([0, 1]))).toMatchObject(on);
    expect(end(run('defeat'), settled([1, 0]))).toMatchObject(over);
    expect(end(run('defeat'), penalties)).toMatchObject(on);
  });
});
