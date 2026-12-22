import { useId, useState } from 'react';
import { M } from '../../../../../../packages/contracts/src/detail';
import { MATCH_RATING_SCALE } from '../../../../../../packages/contracts/src/match-rating';
import type {
  Fixture,
  MatchPlayback,
  MatchRecord,
  World,
} from '../../../../../../packages/contracts/src/types';
import { expectedStarters, PlayerLink } from '../../../entities/player';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { decimal, number } from '../../../presentation/format';
import { useTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import { useTaskState } from '../../../shared/routing/taskMemory';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { Select } from '../../../shared/ui/Select';
import s from '../../../shared/ui/styles/EventCenter.module.css';
import { matchStarVerdict } from '../lib/matchStar';
import { watchNextMatch } from '../lib/watch';
import styles from './MatchStar.module.css';

// Staging replaces the playback shell as frames arrive, retaining this exact record.
// An unrelated playback (including a replay with the same fixture ID) has its own record.
function usePrediction(world: string) {
  return useTaskState<{ record: MatchRecord; id: string; name: string } | undefined>(
    world,
    'match-star',
    undefined,
  );
}

export function MatchEveActions({
  w,
  fixture,
  client,
  controller,
  acting,
  open,
  told,
}: {
  w: World;
  fixture: Fixture;
  client: GameClient;
  controller: ProgressionController;
  acting: boolean;
  open: () => void;
  /** The eve's stories, read when the watch starts and kept for their endings (→TALE-4). */
  told?: () => NonNullable<Parameters<typeof watchNextMatch>[3]>['told'];
}) {
  useTextLocale();
  const label = useId();
  const hint = useId();
  const [choice, choose] = useState('skip');
  const [, lock] = usePrediction(w.id);
  const starters = expectedStarters(w, fixture);
  const player = starters.find((p) => `player-${p.id}` === choice);
  const watch = () => {
    controller.clearMatchEve();
    return watchNextMatch(
      client,
      controller,
      ({ record }) => {
        const same =
          record.id === fixture.id &&
          record.year === fixture.year &&
          record.home === fixture.home &&
          record.away === fixture.away;
        lock(same && player ? { record, id: player.id, name: player.name } : undefined);
        open();
      },
      { fromEve: true, told: told?.() },
    );
  };
  return (
    <>
      {starters.length > 0 && (
        <div className={styles.pick}>
          <strong className={styles.heading} id={label}>
            <PixelIcon name="star" size={16} />
            {richMessage('match.star.question')}
          </strong>
          <small id={hint}>{richMessage('match.star.watchOnly')}</small>
          <Select
            aria-labelledby={label}
            aria-describedby={hint}
            disabled={acting}
            value={player ? choice : 'skip'}
            onValueChange={choose}
          >
            <option value="skip">{richMessage('match.star.skip')}</option>
            {starters.map(({ id, name, position }) => (
              <option key={id} value={`player-${id}`}>
                <bdi>{name}</bdi> · <bdi>{position}</bdi>
              </option>
            ))}
          </Select>
        </div>
      )}
      <div className={s.actions}>
        <button
          data-ui="primary"
          className={s.primary}
          disabled={acting}
          onClick={() => void watch()}
        >
          {richMessage('copy.EventCenter.b451a320e0')}
        </button>
        <button disabled={acting} onClick={() => controller.playThrough()}>
          {richMessage('copy.EventCenter.a19c26d18e')}
        </button>
      </div>
    </>
  );
}

const rating = (tenths: number) => decimal(tenths / MATCH_RATING_SCALE.tenthsPerPoint, 1);

export function MatchStar({
  w,
  playback,
  finished,
}: {
  w: World;
  playback: MatchPlayback;
  finished: boolean;
}) {
  useTextLocale();
  const [pick] = usePrediction(w.id);
  const { record } = playback;
  if (!pick || pick.record !== record) return null;
  const side = record.home === w.playerClub ? 0 : 1;
  const result = finished ? matchStarVerdict(record, side, pick.id) : undefined;
  const chosen = result?.chosen;
  return (
    <div data-surface="inset" className={styles.result} role="status">
      <div className={styles.row}>
        <strong className={styles.heading}>
          <PixelIcon name={result?.correct ? 'medal' : 'star'} size={18} />
          {/* The player sheet has settled stats. Keep the live cue spoiler-free. */}
          {richMessage('match.star.pick', {
            player: finished ? (
              <PlayerLink id={pick.id} name={pick.name} />
            ) : (
              <bdi>{pick.name}</bdi>
            ),
          })}
        </strong>
        {chosen?.rating && (
          <strong className={styles.rating}>
            {richMessage('match.rating.value', { rating: rating(chosen.rating[0]) })}
          </strong>
        )}
      </div>
      {chosen && (
        <small>
          {richMessage('copy.MatchReport.7245e3516c', {
            p0: number(chosen.metrics[M.minutes]),
            p1: '',
            p2: number(chosen.metrics[M.goals]),
            p3: number(chosen.metrics[M.assists]),
            p4: '',
          })}
        </small>
      )}
      {finished && (
        <strong className={result?.correct ? styles.hit : undefined}>
          {richMessage(
            !result
              ? 'match.star.unrated'
              : !chosen
                ? 'match.star.absent'
                : result.correct
                  ? 'match.star.hit'
                  : 'match.star.miss',
          )}
        </strong>
      )}
      {result && (!result.correct || result.best.length > 1) && (
        <div className={styles.leaders}>
          <span>{richMessage('match.star.best', { rating: rating(result.top) })}</span>
          {result.best.map(({ id }) => (
            <PlayerLink
              key={id}
              id={id}
              name={
                playback.squads[side].find((p) => p.id === id)?.name ??
                w.players.find((p) => p.id === id)?.name ??
                id
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
