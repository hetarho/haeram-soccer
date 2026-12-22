import { useLayoutEffect, useRef, useState } from 'react';
import type { Fixture, World } from '../../../../../../packages/contracts/src/types';
import { ClubLink } from '../../../entities/club';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { useMatchView } from '../../../runtime/matchView';
import { gameActionsBlocked, useGameState } from '../../../runtime/store';
import { useTaskState } from '../../../shared/routing/taskMemory';
import { HomeAwayBadge } from '../../../shared/ui/HomeAwayBadge';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { ResultBadge } from '../../../shared/ui/ResultBadge';
import {
  challengeProgress,
  GAMES,
  nextThree,
  TARGETS,
  type Challenge,
  type ChallengeRow,
} from '../lib/threeMatch';
import s from './ThreeMatchChallenge.module.css';

function Opponents({ w, rows }: { w: World; rows: ChallengeRow[] }) {
  useTextLocale();
  return (
    <ol className={s.games}>
      {rows.map(({ game, result }) => {
        const home = game.home === w.playerClub;
        return (
          <li key={game.id}>
            <HomeAwayBadge side={home ? 'home' : 'away'} />
            <ClubLink w={w} id={home ? game.away : game.home} />
            {result && (
              <span className={s.score}>
                <ResultBadge result={result.result} />
                <b dir="ltr">
                  {number(result.own)}–{number(result.other)}
                </b>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Setup({
  w,
  games,
  repeat,
  onStart,
}: {
  w: World;
  games: Challenge['games'];
  repeat: boolean;
  onStart: (challenge: Challenge) => void;
}) {
  useTextLocale();
  const [target, setTarget] = useState<Challenge['target']>();
  const blocked = useGameState(gameActionsBlocked);
  return (
    <details data-ui="disclosure" className={s.setup}>
      <summary>
        {repeat
          ? richMessage('league.challenge.again')
          : richMessage('league.challenge.title', { matches: number(GAMES) })}
      </summary>
      <div className={s.body}>
        <p>{richMessage('league.challenge.choose')}</p>
        <Opponents w={w} rows={games.map((game) => ({ game }))} />
        <div
          role="group"
          aria-label={displayMessage('league.challenge.choose')}
          data-ui="choices"
          className={s.targets}
        >
          {TARGETS.map((points) => (
            <button
              key={points}
              type="button"
              aria-pressed={target === points}
              disabled={blocked}
              onClick={() => setTarget(points)}
            >
              {target === points && <PixelIcon name="check" size={14} />}
              {richMessage('league.challenge.minimum', { points: number(points) })}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-ui="primary"
          disabled={blocked || target === undefined}
          onClick={() => {
            if (!blocked && target !== undefined) onStart({ year: w.year, games, target });
          }}
        >
          {richMessage('league.challenge.start')}
        </button>
        {blocked && <small>{richMessage('copy.ownerFigures.dd737e80ef')}</small>}
      </div>
    </details>
  );
}

export function ThreeMatchChallenge({ w, season }: { w: World; season: readonly Fixture[] }) {
  useTextLocale();
  const [saved, save] = useTaskState<Challenge | undefined>(w.id, 'league-challenge', undefined);
  const challenge = saved?.year === w.year ? saved : undefined;
  const playbackId = useGameState((state) => state.playback?.record.id);
  const revealed = useMatchView((state) => (state.finished ? state.matchId : undefined));
  const heading = useRef<HTMLHeadingElement>(null);
  const justStarted = useRef(false);
  useLayoutEffect(() => {
    if (!justStarted.current) return;
    justStarted.current = false;
    heading.current?.focus();
  }, [challenge]);
  const title = displayMessage('league.challenge.title', { matches: number(GAMES) });
  // The worker settles the match before its first picture. Wait for this exact presentation,
  // including the interval before the theatre has published its identity.
  if (playbackId && playbackId !== revealed)
    return challenge ? (
      <section className={s.challenge} aria-label={title}>
        <strong>{title}</strong>
        <p>{richMessage('league.challenge.watching')}</p>
      </section>
    ) : null;
  const progress = challenge && challengeProgress(w, season, challenge);
  const games = !progress || progress.done ? nextThree(w, season) : undefined;
  if (!games && !challenge) return null;
  return (
    <section className={s.challenge} aria-label={title}>
      {challenge && (
        <div className={s.body} data-surface="sheet">
          <header>
            <PixelIcon name={progress?.needed === 0 ? 'medal' : 'ball'} size={22} />
            <h3 ref={heading} tabIndex={-1}>
              {title}
            </h3>
          </header>
          {progress ? (
            <>
              <div className={s.tally} role="status">
                <strong>
                  {richMessage('league.challenge.points', {
                    earned: number(progress.earned),
                    target: number(challenge.target),
                  })}
                </strong>
                <progress
                  max={challenge.target}
                  value={Math.min(progress.earned, challenge.target)}
                  aria-label={title}
                />
                {!progress.done && (
                  <span>
                    {richMessage('league.challenge.remaining', {
                      needed: number(progress.needed),
                      available: number(progress.available),
                    })}
                  </span>
                )}
                {progress.outcome && <b>{richMessage(progress.outcome)}</b>}
              </div>
              <Opponents w={w} rows={progress.rows} />
            </>
          ) : (
            <p role="status">{richMessage('league.challenge.invalid')}</p>
          )}
        </div>
      )}
      {games && (
        <Setup
          key={JSON.stringify([w.id, w.year, games])}
          w={w}
          games={games}
          repeat={!!challenge}
          onStart={(next) => {
            justStarted.current = true;
            save(next);
          }}
        />
      )}
      <small>{richMessage('league.challenge.scope')}</small>
    </section>
  );
}
