import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import type {
  Player,
  PlayerProfileRead,
  World,
} from '../../../../../../packages/contracts/src/types';
import { agentOf, clausesLabel, talkFor } from '../../../../../../packages/engine/src/contracts';
import { yellowWarning } from '../../../../../../packages/engine/src/discipline';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { number, percent, seasonName } from '../../../presentation/format';
import { ClubLink } from '../../../entities/club';
import {
  appearanceText,
  Attributes,
  ballonDorLine,
  bansOf,
  banText,
  clubRanks,
  ofScope,
  PlayerAdvancedStats,
  PlayerPerformance,
  PlayerProfile,
  playerCallLine,
  playerStatus,
  usePlayerWatchlist,
  watchTarget,
  type PlayerScope,
  type PlayerTally,
} from '../../../entities/player';
import { PersonCareerLink } from '../../../features/person-career';
import type { GameClient } from '../../../runtime/client';
import type { Tallies } from '../../../runtime/playerTallies';
import type { Read } from '../../../shared/lib';
import { openContractTalk } from '../../../shared/routing/state';
import { useGameState, gameActionsBlocked } from '../../../runtime/store';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { Dialog } from '../../../shared/ui/Dialog';
import a from '../../../shared/ui/styles/Analysis.module.css';
import s from '../../../shared/ui/styles/App.module.css';

/**
 * Any player's sheet, one layout whatever his tie to our club (→WEB-59): ours now, ours before,
 * another club's, a free agent, retired or a representative club's. Each section shows only when
 * there are facts for him, in one order — the header with his club, a current player's contract
 * talk, clauses and training, his Ballon d'Or line, his profile (as the scout reads anyone not ours
 * now, →PLAYER-18), 우리 클럽 통산 for one who has played for us, his record by season and club,
 * this season or the club career in detail where tracked, discipline, then 인물 경력.
 *
 * `record` is his row among our players, current or former: the club totals and the tracked
 * detail. `read` is the worker's read of him as he is now; for a current player of ours the view's
 * row is already that, and the read adds his season-and-club lines. Anyone not ours now waits for
 * the read; a current player's sheet shows everything the view holds at once, his record's slot
 * reading one line until the lines arrive below his profile and club totals.
 */
export function PlayerSheet({
  w,
  id,
  record,
  read,
  scope: initial,
  client,
  onClose,
  tally,
  tallies,
}: {
  w: World;
  id: string;
  record?: Player;
  read: Read<PlayerProfileRead>;
  scope: PlayerScope;
  client: GameClient;
  onClose: () => void;
  /** His appearances and cards over every own match (the view's tallies). */
  tally?: PlayerTally;
  /** Complete retained counts, needed to compare his appearances with every other own identity. */
  tallies?: Readonly<Tallies['players']>;
}) {
  useTextLocale();
  const current = record?.status === 'active' ? record : undefined;
  // A read kept from before (another season's, or the last player's while his loads) counts only
  // when it is his.
  const found = read.status === 'ready' && read.value.player.id === id ? read.value : undefined;
  const watchlist = usePlayerWatchlist(w.id);
  const watchHint = useId();
  const following = watchlist.entries.some((entry) => entry.id === id);
  const blocked = useGameState(gameActionsBlocked) || !!w.critical;
  const settled = !!found || read.status === 'failed';
  const player = current ?? found?.player;
  const name = player?.name ?? record?.name ?? sourceMessage('team.column.player');
  // A player not ours now waits for the read, so the sheet never shifts under a late header.
  const waiting = !current && !settled;
  // A club named in the sheet opens its team sheet on top of this one (→WEB-58); closing the
  // player sheet on the same click would unmount the link before its own handler ran.
  const clubLink = (club: string) => <ClubLink w={w} id={club} crest={14} />;
  let affiliation: ReactNode;
  if (current) affiliation = clubLink(w.playerClub);
  else if (found?.kind === 'free') affiliation = displayMessage('copy.PlayerCompare.f201ec1d4f');
  else if (found?.kind === 'retired' && found.retired) {
    const season = seasonName(found.retired.year);
    affiliation = found.club
      ? richMessage('player.record.retiredAtClub', { season, club: clubLink(found.club) })
      : richMessage('player.record.retired', { season });
  } else if (found?.kind === 'representative' && found.club)
    affiliation = richMessage('player.record.representative', { club: clubLink(found.club) });
  else if (found?.club) affiliation = clubLink(found.club);
  // His agent where the record carries one; ours always have one (→CLUB-30).
  const agent = player && (player.agent !== undefined || current) ? agentOf(w, player) : undefined;
  // A representative club's squad is drawn again each read: its ids name no honours.
  const honours =
    found?.kind === 'representative' && !record ? undefined : ballonDorLine(w.history, id);
  const training = current ? playerCallLine(w, current) : undefined;
  const lines = found?.lines ?? [];
  return (
    <Dialog label={localizeValue(name)} fixed layer="player-sheet" onClose={onClose}>
      {localizeValue(
        waiting && (
          <p className={a.note} role="status">
            {richMessage('copy.OtherPlayerSheet.3bf84e4582')}
          </p>
        ),
      )}
      {localizeValue(
        !player && read.status === 'failed' && (
          <p className={a.note} role="alert">
            {localizeValue(read.error)}
          </p>
        ),
      )}
      {localizeValue(
        player && (
          <p data-testid="player-header">
            {agent === undefined
              ? richMessage('copy.OtherPlayerSheet.b3ec12ceb7', {
                  p0: player.position,
                  p1: number(w.year - player.born),
                  p2: ' ',
                  p3: affiliation,
                })
              : richMessage('player.sheet.header', {
                  position: player.position,
                  age: number(w.year - player.born),
                  agent,
                  club: affiliation,
                })}
          </p>
        ),
      )}
      {localizeValue(
        !current && found && watchTarget(w, id, found) && (
          <div className={s.playerActions}>
            <button
              type="button"
              data-ui={following ? 'tertiary' : 'secondary'}
              disabled={blocked}
              aria-describedby={watchHint}
              onClick={() => (following ? watchlist.remove(id) : watchlist.add(found.player))}
            >
              <PixelIcon name="star" size={16} />
              {richMessage(following ? 'market.watch.remove' : 'market.watch.add')}
            </button>
            <small id={watchHint}>{richMessage('market.watch.scope')}</small>
          </div>
        ),
      )}
      {localizeValue(
        current && talkFor(w, current) && (
          <div
            className={s.playerActions}
            aria-label={displayMessage('copy.OwnPlayerSheet.a4436fd312')}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                openContractTalk(current.id);
              }}
            >
              {richMessage('copy.ClubStaff.5ca939d3e3')}
            </button>
          </div>
        ),
      )}
      {localizeValue(
        current && !current.loanUntil && (
          <p>
            {richMessage('copy.OwnPlayerSheet.05902bf5f5', { p0: clausesLabel(current.clauses) })}
          </p>
        ),
      )}
      {localizeValue(
        training && (
          <p data-testid="player-training">
            {richMessage('copy.OwnPlayerSheet.8c97198d63', {
              p0: training.focus,
              p1: training.by,
              p2: training.reason,
            })}
          </p>
        ),
      )}
      {localizeValue(
        !waiting && honours && <p data-testid="ballon-dor-honours">{localizeValue(honours)}</p>,
      )}
      {localizeValue(player && <PlayerProfile w={w} player={player} own={!!current} />)}
      {localizeValue(
        !waiting && record && (
          <ClubCareer record={record} tally={tally} tallies={tallies} players={w.players} />
        ),
      )}
      {localizeValue(
        lines.length > 0 ? (
          <SeasonLines w={w} lines={lines} />
        ) : (
          current && !settled && (
            <p className={a.note} role="status" data-testid="player-record-pending">
              {richMessage('copy.MediationReview.5d83148b79')}
            </p>
          )
        ),
      )}
      {localizeValue(
        !waiting && record && (
          <Detail
            w={w}
            record={record}
            current={current}
            initial={initial}
            tally={tally}
            tallies={tallies}
          />
        ),
      )}
      {localizeValue(
        !waiting && <Discipline w={w} id={id} record={record} current={current} tally={tally} />,
      )}
      <PersonCareerLink id={id} name={name} client={client} />
      <button onClick={onClose}>{richMessage('copy.EventCenter.1e8c10206f')}</button>
    </Dialog>
  );
}

const appearancesOf = (
  scope: PlayerScope,
  tally?: PlayerTally,
  tallies?: Readonly<Tallies['players']>,
) => (tally || tallies ? appearanceText(tally, scope) : '—');

/**
 * 우리 클럽 통산 (→WEB-59): appearances, goals, assists, saves for a goalkeeper, where he is now
 * with us and his places on the club's all-time boards.
 */
function ClubCareer({
  record,
  tally,
  tallies,
  players,
}: {
  record: Player;
  tally?: PlayerTally;
  tallies?: Readonly<Tallies['players']>;
  players: Player[];
}) {
  useTextLocale();
  const career = record.career,
    ranks = clubRanks(players, record.id, tallies);
  return (
    <section
      data-surface="sheet"
      className={a.clubCareer}
      aria-label={displayMessage('copy.AnalysisExport.05b05e1b81')}
    >
      <h3>{richMessage('copy.AnalysisExport.05b05e1b81')}</h3>
      <p className={a.careerLine}>
        {richMessage('copy.OwnPlayerSheet.de486b2191', {
          p0: appearancesOf('career', tally, tallies),
          p1: career[0],
          p2: career[1],
          p3:
            record.position === 'GK'
              ? sourceMessage('copy.OwnPlayerSheet.a4cbe1f80c', { p0: career[9] })
              : '',
        })}
      </p>
      {!tallies && <p className={a.note}>{richMessage('copy.fullStatsView.bacdff45b0')}</p>}
      <div className={a.chips}>
        <span className={a.status} data-status={record.status}>
          {localizeValue(playerStatus(record))}
        </span>
        {localizeValue(
          ranks.map(({ board, rank, shared }) => (
            <span key={board.key}>
              {richMessage('copy.OwnPlayerSheet.74aa1eed75', {
                p0: board.short,
                p1: shared ? sourceMessage('copy.OwnPlayerSheet.44c4823a61') : '',
                p2: rank,
              })}
            </span>
          )),
        )}
      </div>
      <p className={a.note}>
        {richMessage('copy.OwnPlayerSheet.696342ccdb', {
          p0: ranks.length || !tallies ? '' : sourceMessage('copy.OwnPlayerSheet.a71a8e4900'),
        })}
      </p>
    </section>
  );
}

/** His playing record by season and club, newest first (→HIST-23). */
function SeasonLines({ w, lines }: { w: World; lines: PlayerProfileRead['lines'] }) {
  useTextLocale();
  return (
    <div className={a.advanced}>
      <table>
        <caption>{richMessage('player.record.table')}</caption>
        <thead>
          <tr>
            <th scope="col">{richMessage('copy.ClubTrends.a3142392a3')}</th>
            <th scope="col">{richMessage('copy.matchModelPacking.6d641f69b7')}</th>
            <th scope="col">{richMessage('copy.BallonDorView.b849877c07')}</th>
            <th scope="col">{richMessage('copy.summary.68a6cf8ed8')}</th>
            <th scope="col">{richMessage('copy.BallonDorView.8d901cc28d')}</th>
            <th scope="col">{richMessage('copy.RecordsRoom.2a022bd612')}</th>
            <th scope="col">{richMessage('copy.SeasonReview.2d238e2626')}</th>
          </tr>
        </thead>
        <tbody>
          {localizeValue(
            [...lines].reverse().map((line) => (
              <tr key={`${line.year}:${line.club}`}>
                <th scope="row">{localizeValue(seasonName(line.year))}</th>
                <td>
                  <ClubLink w={w} id={line.club} crest={14} />
                </td>
                <td>{localizeValue(number(line.appearances))}</td>
                <td>{localizeValue(number(line.goals))}</td>
                <td>{localizeValue(number(line.assists))}</td>
                <td>{localizeValue(line.saves === undefined ? '—' : number(line.saves))}</td>
                <td>
                  {localizeValue(line.cleanSheets === undefined ? '—' : number(line.cleanSheets))}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * His production in detail where our matches tracked it: this season or the club career for a
 * current player, the club career for one who left.
 */
function Detail({
  w,
  record,
  current,
  initial,
  tally,
  tallies,
}: {
  w: World;
  record: Player;
  current?: Player;
  initial: PlayerScope;
  tally?: PlayerTally;
  tallies?: Readonly<Tallies['players']>;
}) {
  useTextLocale();
  const [chosen, setChosen] = useState<PlayerScope>(initial);
  const scope = current ? chosen : 'career';
  const stats = record[scope];
  return (
    <>
      {localizeValue(
        current && (
          <div
            data-ui="choices"
            className={s.segments}
            role="group"
            aria-label={displayMessage('copy.OwnPlayerSheet.a91b84b5e0')}
          >
            {localizeValue(
              (
                [
                  ['season', sourceMessage('copy.ClubHub.ece63ccd56')],
                  ['career', sourceMessage('copy.OwnPlayerSheet.887b5e8bc3')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={scope === id}
                  className={scope === id ? s.selected : undefined}
                  onClick={() => setChosen(id)}
                >
                  {localizeValue(label)}
                </button>
              )),
            )}
          </div>
        ),
      )}
      <PlayerPerformance player={record} scope={scope} />
      <Attributes
        rows={[
          [sourceMessage('copy.BallonDorView.b849877c07'), appearancesOf(scope, tally, tallies)],
          [sourceMessage('copy.summary.eb4e291be3'), stats[0]],
          [sourceMessage('copy.BallonDorView.8d901cc28d'), stats[1]],
          [sourceMessage('copy.OwnPlayerSheet.05721df8c3'), stats[10]],
          [sourceMessage('copy.summary.5101559c4e'), percent(stats[3], stats[2])],
          [sourceMessage('copy.summary.da1cc31972'), stats[4]],
          [sourceMessage('copy.summary.2d9b22c49c'), stats[5]],
          [sourceMessage('copy.Pitch.3f6ba38a9e'), stats[6]],
          [sourceMessage('copy.Pitch.818d05f8ab'), stats[7]],
          [sourceMessage('copy.OwnPlayerSheet.f16160e08a'), stats[8]],
          [sourceMessage('copy.RecordsRoom.2a022bd612'), stats[9]],
        ]}
      />
      <p>
        {richMessage('copy.OwnPlayerSheet.2bd88855fc', {
          p0: number(stats[2]),
          p1: ' ',
          p2:
            scope === 'career'
              ? sourceMessage('copy.AnalysisExport.05b05e1b81')
              : sourceMessage('copy.AnalysisExport.2686dd9f2b'),
        })}
      </p>
      <PlayerAdvancedStats w={w} player={record} scope={scope} />
    </>
  );
}

/**
 * Discipline (→WEB-59, HIST-16): his cards over our matches this season and the club career for a
 * player who has played for us, and any ban he has still to serve wherever he plays now.
 */
function Discipline({
  w,
  id,
  record,
  current,
  tally,
}: {
  w: World;
  id: string;
  record?: Player;
  current?: Player;
  tally?: PlayerTally;
}) {
  useTextLocale();
  const bans = bansOf(w, id);
  if (!record && !bans.length) return null;
  const cards = (scope: PlayerScope) =>
    sourceMessage('copy.OwnPlayerSheet.2c8d01f562', {
      p0: ofScope(tally?.yellow, scope),
      p1: ofScope(tally?.red, scope),
    });
  return (
    <section
      data-surface="sheet"
      className={a.clubCareer}
      aria-label={displayMessage('copy.ScorerPanels.5b16495c71')}
      data-testid="player-discipline"
    >
      <h3>{richMessage('copy.ScorerPanels.5b16495c71')}</h3>
      {localizeValue(
        record && (
          <p className={a.careerLine}>
            {richMessage('copy.OwnPlayerSheet.2a1c5637e9', {
              p0: current
                ? sourceMessage('copy.OwnPlayerSheet.43f32b64e7', { p0: cards('season') })
                : '',
              p1: cards('career'),
            })}
          </p>
        ),
      )}
      {localizeValue(
        (current || bans.length > 0) && (
          <div className={a.chips}>
            {localizeValue(
              bans.length
                ? bans.map((ban, i) => <span key={i}>{localizeValue(banText(ban))}</span>)
                : sourceMessage('copy.OwnPlayerSheet.3c57f1eb14'),
            )}
            {localizeValue(
              current && yellowWarning(w, current) && (
                <span>{richMessage('copy.Rich.51b23b5112')}</span>
              ),
            )}
          </div>
        ),
      )}
    </section>
  );
}
