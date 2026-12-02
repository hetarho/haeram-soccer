import { describe, expect, it } from 'vitest';
import { canonical } from '../../contracts/src/index';
import type {
  BallonDorPlace,
  MatchRecord,
  Player,
  TransferBid,
  World,
} from '../../contracts/src/types';
import {
  activePlayers,
  advanceCups,
  advanceRound,
  clubNews,
  clubOf,
  closeSeason,
  currentDay,
  dayCountedFrom,
  prepareCups,
  respondBid,
  retireAtClose,
  seasonDayLabel,
  trainingInjuries,
} from './index';
import { lineOf } from './player';
import { joinFreeAgents } from './free-agents';
import { npcOffer } from './npc-market';
import { NEWS_PER_MATCH, type NewsItem } from './news';
import { cachedWorld } from '../../../tests/fixtures/cached-world';
import { simulatedWorld } from '../../../tests/fixtures/worlds';

/** One real departure prepares a buyer; its unchanged books still decide the actual offer. */
function buyerFor(w: World, player: Player, fee: string) {
  const vacancy = w.clubs
    .filter((club) => club.id !== w.playerClub && !club.representative)
    .map((club) => ({
      club,
      departing: w.squads?.[club.id]?.find(
        (one) => lineOf(one.position) === lineOf(player.position),
      ),
    }))
    .find(({ club, departing }) => {
      if (!departing) return false;
      const trial = structuredClone(w);
      joinFreeAgents(
        trial,
        trial.squads![club.id].find((one) => one.id === departing.id)!,
        w.year,
      );
      return !!npcOffer(trial, club, player, clubOf(trial), fee);
    });
  expect(vacancy).toBeDefined();
  const { club, departing } = vacancy!;
  expect(joinFreeAgents(w, departing!, w.year)).toBe(true);
  expect(npcOffer(w, club, player, clubOf(w), fee)).toBeDefined();
  return club;
}

const founding = (seed = 'news') => ({ country: 'ENG', seed }) as const;
const world = (seed = 'news') => simulatedWorld(founding(seed));
/** A season's last round, played but not closed: one cached world for every case that closes it. */
const lastRound = () =>
  cachedWorld('last-round', () => {
    const w = simulatedWorld(founding(), { rounds: 30 });
    while (w.round < 46) advanceRound(w, undefined, false);
    return w;
  });
const results = (w: World) =>
  w.ownMatches
    .filter((m) => m.year === w.year)
    .map((m) => {
      const own = m.home === w.playerClub ? m.score.home : m.score.away,
        other = m.home === w.playerClub ? m.score.away : m.score.home;
      return { m, result: own > other ? 'W' : own === other ? 'D' : 'L' };
    });

describe('club news', () => {
  const w = simulatedWorld(founding('news-first-win'), { rounds: 30 });
  const news = clubNews(w);

  it('derives the same feed from the same facts, newest first, with unique stable IDs', () => {
    expect(news.length).toBeGreaterThan(10);
    expect(canonical(clubNews(structuredClone(w)))).toBe(canonical(news));
    expect(new Set(news.map((item) => item.id)).size).toBe(news.length);
    for (let i = 1; i < news.length; i++)
      expect(
        news[i - 1].year > news[i].year ||
          (news[i - 1].year === news[i].year && news[i - 1].order >= news[i].order),
      ).toBe(true);
  });

  it('celebrates the first win and reports streaks when they reach a milestone', () => {
    // 30 rounds holding a win and an unbeaten run of five, the first milestone. Each club's own age
    // ladder (→WORLD-6) moved who plays for whom and so the results (`news-first-win`'s longest
    // unbeaten run is now three): the first such season by search.
    const longestUnbeaten = (season: World) => {
      let run = 0,
        most = 0;
      for (const row of results(season)) {
        run = row.result === 'L' ? 0 : run + 1;
        most = Math.max(most, run);
      }
      return most;
    };
    const seeds = [
      'news-first-win',
      ...Array.from({ length: 12 }, (_, i) => `news-first-win-${i}`),
    ];
    const seed = seeds.find((one) => {
      const season = simulatedWorld(founding(one), { rounds: 30 });
      return results(season).some((row) => row.result === 'W') && longestUnbeaten(season) >= 5;
    });
    if (!seed) throw new Error(`no season of 30 rounds unbeaten in five in ${seeds.length} seeds`);
    const w = simulatedWorld(founding(seed), { rounds: 30 });
    const news = clubNews(w);
    const first = results(w).find((row) => row.result === 'W')!;
    expect(first, 'the current-model fixture must include a win').toBeDefined();
    const item = news.find((n) => n.id === `${w.year}:${first.m.id}:first-win`)!;
    expect(item).toMatchObject({ celebrate: true, weight: 'major', tag: '기록' });
    // The club's first season, so no record stands to be broken: every milestone length of the
    // unbeaten run is a candidate, and it stays unless its match already keeps its four ranked
    // extras (→HIST-11; the rule itself on hand-made matches below).
    expect(w.ownMatches.every((m) => m.year === w.year)).toBe(true);
    let run = 0,
      milestones = 0,
      shown = 0;
    for (const row of results(w)) {
      run = row.result === 'L' ? 0 : run + 1;
      if (![5, 10, 15, 20, 25, 30].includes(run)) continue;
      milestones++;
      const items = news.filter((n) => n.id.startsWith(`${w.year}:${row.m.id}:`));
      const extras = items.filter((n) => !n.id.endsWith(':result'));
      if (items.some((n) => n.id === `${w.year}:${row.m.id}:unbeaten-${run}`)) shown++;
      else expect(extras.length, `unbeaten-${run} at ${row.m.id}`).toBe(NEWS_PER_MATCH);
    }
    expect(milestones).toBeGreaterThan(0);
    expect(shown).toBeGreaterThan(0);
  });

  it('never celebrates routine business such as a transfer window opening', () => {
    expect(news.some((n) => n.title.includes('이적시장'))).toBe(false);
    for (const n of news.filter((item) => item.celebrate))
      expect(['기록', '선수', '순위']).toContain(n.tag);
  });

  it('turns a won league into a celebrated honour at the start of the next season', () => {
    // Any season's last round will do: the league table is forced below.
    const champion = lastRound();
    for (const id of Object.keys(champion.tables))
      if (id !== champion.playerClub) champion.tables[id].points = 0;
    champion.tables[champion.playerClub].points = 999;
    champion.tables[champion.playerClub].deducted = 10;
    champion.tables[champion.playerClub].deductionReason = 'administration';
    closeSeason(champion);
    const honour = clubNews(champion).find((n) => n.id === `${champion.year - 1}:honour:league`);
    expect(honour).toMatchObject({ celebrate: true });
    expect(honour!.title).toContain('우승');
    expect(honour!.detail).toContain('989');
    expect(honour!.detail).not.toContain('999');
  });

  it('reports the closed season’s Ballon d’Or, celebrating only our own winner (→HIST-11)', () => {
    const w = lastRound();
    closeSeason(w);
    const last = w.history.at(-1)!,
      other = w.clubs.find((club) => club.id !== w.playerClub)!;
    const place = (id: string, club: string, points: number): BallonDorPlace => ({
      id,
      name: `Player ${id}`,
      club,
      position: 'ST',
      goals: 30,
      assists: 8,
      appearances: 40,
      points,
      honours: ['league'],
    });
    const id = `${last.year}:honour:ballon-dor`;
    expect(find(clubNews(w), id)).toBeUndefined();
    last.ballonDor = [place('a', other.id, 180), place('b', w.playerClub, 150)];
    const theirs = find(clubNews(w), id)!;
    expect(theirs).toMatchObject({ tag: '기록', tone: 'neutral', weight: 'notable' });
    expect(theirs.celebrate).toBeUndefined();
    expect(theirs.title).toBe(`발롱도르: Player a(${other.name})`);
    expect(theirs.detail).toContain('2위 Player b');
    // A ten-place ranking: the item names the podium only (→PLAYER-27).
    last.ballonDor = [
      place('a', other.id, 180),
      place('b', w.playerClub, 150),
      ...['c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((x, i) => place(x, other.id, 140 - i)),
    ];
    const ranked = find(clubNews(w), id)!;
    expect(ranked.players).toEqual(['a', 'b', 'c']);
    expect(ranked.detail).toContain('3위 Player c');
    expect(ranked.detail).not.toContain('4위');
    expect(ranked.detail).not.toContain('Player d');
    last.ballonDor = [place('b', w.playerClub, 150)];
    expect(find(clubNews(w), id)).toMatchObject({
      title: 'Player b, 발롱도르 수상!',
      weight: 'major',
      celebrate: true,
    });
  });
});

const blank = () => Array<number>(12).fill(0);
const find = (news: NewsItem[], id: string) => news.find((n) => n.id === id);

/** A hand-made own match of this season, `us`–`them` from the club's side, even possession. */
function ownMatch(w: World, round: number, us: number, them: number, away = false): MatchRecord {
  const rival = w.clubs.find((c) => c.id !== w.playerClub)!;
  const ours = blank(),
    theirs = blank();
  ours[11] = theirs[11] = 45;
  return {
    id: `hand:${round}`,
    year: w.year,
    round,
    kind: 'league',
    home: away ? rival.id : w.playerClub,
    away: away ? w.playerClub : rival.id,
    country: clubOf(w).country,
    groupKey: 'hand',
    score: away ? { home: them, away: us } : { home: us, away: them },
    metrics: away ? [theirs, ours] : [ours, theirs],
    players: [],
    highlights: [],
    tactics: [w.tactic, w.tactic],
  };
}
/** A player's line with the given metrics (by index) set. */
function playerLine(p: Player, metrics: Record<number, number>) {
  const line = blank();
  for (const [i, value] of Object.entries(metrics)) line[Number(i)] = value;
  return { id: p.id, metrics: line };
}

describe('club news builders on hand-made matches', () => {
  const setup = (seed: string) => {
    const w = world(seed);
    return { w, name: clubOf(w).name, rival: w.clubs.find((c) => c.id !== w.playerClub)!.name };
  };

  it('writes one result line from the goal story, and an early goal', () => {
    const { w, name, rival } = setup('news-result');
    const m = ownMatch(w, 1, 3, 2);
    m.metrics[0][4] = 12;
    m.metrics[1][4] = 7;
    m.highlights = [
      { minute: 2, side: 0, player: 'Early Bird', action: '골' },
      { minute: 30, side: 1, player: 'Them One', action: '골' },
      { minute: 40, side: 1, player: 'Them Two', action: '골' },
      { minute: 60, side: 0, player: 'Us Two', action: '골' },
      { minute: 75, side: 0, player: 'Us Three', action: '골' },
    ];
    w.ownMatches = [m];
    const news = clubNews(w);
    expect(find(news, `${w.year}:hand:1:result`)).toMatchObject({
      order: 1000,
      tag: '경기',
      tone: 'good',
      weight: 'minor',
      title: `${name}, 홈 ${rival}전 3-2 역전승`,
      detail: '1골 차 열세를 뒤집었다 · 점유율 50% · 슈팅 12-7',
    });
    expect(find(news, `${w.year}:hand:1:early-goal`)?.title).toBe(
      '킥오프 2분 만에 골망… Early Bird 번개포',
    );
  });

  it('celebrates the first win and marks a winning run at its milestone lengths', () => {
    const { w, name } = setup('news-runs');
    w.ownMatches = [1, 2, 3, 4, 5].map((round) => ownMatch(w, round, 2, 1));
    const news = clubNews(w);
    const at = (round: number, kind: string) => find(news, `${w.year}:hand:${round}:${kind}`);
    expect(at(1, 'first-win')).toMatchObject({
      weight: 'major',
      celebrate: true,
      title: `${name}, 인수 후 첫 공식전 승리!`,
    });
    expect(at(2, 'first-win')).toBeUndefined();
    expect(at(3, 'wins-3')?.title).toBe(`${name}, 공식전 3연승`);
    expect(at(4, 'wins-4')).toBeUndefined();
    expect(at(5, 'wins-5')).toMatchObject({
      weight: 'major',
      celebrate: true,
      title: `${name}, 파죽의 5연승`,
    });
    expect(at(5, 'unbeaten-5')?.title).toBe(`${name}, 최근 5경기 무패 행진`);
  });

  it('keeps a minor run milestone unless four weightier items fill its match', () => {
    const { w } = setup('news-crowded');
    const keeper = w.players.find((p) => p.position === 'GK')!;
    const draws = (saves: boolean) => {
      w.ownMatches = [1, 2, 3, 4, 5].map((round) => ownMatch(w, round, 0, 0));
      if (saves) w.ownMatches[4]!.players = [playerLine(keeper, { 9: 5, 10: 90 })];
      return clubNews(w)
        .filter((n) => n.id.startsWith(`${w.year}:hand:5:`))
        .sort((a, b) => a.order - b.order);
    };
    const kinds = (news: NewsItem[]) => news.map((n) => n.id.slice(`${w.year}:hand:5:`.length));
    // Five goalless draws: three notable runs at the fifth, then the minor unbeaten one.
    const quiet = draws(false);
    expect(kinds(quiet)).toEqual(
      expect.arrayContaining(['winless-5', 'clean-5', 'opening-unbeaten', 'unbeaten-5']),
    );
    expect(quiet.filter((n) => !n.id.endsWith(':result'))).toHaveLength(NEWS_PER_MATCH);
    // A keeper's five saves is a fourth notable item: the minor milestone gives way to it.
    const crowded = draws(true);
    expect(kinds(crowded)).toEqual([
      'result',
      'winless-5',
      'clean-5',
      'opening-unbeaten',
      `keeper:${keeper.id}`,
    ]);
    expect(crowded.every((n) => n.weight !== 'minor' || n.id.endsWith(':result'))).toBe(true);
  });

  it('counts away runs apart from home ones', () => {
    const { w, name, rival } = setup('news-away');
    w.ownMatches = [
      ownMatch(w, 1, 1, 1, true),
      ownMatch(w, 2, 1, 1, true),
      ownMatch(w, 3, 1, 1, true),
      ownMatch(w, 4, 2, 1, true),
      ownMatch(w, 5, 1, 1, true),
    ];
    const news = clubNews(w);
    expect(find(news, `${w.year}:hand:4:first-away-win`)).toMatchObject({
      title: `${name}, 4번째 원정서 마수걸이 승리`,
      detail: `원정 ${rival}전 2-1`,
    });
    expect(find(news, `${w.year}:hand:5:away-unbeaten-5`)?.title).toBe(`${name}, 원정 5경기 무패`);
    expect(news.some((n) => n.id.includes(':home-'))).toBe(false);
  });

  it('reads a dominant home defeat through possession and xG', () => {
    const { w, name, rival } = setup('news-xg');
    const m = ownMatch(w, 1, 0, 1);
    m.metrics[0][11] = 63;
    m.metrics[1][11] = 27;
    m.xg = [2.1, 0.4];
    w.ownMatches = [m];
    const news = clubNews(w);
    expect(find(news, `${w.year}:hand:1:result`)).toMatchObject({
      tone: 'bad',
      title: `${name}, 홈 ${rival}전 0-1 패배`,
      detail: '점유율 70% · 슈팅 0-0 · xG 2.10-0.40',
    });
    expect(find(news, `${w.year}:hand:1:possession-loss`)?.title).toBe(
      '점유율 70%에도 패배… 결정력에 발목',
    );
    expect(find(news, `${w.year}:hand:1:xg-loss`)).toMatchObject({
      weight: 'notable',
      title: 'xG 2.10 대 0.40에도 패배… 지독한 불운',
    });
  });

  it("names a hat-trick and a keeper's saves behind a clean sheet", () => {
    const { w, name, rival } = setup('news-players');
    const scorer = w.players.find((p) => p.position !== 'GK' && !p.id.includes(':academy:'))!,
      keeper = w.players.find((p) => p.position === 'GK')!;
    const m = ownMatch(w, 1, 3, 0);
    m.players = [playerLine(scorer, { 0: 3, 10: 90 }), playerLine(keeper, { 9: 5, 10: 90 })];
    w.ownMatches = [m];
    const news = clubNews(w);
    expect(find(news, `${w.year}:hand:1:hat-trick:${scorer.id}`)).toMatchObject({
      weight: 'major',
      celebrate: true,
      title: `${scorer.name} 해트트릭 폭발… ${name}, 홈 ${rival}전 3-0`,
    });
    expect(find(news, `${w.year}:hand:1:keeper:${keeper.id}`)).toMatchObject({
      title: `${keeper.name}, 선방 5회 '거미손'`,
      detail: `홈 ${rival}전 3-0`,
    });
  });
});

describe('club news from the event texts their producers write', () => {
  const eventItem = (w: World, kind: string, match: (title: string) => boolean) => {
    const index = w.events.findIndex((e) => e.kind === kind && match(e.title));
    expect(index).toBeGreaterThanOrEqual(0);
    return find(clubNews(w), `${w.year}:event-${index}:${kind}`);
  };

  it('reads the week count an injury is written with', () => {
    const w = world('news-injury');
    let hurt: Player | undefined;
    while (!hurt && w.round < 200) {
      w.round++;
      trainingInjuries(w, activePlayers(w));
      hurt = w.players.find((p) => p.injury);
    }
    const injury = hurt!.injury!;
    // Weeks out from the stored return day, at least one: a reworded event would read as 0.
    const weeks = Math.max(1, Math.round((injury.day - dayCountedFrom(w, w.year)) / 7));
    const item = eventItem(w, 'injury', (title) => title.startsWith(hurt!.name));
    expect(item).toMatchObject({
      tag: '선수',
      weight: weeks >= 6 ? 'notable' : 'minor',
      detail: `${seasonDayLabel(w.year, injury.day)} 복귀 예상`,
    });
    expect(item!.title).toMatch(new RegExp(`… 약 ${weeks}주 결장$`));
  });

  it('names the buying club of a 새로운 도전 transfer', () => {
    const w = world('news-transfer');
    w.calendar = { day: 1 };
    const p = activePlayers(w).find((x) => x.position !== 'GK')!,
      club = buyerFor(w, p, '100000');
    const bid: TransferBid = {
      id: `sale:${p.id}`,
      direction: 'in',
      playerId: p.id,
      club: club.id,
      fee: '100000',
      year: w.year,
      day: currentDay(w),
      due: currentDay(w) + 3,
      status: 'pending',
    };
    (w.bids ??= []).push(bid);
    respondBid(w, bid.id, true);
    expect(eventItem(w, 'transfer-out', (title) => title.includes(p.name))).toMatchObject({
      tag: '이적',
      title: `[오피셜] ${p.name}, 팀 떠난다`,
      detail: `${club.name} 이적`,
    });
  });

  it('turns a 은퇴 retirement into news', () => {
    const w = world('news-retirement');
    const p = activePlayers(w)[0];
    p.retiring = w.year;
    retireAtClose(w);
    expect(eventItem(w, 'retirement', (title) => title.includes(p.name))).toMatchObject({
      tag: '선수',
      title: `${p.name}, 현역 은퇴`,
    });
  });

  it('turns a passed semi-final into the final and a 64강 pass into itself', () => {
    const w = world('news-cup'),
      name = clubOf(w).name;
    if (!w.cups) prepareCups(w);
    const cup = w.cups!.find((c) => c.country === clubOf(w).country)!;
    const passed = (label: string) => (title: string) => title === `${cup.name} ${label} 통과`;
    // Every tie goes to its home side, every own tie to the club, a round per pass.
    for (let round = 0; round < 10; round++) {
      if (w.events.some((e) => e.kind === 'cup-prize' && passed('4강')(e.title))) break;
      for (const f of cup.fixtures)
        f.score ??= f.away === w.playerClub ? { home: 0, away: 1 } : { home: 1, away: 0 };
      advanceCups(w);
    }
    expect(eventItem(w, 'cup-prize', passed('64강'))).toMatchObject({
      weight: 'minor',
      title: `${name}, ${cup.name} 64강 통과`,
    });
    expect(eventItem(w, 'cup-prize', passed('8강'))).toMatchObject({
      weight: 'notable',
      title: `${name}, ${cup.name} 4강 진출`,
    });
    expect(eventItem(w, 'cup-prize', passed('4강'))).toMatchObject({
      weight: 'major',
      title: `${name}, ${cup.name} 결승 진출`,
    });
  });
});
