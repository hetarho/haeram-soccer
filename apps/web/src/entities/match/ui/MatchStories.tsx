import { memo } from 'react';
import type { MatchRecord, Player, World } from '../../../../../../packages/contracts/src/types';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { useMatchView, useResultHidden, type MatchStory } from '../../../runtime/matchView';
import type { ProjectedWorld } from '../../../runtime/protocol';
import { useGameState } from '../../../runtime/store';
import { PixelIcon, type PixelIconName } from '../../../shared/ui/PixelIcon';
import app from '../../../shared/ui/styles/App.module.css';
import { matchStories, storyEndings, type StoryEnding } from '../lib/stories';
import s from './MatchStories.module.css';

const ICONS: Record<MatchStory['kind'], PixelIconName> = {
  oldBoy: 'people',
  milestone: 'medal',
  debut: 'star',
  revenge: 'replay',
  rival: 'table',
  run: 'history',
};

function storyText(story: MatchStory) {
  switch (story.kind) {
    case 'oldBoy':
      return displayMessage('match.story.oldBoy', {
        player: story.name,
        club: story.club,
        matches: number(story.matches),
        goals: number(story.goals),
      });
    case 'milestone':
      return displayMessage(
        story.of === 'goals' ? 'match.story.goalMark' : 'match.story.matchMark',
        { player: story.name, mark: number(story.mark) },
      );
    case 'debut':
      return displayMessage('match.story.debut', { player: story.name });
    case 'revenge':
      return displayMessage('match.story.revenge', {
        club: story.club,
        ours: number(story.ours),
        theirs: number(story.theirs),
      });
    case 'rival':
      return displayMessage('match.story.rival', {
        club: story.club,
        place: number(story.place),
        rivalPlace: number(story.rivalPlace),
        gap: number(story.gap),
      });
    case 'run':
      return displayMessage(
        story.without === 'win' ? 'match.story.winless' : 'match.story.unbeaten',
        { club: story.club, count: number(story.count) },
      );
  }
}

const PERSON_ENDINGS = {
  oldBoy: {
    scored: 'match.ending.oldBoy.scored',
    played: 'match.ending.oldBoy.played',
    absent: 'match.ending.oldBoy.absent',
  },
  debut: {
    scored: 'match.ending.debut.scored',
    played: 'match.ending.debut.played',
    absent: 'match.ending.debut.absent',
  },
} as const;
const MARK_ENDINGS = {
  goals: { reached: 'match.ending.goalMark.reached', waiting: 'match.ending.goalMark.waiting' },
  matches: { reached: 'match.ending.matchMark.reached', waiting: 'match.ending.matchMark.waiting' },
} as const;
const RIVAL_ENDINGS = {
  passed: 'match.ending.rival.passed',
  held: 'match.ending.rival.held',
  away: 'match.ending.rival.away',
} as const;
const RUN_ENDINGS = {
  win: { on: 'match.ending.winless.on', over: 'match.ending.winless.over' },
  defeat: { on: 'match.ending.unbeaten.on', over: 'match.ending.unbeaten.over' },
} as const;

function endingText(ending: StoryEnding) {
  switch (ending.kind) {
    case 'oldBoy':
    case 'debut':
      return displayMessage(PERSON_ENDINGS[ending.kind][ending.outcome], { player: ending.name });
    case 'milestone':
      return displayMessage(MARK_ENDINGS[ending.of][ending.outcome], {
        player: ending.name,
        mark: number(ending.mark),
      });
    case 'revenge':
      return displayMessage(
        ending.outcome === 'taken' ? 'match.ending.revenge.taken' : 'match.ending.revenge.missed',
        { club: ending.club },
      );
    case 'rival':
      return displayMessage(RIVAL_ENDINGS[ending.outcome], {
        club: ending.club,
        place: number(ending.place),
        rivalPlace: number(ending.rivalPlace),
      });
    case 'run':
      return displayMessage(RUN_ENDINGS[ending.without][ending.outcome], {
        club: ending.club,
        count: number(ending.count),
      });
  }
}

function StoryList({
  label,
  rows,
}: {
  label?: string;
  rows: { kind: MatchStory['kind']; text: string }[];
}) {
  useTextLocale();
  return (
    <ul className={s.stories} aria-label={label}>
      {localizeValue(
        rows.map(({ kind, text }) => (
          <li key={kind} data-story={kind}>
            <PixelIcon name={ICONS[kind]} size={16} />
            <span>{text}</span>
          </li>
        )),
      )}
    </ul>
  );
}

/**
 * Up to three storylines of the next own match (→TALE-1), or nothing. While a watched match still
 * plays the world is already settled, so its facts stay out of the next match's stories.
 */
export function MatchStories({
  w,
  xi,
}: {
  w: World & Pick<ProjectedWorld, 'nextOpponentLineup'>;
  xi: readonly Player[];
}) {
  useTextLocale();
  const tallies = useGameState((state) => state.view?.tallies);
  const hidden = useResultHidden();
  const stories = hidden ? [] : matchStories(w, xi, tallies);
  if (!stories.length) return null;
  return (
    <StoryList
      label={displayMessage('match.story.list')}
      rows={stories.map((story) => ({ kind: story.kind, text: storyText(story) }))}
    />
  );
}

/**
 * How the stories that stood when this match was watched ended (→TALE-4). The host renders it only
 * once the result is out, with the world as it stood then.
 */
export const StoryEndings = memo(function StoryEndings({
  w,
  record,
}: {
  w: World;
  record: MatchRecord;
}) {
  useTextLocale();
  const told = useMatchView((state) => state.told);
  if (told?.world !== w.id || told.fixture !== record.id) return null;
  const endings = storyEndings(told.stories, record, w);
  if (!endings.length) return null;
  return (
    <section
      data-surface="panel"
      className={`${app.panel} ${s.endings}`}
      data-testid="story-endings"
    >
      <div className={app.panelHead}>
        <h3>{richMessage('match.ending.title')}</h3>
      </div>
      <div className={app.panelBody}>
        <StoryList
          rows={endings.map((ending) => ({ kind: ending.kind, text: endingText(ending) }))}
        />
      </div>
    </section>
  );
});
