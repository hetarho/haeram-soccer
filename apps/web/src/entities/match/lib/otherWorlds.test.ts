import { expect, it } from 'vitest';
import type { MatchPlayback, MatchRecord } from '../../../../../../packages/contracts/src/types';
import { OTHER_WORLDS_CONFIG, otherWorldsVerdict, otherWorldsView } from './otherWorlds';
import { archivePlayback } from './replay';

const { edge, rare } = OTHER_WORLDS_CONFIG;
const common = rare + 1;
/** Wins and defeats of a hundred worlds with `lead` more wins than defeats. */
const worlds = (lead: number) => ({ win: 40 + lead / 2, loss: 40 - lead / 2 });

it('reaches every sentence at its limits, wins and defeats mirrored (→MULTI-4)', () => {
  const say = (outcome: 'win' | 'draw' | 'loss', lead: number, same = common) =>
    otherWorldsVerdict(outcome, worlds(lead), same).replace('otherWorlds.', '');
  // From the edge on the match was one side's to win; one world short of it, it was even.
  expect([say('win', edge), say('loss', -edge)]).toEqual(['expectedWin', 'expectedLoss']);
  expect([say('win', edge - 1), say('loss', 1 - edge)]).toEqual(['evenWin', 'evenLoss']);
  expect([say('win', 1 - edge), say('loss', edge - 1)]).toEqual(['evenWin', 'evenLoss']);
  expect([say('win', -edge), say('loss', edge)]).toEqual(['luckyWin', 'unluckyLoss']);
  expect([say('draw', -edge), say('draw', edge)]).toEqual(['luckyDraw', 'unluckyDraw']);
  expect([say('draw', 1 - edge), say('draw', edge - 1)]).toEqual(['evenDraw', 'evenDraw']);
  // A one-in-a-hundred score speaks unless luck already did.
  for (const same of [0, rare]) {
    expect([say('win', edge, same), say('loss', -edge, same)]).toEqual(['rareScore', 'rareScore']);
    expect(say('draw', 0, same)).toBe('rareScore');
    expect([say('win', -edge, same), say('loss', edge, same)]).toEqual(['luckyWin', 'unluckyLoss']);
  }
});

const record = { score: { home: 2, away: 1 } } as MatchRecord;
const otherWorlds: MatchPlayback['otherWorlds'] = [
  { home: 1, away: 1, count: 30 },
  { home: 1, away: 0, count: 25 },
  { home: 0, away: 1, count: 20 },
  { home: 2, away: 0, count: 10 },
  { home: 0, away: 2, count: 8 },
  { home: 2, away: 1, count: 7 },
];

it('reads the counts from our side and lists the real score among the common ones', () => {
  const home = otherWorldsView({ record, otherWorlds }, 0)!;
  expect(home.counts).toEqual({ win: 42, draw: 30, loss: 28 });
  expect(home.real).toEqual({ own: 2, other: 1, count: 7, outcome: 'win', real: true });
  expect(home.scores.map((r) => r.count)).toEqual([30, 25, 20, 10, 8, 7]);
  expect(home.scores.filter((r) => r.real)).toEqual([home.real]);
  const away = otherWorldsView({ record, otherWorlds }, 1)!;
  expect(away.counts).toEqual({ win: 28, draw: 30, loss: 42 });
  expect(away.real).toMatchObject({ own: 1, other: 2, outcome: 'loss' });
  // The real score needs no second row when it is common already.
  const usual = otherWorldsView(
    { record: { ...record, score: { home: 1, away: 0 } }, otherWorlds },
    0,
  )!;
  expect(usual.scores.map((r) => r.real)).toEqual([false, true, false, false, false]);
});

it('counts the real score after 90 minutes, and a score no other world saw as none', () => {
  const extra = { ...record, regulation: { home: 1, away: 1 } };
  expect(otherWorldsView({ record: extra, otherWorlds }, 0)!.real).toMatchObject({
    count: 30,
    outcome: 'draw',
  });
  const unseen = { ...record, score: { home: 7, away: 0 } };
  const view = otherWorldsView({ record: unseen, otherWorlds }, 0)!;
  expect(view.real.count).toBe(0);
  expect(view.scores.at(-1)).toBe(view.real);
  expect(view.verdict).toBe('otherWorlds.rareScore');
});

it('has nothing to say without counts: played through, failed or archived (→MULTI-2/3)', () => {
  expect(otherWorldsView({ record }, 0)).toBeUndefined();
  expect(otherWorldsView({ record, otherWorlds: [] }, 0)).toBeUndefined();
  const archived = archivePlayback({ ...record, highlights: [], metrics: [[], []] } as never);
  expect(otherWorldsView(archived, 0)).toBeUndefined();
});
