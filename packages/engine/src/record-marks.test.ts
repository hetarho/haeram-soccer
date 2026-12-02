import { describe, expect, it } from 'vitest';
import type { MatchRecord, Player, World } from '../../contracts/src/types';
import { worldMarketFixture } from './world-market.testkit';
import { makePlayer } from './world';
import { openEmployment, retainPerson } from './person-careers';
import { movePerson } from './npc-continuity';
import { linkClosedSeason, linkOwnMatchPlayers, linkPlayer, playerRecord } from './player-records';
import { archivedScorerIds, prepareScorers } from './scoring';
import { recordTransfer } from './transfer-records';
import { deriveClubNews, initializeNewsJournal, recordRetirementNews } from './news';
import { captureManagerChange, ensureManagerHistory } from './manager-history-capture';
import { zeroMetrics } from './primitives';
import { M } from './match/record';
import { careerWorld } from './career.testkit';
import { operate, transferOffers } from './index';
import { detectMediations, resolveMediation } from './mediation';
import { judgePromises } from './promises';
import { lineOf } from './player';
import { marketCandidate } from './world-market.testkit';

/**
 * One small case per retained record kind (→HIST-25): each writer names someone and finds him
 * marked. Synthetic, explicitly marked data: the market fixture's three clubs, no world generated.
 */
let serial = 0;
function playerAt(w: World, club: string, own = false): Player {
  const p = makePlayer('ENG', 'record-marks', `${club}:mark${serial++}`, w.year, 50, 'CM', 24, 0);
  retainPerson(w, p, club, own);
  openEmployment(w, p.id, 'player', club);
  return p;
}
const marked = (w: World, id: string) => w.people?.[id]?.historic === true;

describe('every retained record marks the people it names (→HIST-25)', () => {
  it('our club’s career: a player, a loan arrival and a coach, never another club’s player', () => {
    const w = worldMarketFixture();
    const own = playerAt(w, 'own', true);
    const stranger = playerAt(w, 'foreign');
    expect(marked(w, own.id)).toBe(true);
    expect(marked(w, stranger.id)).toBe(false);
    // A loan in joins our squad as one of ours.
    const loaned = playerAt(w, 'foreign');
    movePerson(w, loaned, 'own', true, w.year + 1);
    expect(marked(w, loaned.id)).toBe(true);
    // A job on our staff marks him; the same job elsewhere does not.
    const coach = playerAt(w, 'foreign');
    expect(marked(w, coach.id)).toBe(false);
    movePerson(w, coach, undefined);
    openEmployment(w, coach.id, 'assistant', 'own');
    expect(marked(w, coach.id)).toBe(true);
  });

  it('a mentor link marks the manager it names (→STAFF-44)', () => {
    const w = worldMarketFixture();
    const mentor = playerAt(w, 'foreign');
    movePerson(w, mentor, undefined);
    w.manager = { ...w.manager, person: mentor.id };
    const coach = playerAt(w, 'foreign');
    movePerson(w, coach, undefined);
    openEmployment(w, coach.id, 'assistant', 'own');
    expect(w.people![coach.id]!.mentors.at(-1)!.manager).toBe(w.manager.id);
    expect(marked(w, mentor.id)).toBe(true);
  });

  it('a closed season’s Ballon d’Or ranking, below the podium too, and leading scorers', () => {
    const w = worldMarketFixture();
    const podium = playerAt(w, 'foreign');
    const ranked = Array.from({ length: 9 }, () => playerAt(w, 'foreign'));
    const scorer = playerAt(w, 'foreign');
    const unranked = playerAt(w, 'foreign');
    prepareScorers(w);
    const line = (p: Player, goals: number) => ({
      id: p.id,
      name: p.name,
      club: 'foreign',
      position: p.position,
      goals,
      appearances: 3,
    });
    w.scorerSeason!.players = [line(scorer, 4), line(unranked, 0)];
    expect(archivedScorerIds(w)).toEqual([scorer.id]);
    linkClosedSeason(w, [podium, ...ranked], archivedScorerIds(w));
    expect(marked(w, podium.id)).toBe(true);
    // Places 4–10 keep their players openable though they carry no honour (→PLAYER-27).
    for (const p of ranked) expect(marked(w, p.id), p.id).toBe(true);
    expect(marked(w, scorer.id)).toBe(true);
    expect(marked(w, unranked.id)).toBe(false);
  });

  it('an own match’s line-up with its unused substitutes, its lines and its incidents', () => {
    const w = worldMarketFixture();
    const [starter, unused, opponent, carded, bench] = [0, 0, 0, 0, 0].map(() =>
      playerAt(w, 'foreign'),
    );
    const metrics = zeroMetrics();
    metrics[M.minutes] = 90;
    linkOwnMatchPlayers(
      w,
      {
        players: [
          { id: starter!.id, metrics },
          { id: opponent!.id, metrics },
        ],
        highlights: [],
        incidents: [{ minute: 10, side: 1, kind: 'yellow', player: carded!.id }],
      } as unknown as MatchRecord,
      [[starter!, unused!], [opponent!]],
    );
    for (const p of [starter, unused, opponent, carded]) expect(marked(w, p!.id), p!.id).toBe(true);
    expect(marked(w, bench!.id)).toBe(false);
    // A line-up name alone gives no record to someone the world keeps no person for.
    linkOwnMatchPlayers(w, { players: [], highlights: [] } as unknown as MatchRecord, [
      [{ id: 'generated' }],
    ]);
    expect(w.playerRecords?.generated).toBeUndefined();
  });

  it('a transfer fact', () => {
    const w = worldMarketFixture();
    const sold = playerAt(w, 'foreign');
    recordTransfer(w, { direction: 'in', loan: false, player: sold, club: 'foreign', fee: '10' });
    expect(marked(w, sold.id)).toBe(true);
  });

  it('a manager tenure, the first one and an appointment', () => {
    const w = worldMarketFixture();
    const first = playerAt(w, 'foreign');
    movePerson(w, first, undefined);
    w.manager = { ...w.manager, person: first.id };
    ensureManagerHistory(w, true);
    expect(marked(w, first.id)).toBe(true);
    const next = playerAt(w, 'foreign');
    movePerson(w, next, undefined);
    w.calendar = { day: 10 };
    captureManagerChange(w, { ...w.manager, id: 'manager:next', person: next.id });
    expect(w.managerHistory!.tenures.at(-1)!.person).toBe(next.id);
    expect(marked(w, next.id)).toBe(true);
  });

  it('a news item, while retirement news marks nobody (→HIST-23)', () => {
    const w = worldMarketFixture();
    w.players = w.players.slice(0, 2);
    const scorer = w.players[1]!;
    retainPerson(w, scorer, undefined);
    const metrics = zeroMetrics();
    metrics[M.minutes] = 90;
    metrics[M.goals] = 3;
    w.ownMatches = [
      {
        id: 'synthetic-news-match',
        year: w.year,
        round: 1,
        kind: 'league',
        groupKey: 'league',
        home: 'own',
        away: 'foreign',
        score: { home: 3, away: 0 },
        metrics: [zeroMetrics(), zeroMetrics()],
        players: [{ id: scorer.id, metrics }],
        highlights: [],
        tactics: ['balanced', 'balanced'],
      } as unknown as MatchRecord,
    ];
    expect(deriveClubNews(w).some((item) => item.players?.includes(scorer.id))).toBe(true);
    expect(marked(w, scorer.id)).toBe(false);
    initializeNewsJournal(w);
    expect(marked(w, scorer.id)).toBe(true);
    // A kept retiree named by his retirement news is not marked by it.
    const retiree = playerAt(w, 'foreign');
    playerRecord(w, retiree.id).retired = { year: w.year, club: 'foreign', profile: retiree };
    recordRetirementNews(w, retiree, 'foreign');
    const items = Object.values(w.newsJournal!.seasons).flat();
    expect(items.some((item) => item.id === `${w.year}:retirement:${retiree.id}`)).toBe(true);
    expect(marked(w, retiree.id)).toBe(false);
    expect(w.playerRecords![retiree.id]!.linked).toBeFalsy();
    // A link made elsewhere still marks him.
    linkPlayer(w, retiree.id);
    expect(marked(w, retiree.id)).toBe(true);
  });
});

describe('a mediation, its promise and the recruitment arrival that meets it (→HIST-15)', () => {
  it('marks the manager, the director, the candidate and the arriving player', () => {
    const w = careerWorld({ seed: 'promise' });
    const offer = transferOffers(w).find((o) => o.available && lineOf(o.player.position) === 'GK')!;
    w.shortlist = {
      year: w.year,
      day: w.calendar!.day,
      entries: [{ playerId: offer.player.id, line: 'GK' }],
      requests: [{ kind: 'short', line: 'GK', pick: offer.player.id }],
    };
    w.cash = '0';
    w.settings!.responsibilities.recruitment = 'direct';
    // The manager and the director as people the world keeps, neither marked yet.
    const [manager, director] = ['manager', 'director'].map((role) => {
      const p = makePlayer('ENG', 'record-marks', `free:${role}`, w.year, 50, 'CM', 40, 0);
      return retainPerson(w, p, undefined).id;
    });
    w.manager = { ...w.manager, person: manager };
    w.staff!.find((s) => s.role === 'director')!.person = director;
    expect(marked(w, manager!) || marked(w, director!)).toBe(false);
    expect(detectMediations(w)).toHaveLength(1);
    for (const id of [manager!, director!]) expect(marked(w, id), id).toBe(true);
    expect(w.playerRecords![offer.player.id]!.linked).toBe(true);
    resolveMediation(w, w.mediations![0]!.id, 'manager', 'delegated');
    const promise = w.promises![0]!;
    // A free agent arrives and meets the promise at its judgement.
    w.cash = '999999999999';
    // His seeded answer to our terms (→CLUB-53) may refuse: the first who signs arrives.
    let free: Player | undefined;
    for (let age = 22; age < 34 && !free; age++) {
      const candidate = marketCandidate(w, undefined, 'GK', age);
      const index = transferOffers(w).findIndex((o) => o.freeAgent && o.player.id === candidate.id);
      operate(w, { type: 'recruit', candidate: index });
      if (w.recruitmentArrivals?.at(-1)?.player === candidate.id) free = candidate;
    }
    expect(free).toBeDefined();
    expect(w.recruitmentArrivals!.at(-1)!.player).toBe(free!.id);
    expect(marked(w, free!.id)).toBe(true);
    w.year = promise.deadline.year;
    w.calendar = { day: promise.deadline.day + 1 };
    w.round = Math.floor(w.calendar.day / 7);
    judgePromises(w);
    expect(promise.arrival!.player).toBe(free!.id);
    expect(marked(w, promise.arrival!.player)).toBe(true);
  });
});
