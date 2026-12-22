import type {
  LegendsMatch as LegendsRead,
  LegendsStarter,
  MatchPlayback,
  World,
} from '../../../../../../packages/contracts/src/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OvrBadge, PositionBadge } from '../../../entities/player';
import { Pitch } from '../../../features/match-viewer';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import { PlaybackStaging } from '../../../runtime/staging';
import { useGameState } from '../../../runtime/store';
import { Dialog } from '../../../shared/ui/Dialog';
import s from '../../../shared/ui/styles/App.module.css';
import t from './LegendsMatch.module.css';

/** Another independent match between the same elevens; no draw of the career is used. */
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const average = (eleven: LegendsStarter[]) =>
  Math.round(eleven.reduce((sum, p) => sum + p.ovr, 0) / eleven.length);

/**
 * Today's team against our former players (spec/ssot/LEGEND.md): both elevens, then the ordinary
 * theatre on its own staging, so the career's own watched match is never replaced or marked seen.
 * Names stay plain text: a player or team sheet could give away an own match still being watched.
 */
export function LegendsMatch({
  w,
  client,
  onClose,
}: {
  w: World;
  client: Pick<GameClient, 'legendsMatch'>;
  onClose: () => void;
}) {
  useTextLocale();
  const running = useGameState((state) => !!state.clockRunning || state.processing);
  const [read, setRead] = useState<LegendsRead>();
  const [playback, setPlayback] = useState<MatchPlayback>();
  const [waiting, setWaiting] = useState(true);
  const [failed, setFailed] = useState(false);
  const [tally, setTally] = useState({ won: 0, drawn: 0, lost: 0 });
  const [staging] = useState(
    () =>
      new PlaybackStaging(
        (next) => setPlayback(next),
        () => setFailed(true),
      ),
  );
  // The request on its way; a reply to an earlier one, or after leaving, is dropped.
  const asked = useRef(0);
  const ask = async (seed: number | undefined, take: (value: LegendsRead) => void) => {
    const request = ++asked.current;
    setWaiting(true);
    setFailed(false);
    try {
      const value = await client.legendsMatch(seed);
      if (request === asked.current) take(value);
    } catch {
      if (request === asked.current) setFailed(true);
    }
    if (request === asked.current) setWaiting(false);
  };
  useEffect(() => {
    void ask(undefined, setRead);
    return () => {
      asked.current++;
      staging.stop();
    };
  }, [client, staging, w.id]);
  const kickOff = () =>
    void ask(newSeed(), ({ playback: next }) => {
      if (next?.script) staging.replace(next);
      else setFailed(true);
    });
  const showElevens = () => {
    asked.current++;
    setWaiting(false);
    staging.replace();
  };
  const club = read?.club;
  // The theatre finds both clubs in the world it is given; the guest never reaches the career's.
  const ground = useMemo(() => (club ? { ...w, clubs: [...w.clubs, club] } : w), [w, club]);
  const count = ({ score }: MatchPlayback['record']) => {
    const result = score.home > score.away ? 'won' : score.home < score.away ? 'lost' : 'drawn';
    setTally((past) => ({ ...past, [result]: past[result] + 1 }));
  };
  const standing = tally.won + tally.drawn + tally.lost > 0 && (
    <p className={t.tally} role="status">
      {richMessage('legends.tally', {
        won: number(tally.won),
        drawn: number(tally.drawn),
        lost: number(tally.lost),
      })}
    </p>
  );
  const start = (
    <button
      type="button"
      data-ui="primary"
      className={s.primary}
      disabled={running || waiting}
      onClick={kickOff}
    >
      {richMessage(playback ? 'legends.again' : 'legends.kickoff')}
    </button>
  );
  const notes = (
    <>
      {failed && (
        <p className={s.muted} role="alert">
          {richMessage('legends.failed')}
        </p>
      )}
      {failed && !read && (
        <button type="button" onClick={() => void ask(undefined, setRead)}>
          {richMessage('presentation.retry')}
        </button>
      )}
      {running && <p className={s.muted}>{richMessage('legends.running')}</p>}
    </>
  );
  return (
    <Dialog
      label={displayMessage('legends.title')}
      wide
      onClose={onClose}
      actions={!playback && read?.elevens && <div className={t.actions}>{start}</div>}
    >
      {playback ? (
        <Pitch
          playback={playback}
          world={ground}
          onFinish={() => count(playback.record)}
          actions={({ finished, reveal }) => (
            <div className={t.result}>
              {finished && standing}
              {playback.record.appearance?.warnings.includes('teams') && (
                <p className={s.muted}>{richMessage('legends.kits')}</p>
              )}
              {notes}
              <div className={t.actions}>
                {finished ? (
                  <>
                    <button type="button" onClick={showElevens}>
                      {richMessage('legends.open')}
                    </button>
                    {start}
                  </>
                ) : (
                  <button type="button" onClick={reveal}>
                    {richMessage('copy.LiveSeason.1547b2a6d2')}
                  </button>
                )}
              </div>
            </div>
          )}
        />
      ) : (
        <div className={t.elevens}>
          {read?.elevens ? (
            <Elevens w={w} read={read} elevens={read.elevens} />
          ) : read ? (
            <>
              <p>{richMessage('legends.locked', { found: number(read.found) })}</p>
              <p className={s.muted}>
                {richMessage('legends.missing', { positions: read.missing.join(', ') })}
              </p>
            </>
          ) : (
            waiting && (
              <p className={s.muted} role="status">
                {richMessage('legends.preparing')}
              </p>
            )
          )}
          {standing}
          {notes}
        </div>
      )}
    </Dialog>
  );
}

/** Slot by slot: ours, the position both play, and the man who once wore the shirt. */
function Elevens({
  w,
  read,
  elevens: [ours, theirs],
}: {
  w: World;
  read: LegendsRead;
  elevens: [LegendsStarter[], LegendsStarter[]];
}) {
  useTextLocale();
  return (
    <>
      <table className={t.table} aria-label={displayMessage('legends.lineups')}>
        <thead>
          <tr>
            <th scope="col">
              {w.clubs.find((c) => c.id === w.playerClub)?.name}
              <OvrBadge value={average(ours)} />
            </th>
            <th scope="col">{richMessage('copy.BallonDorView.cb34c0f691')}</th>
            <th scope="col">
              <OvrBadge value={average(theirs)} />
              {localizeValue(read.club.name)}
            </th>
          </tr>
        </thead>
        <tbody>
          {theirs.map((p, i) => (
            <tr key={p.id}>
              <td>
                <div className={t.player}>
                  <b>{ours[i]!.name}</b>
                  <OvrBadge value={ours[i]!.ovr} />
                </div>
              </td>
              <td>
                <PositionBadge position={p.position} />
              </td>
              <td>
                <div className={t.player}>
                  <OvrBadge value={p.ovr} />
                  <span>
                    <b>{p.name}</b>
                    {p.former && (
                      <small>
                        {richMessage('legends.career', {
                          seasons: number(p.former.seasons),
                          appearances: number(p.former.appearances),
                          goals: number(p.former.goals),
                        })}
                      </small>
                    )}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={s.muted}>{richMessage('legends.attributes')}</p>
    </>
  );
}
