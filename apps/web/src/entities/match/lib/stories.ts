import type {
  Fixture,
  MatchRecord,
  Player,
  World,
} from '../../../../../../packages/contracts/src/types';
import { nextOwnFixture } from '../../../../../../packages/engine/src/calendar';
import {
  groupKey,
  leaguePoints,
  ranked,
} from '../../../../../../packages/engine/src/league-fixtures';
import { compareIds } from '../../../../../../packages/engine/src/primitives';
import type { MatchStory } from '../../../runtime/matchView';
import type { Tallies } from '../../../runtime/playerTallies';
import type { ProjectedWorld } from '../../../runtime/protocol';

type StoryWorld = World & Pick<ProjectedWorld, 'nextOpponentLineup'>;
type Of<K extends MatchStory['kind']> = Extract<MatchStory, { kind: K }>;
/** A story with the way it ended; a rival's places and a run's count are those after the match. */
export type StoryEnding =
  | ((Of<'oldBoy'> | Of<'debut'>) & { outcome: 'scored' | 'played' | 'absent' })
  | (Of<'milestone'> & { outcome: 'reached' | 'waiting' })
  | (Of<'revenge'> & { outcome: 'taken' | 'missed' })
  | (Of<'rival'> & { outcome: 'passed' | 'held' | 'away' })
  | (Of<'run'> & { outcome: 'on' | 'over' });

const STORY_LIMIT = 3;
const GOAL_MARKS = [50, 100, 150, 200];
const MATCH_MARKS = [100, 200, 300, 400];
const DEBUT_LIMIT = 2;
const RIVAL_GAP = 3;
const RIVAL_PLAYED = 5;
const RUN_LENGTH = 3;

/** Our goals less theirs; a shoot-out leaves the match drawn, as every result chip shows it. */
function margin(f: Pick<Fixture, 'home' | 'score'>, club: string) {
  const home = f.score!.home - f.score!.away;
  return f.home === club ? home : -home;
}

/** Both clubs' places in the one league table they share, and the points between them. */
function standing(w: World, rival: string) {
  const own = w.clubs.find((c) => c.id === w.playerClub),
    other = w.clubs.find((c) => c.id === rival);
  const ours = w.tables[w.playerClub],
    theirs = w.tables[rival];
  if (!own || !other || !ours || !theirs || other.representative) return undefined;
  if (groupKey(own) !== groupKey(other)) return undefined;
  const league = ranked(
    w,
    w.clubs.filter((c) => !c.representative && groupKey(c) === groupKey(own)),
  );
  return {
    place: league.indexOf(own) + 1,
    rivalPlace: league.indexOf(other) + 1,
    /** Points the rival is ahead of us; negative while he trails. */
    lead: leaguePoints(theirs) - leaguePoints(ours),
    played: Math.min(ours.played, theirs.played),
  };
}

/**
 * The storylines of the next own fixture in their fixed order (→TALE-2), from recorded facts only.
 * `xi` is our expected eleven. Goals and matches for us are those of own matches, which start at
 * the takeover (→HIST-21); without `tallies` the match counts are unknown and tell nothing.
 */
export function matchStories(
  w: StoryWorld,
  xi: readonly Player[],
  tallies: Tallies | undefined,
): MatchStory[] {
  const next = nextOwnFixture(w);
  const opponent = w.clubs.find(
    (club) => club.id === (next?.home === w.playerClub ? next.away : next?.home),
  );
  if (!next || !opponent) return [];
  const club = opponent.name;
  const matches = (p: Player) => tallies?.players[p.id]?.apps[1] ?? 0;

  const oldBoy = (): MatchStory | undefined => {
    const lineup = w.nextOpponentLineup;
    if (!tallies || lineup?.fixture !== next.id || lineup.club !== opponent.id) return undefined;
    const expected = new Set(lineup.players.map((p) => p.id));
    const [player] = w.players
      .filter((p) => p.status === 'sold' && expected.has(p.id))
      .sort(
        (a, b) => matches(b) - matches(a) || b.career[0]! - a.career[0]! || compareIds(a.id, b.id),
      );
    return (
      player && {
        kind: 'oldBoy',
        player: player.id,
        name: player.name,
        club,
        matches: matches(player),
        goals: player.career[0]!,
      }
    );
  };
  const milestone = (): Of<'milestone'> | undefined => {
    const near = (of: 'goals' | 'matches', marks: number[], count: (p: Player) => number) => {
      const player = xi.find((p) => marks.includes(count(p) + 1));
      return (
        player && {
          kind: 'milestone' as const,
          player: player.id,
          name: player.name,
          of,
          mark: count(player) + 1,
        }
      );
    };
    return near('goals', GOAL_MARKS, (p) => p.career[0]!) ?? near('matches', MATCH_MARKS, matches);
  };
  const debut = (told?: string): MatchStory | undefined => {
    if (!tallies || !w.ownMatches.length) return undefined;
    // His matches for the club before the takeover are not in our counts, so he is no debutant.
    const takeover = w.owner?.takeover.year;
    const fresh = xi.filter(
      (p) =>
        !matches(p) && (takeover === undefined || (p.joined !== undefined && p.joined >= takeover)),
    );
    const player = fresh.find((p) => p.id !== told);
    return player && fresh.length <= DEBUT_LIMIT
      ? { kind: 'debut', player: player.id, name: player.name }
      : undefined;
  };
  const revenge = (): MatchStory | undefined => {
    const reverse =
      next.kind === 'league'
        ? w.fixtures.findLast(
            (f) =>
              f.kind === 'league' &&
              f.year === next.year &&
              f.home === next.away &&
              f.away === next.home &&
              f.score,
          )
        : undefined;
    if (!reverse?.score || margin(reverse, w.playerClub) >= 0) return undefined;
    const { home, away } = reverse.score;
    return {
      kind: 'revenge',
      club,
      ours: Math.min(home, away),
      theirs: Math.max(home, away),
    };
  };
  const rival = (): MatchStory | undefined => {
    const now = standing(w, opponent.id);
    if (!now || now.played < RIVAL_PLAYED || Math.abs(now.lead) > RIVAL_GAP) return undefined;
    return {
      kind: 'rival',
      clubId: opponent.id,
      club,
      gap: Math.abs(now.lead),
      place: now.place,
      rivalPlace: now.rivalPlace,
    };
  };
  const run = (): MatchStory | undefined => {
    const margins = w.ownMatches
      .filter((m) => m.home === opponent.id || m.away === opponent.id)
      .map((m) => margin(m, w.playerClub))
      .reverse();
    const length = (ends: (value: number) => boolean) => {
      const end = margins.findIndex(ends);
      return end < 0 ? margins.length : end;
    };
    const winless = length((value) => value > 0),
      unbeaten = length((value) => value < 0);
    const count = Math.max(winless, unbeaten);
    return count >= RUN_LENGTH
      ? { kind: 'run', club, without: winless >= unbeaten ? 'win' : 'defeat', count }
      : undefined;
  };

  const mark = milestone();
  return [oldBoy(), mark, debut(mark?.player), revenge(), rival(), run()]
    .filter((story) => story !== undefined)
    .slice(0, STORY_LIMIT);
}

/** How each story that stood at kick-off ended (→TALE-4), from the settled record and table. */
export function storyEndings(
  stories: readonly MatchStory[],
  record: MatchRecord,
  w: World,
): StoryEnding[] {
  const result = margin(record, w.playerClub);
  const metric = (player: string, index: number) =>
    record.players.find((line) => line.id === player)?.metrics[index] ?? 0;
  const scored = (player: string) => metric(player, 0) > 0;
  const played = (player: string) => metric(player, 10) > 0;
  return stories.flatMap((story): StoryEnding[] => {
    switch (story.kind) {
      case 'oldBoy':
      case 'debut':
        return [
          {
            ...story,
            outcome: scored(story.player) ? 'scored' : played(story.player) ? 'played' : 'absent',
          },
        ];
      case 'milestone': {
        const reached = story.of === 'goals' ? scored(story.player) : played(story.player);
        return [{ ...story, outcome: reached ? 'reached' : 'waiting' }];
      }
      case 'revenge':
        return [{ ...story, outcome: result > 0 ? 'taken' : 'missed' }];
      case 'rival': {
        const now = standing(w, story.clubId);
        if (!now) return [];
        const { place, rivalPlace, lead } = now;
        const behind = story.place > story.rivalPlace;
        const outcome =
          place < rivalPlace
            ? behind
              ? 'passed'
              : 'held'
            : !behind || lead > story.gap
              ? 'away'
              : 'held';
        return [{ ...story, gap: Math.abs(lead), place, rivalPlace, outcome }];
      }
      case 'run': {
        const on = story.without === 'win' ? result <= 0 : result >= 0;
        return [{ ...story, count: story.count + (on ? 1 : 0), outcome: on ? 'on' : 'over' }];
      }
    }
  });
}
