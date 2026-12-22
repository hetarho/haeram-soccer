import { OFFSET } from '../../../../../../packages/engine/src/match/clock';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { matchGoalHighlights } from '../../../../../../packages/contracts/src/match-goals';
import type { MatchRecord, LiveRound, Club } from '../../../../../../packages/contracts/src/types';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { number, signed } from '../../../presentation/format';
import { Dialog } from '../../../shared/ui/Dialog';
import { latestLeagueCall, leagueRoundRecap, liveTable, presentedGoals } from '../lib/liveTable';
import type { LeagueChoice } from '../lib/league';
import s from './LiveLeagueTable.module.css';

interface RoundProps {
  round: LiveRound;
  record: MatchRecord;
  ownId: string;
}

interface StripProps extends RoundProps {
  league: LeagueChoice;
  clubs: readonly Club[];
  clubLink: (id: string) => ReactNode;
  minute: number;
  home: number;
  away: number;
  open: boolean;
  live: boolean;
  finished: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const scoreLabel = ({ home, away }: { home: number; away: number }) =>
  displayMessage('liveLeague.score', { home: number(home), away: number(away) });

export function LiveLeagueTable({
  round,
  record,
  ownId,
  league,
  clubs,
  clubLink,
  minute,
  home,
  away,
  open,
  live,
  finished,
  onOpen,
  onClose,
}: StripProps) {
  useTextLocale();
  const { rows, matches } = useMemo(
    () => liveTable(round, record, { home, away }, minute),
    [round, record, home, away, minute],
  );
  const initial = useMemo(
    () => liveTable(round, record, { home: 0, away: 0 }, 0).rows,
    [round, record],
  );
  const goals = useMemo(() => matchGoalHighlights(record), [record]);
  const call = useMemo(
    () =>
      latestLeagueCall(round, record, ownId, league, presentedGoals(goals, { home, away }), minute),
    [round, record, ownId, league.code, league.tier, goals, home, away, minute],
  );
  const rank = rows.find((row) => row.id === ownId)!.rank;
  const change = initial.find((row) => row.id === ownId)!.rank - rank;
  const name = (id: string) => clubs.find((club) => club.id === id)?.short || id;
  // A club sheet reads the settled round, so its controls become available at the result.
  const dialogClub = (id: string) => (finished ? clubLink(id) : name(id));
  const title = displayMessage('liveLeague.position', {
    rank: number(rank),
    change: signed(change),
  });
  const detail = call?.matches
    .map(({ home, away, scorers, score }) =>
      displayMessage('liveLeague.goal', {
        clubs: scorers.map(name).join(', '),
        match: displayMessage('liveLeague.fixture', {
          home: name(home),
          away: name(away),
          score: scoreLabel(score),
        }),
      }),
    )
    .join(' ');
  const callText =
    call &&
    detail &&
    displayMessage('liveLeague.call', {
      minute: number(call.minute),
      goals: detail,
      rank: number(call.rank),
      change: signed(call.change),
    });
  const firstMatch = call?.matches[0];
  const scorerAtHome = firstMatch?.scorers[0] === firstMatch?.home;
  const previousMinute = useRef<number | undefined>(undefined);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const previous = previousMinute.current;
    previousMinute.current = minute;
    if (callText && call && live && previous !== undefined && call.minute > previous) {
      setAnnouncement(callText);
    } else if (!live || (previous !== undefined && minute < previous)) {
      setAnnouncement('');
    }
  }, [minute, call?.minute, live, callText]);

  return (
    <>
      <button
        type="button"
        data-ui="tertiary"
        className={s.strip}
        data-strong={callText && call?.strong ? true : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onOpen}
      >
        <strong>{title}</strong>
        {call && firstMatch && (
          <span className={s.call}>
            {richMessage('liveLeague.shortCall', {
              minute: number(call.minute),
              clubs: <span className={s.callClubs}>{firstMatch.scorers.map(name).join(', ')}</span>,
              scored: number(scorerAtHome ? firstMatch.score.home : firstMatch.score.away),
              conceded: number(scorerAtHome ? firstMatch.score.away : firstMatch.score.home),
              more: call.matches.length > 1 ? ` ${signed(call.matches.length - 1)}` : '',
              rank: number(call.rank),
              change: signed(call.change),
            })}
          </span>
        )}
      </button>
      <span className={s.srOnly} role="status" aria-live="polite">
        {announcement}
      </span>
      {open && (
        <Dialog label={displayMessage('liveLeague.table')} onClose={onClose}>
          {callText && <p>{callText}</p>}
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">{displayMessage('copy.BallonDorView.8f363885a3')}</th>
                <th scope="col">{displayMessage('navigation.team')}</th>
                <th scope="col">{displayMessage('copy.ClubTrends.e8fd75919a')}</th>
                <th scope="col">{displayMessage('copy.CompetitionRecords.6832a4ed5d')}</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((row) => row.rank === 1 || Math.abs(row.rank - rank) <= 2)
                .map((row) => (
                  <tr key={row.id} aria-current={row.id === ownId ? 'true' : undefined}>
                    <td>{number(row.rank)}</td>
                    <th scope="row">{dialogClub(row.id)}</th>
                    <td>{number(row.points)}</td>
                    <td>{signed(row.difference)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {matches.length > 0 && (
            <>
              <h3>{displayMessage('liveLeague.elsewhere')}</h3>
              <ul>
                {matches.map((match) => (
                  <li key={match.home}>
                    {richMessage('liveLeague.fixture', {
                      home: dialogClub(match.home),
                      away: dialogClub(match.away),
                      score: scoreLabel(match.score),
                    })}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

export function LiveLeagueRecap({ round, record, ownId }: RoundProps) {
  useTextLocale();
  const end = OFFSET[2];
  const { points, best, duration, final } = useMemo(
    () => leagueRoundRecap(round, record, ownId, matchGoalHighlights(record), end),
    [round, record, ownId],
  );
  const title = displayMessage('liveLeague.recap');
  const x = (minute: number) => 8 + (minute / end) * 284;
  const y = (rank: number) =>
    8 + ((rank - 1) / Math.max(1, Object.keys(round.rows).length - 1)) * 64;
  const path = points
    .map(({ minute, rank }, index) =>
      index === 0 ? `M ${x(minute)} ${y(rank)}` : `H ${x(minute)} V ${y(rank)}`,
    )
    .join(' ');
  const markers = points.filter(({ goal }) => goal);
  return (
    <section data-surface="panel">
      <h3>{title}</h3>
      <svg viewBox="0 0 300 80" className={s.recap} aria-hidden="true">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
        {markers.map(({ minute, rank }) => (
          <circle key={minute} cx={x(minute)} cy={y(rank)} r="3" fill="currentColor" />
        ))}
      </svg>
      <p>
        {duration === 0
          ? displayMessage('liveLeague.recapAtWhistle', { rank: number(best) })
          : displayMessage('liveLeague.recapSummary', {
              best: number(best),
              final: number(final),
              duration: number(duration),
            })}
      </p>
      {markers.length > 0 && (
        <ul className={s.markers}>
          {markers.map(({ minute, rank }) => (
            <li key={minute}>
              {displayMessage('liveLeague.marker', { minute: number(minute), rank: number(rank) })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
