import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useEffect, useState } from 'react';
import { BUILD_SLOTS } from '../../../../../../packages/contracts/src/build';
import type { World } from '../../../../../../packages/contracts/src/types';
import { BUILD_SLOT_INFO, buildOf, cardOf } from '../../../../../../packages/engine/src/build';
import {
  fixtureDate,
  fixtureDay,
  nextOwnFixture,
  seasonDayUtc,
} from '../../../../../../packages/engine/src/calendar';
import { DIRECTION_INFO, directionOption } from '../../../../../../packages/engine/src/direction';
import { FORMATIONS } from '../../../../../../packages/engine/src/formations';
import { leaguePoints } from '../../../../../../packages/engine/src/league-fixtures';
import { POLICY_INFO, policyOf } from '../../../../../../packages/engine/src/policy';
import { isDelegated } from '../../../../../../packages/engine/src/responsibilities';
import { tacticLabel } from '../../../../../../packages/engine/src/tactics';
import {
  orderIds,
  PointsDeduction,
  ownDivisionRound,
  ownLeague,
  ownLeagueIds,
  ownLeagueProgress,
} from '../../../entities/league';
import { leagueName } from '../../../entities/league';
import { competitionLabel, number } from '../../../presentation/format';
import { clubSituation } from '../../../entities/player';
import type { GameClient } from '../../../runtime/client';
import { useGameState } from '../../../runtime/store';
import { openCupSeason, openPrimary, useNavigation } from '../../../shared/routing/state';
import { approvalRequests, overdueSummary } from '../../../runtime/progression';
import { currentCupBriefings } from '../../../shared/routing/competitionNavigation';
import { ClubLink } from '../../../entities/club';
import { StrategyPanel } from '../../../features/match-prep';
import { Dialog } from '../../../shared/ui/Dialog';
import s from './ClubHub.module.css';
import { FacilityArt } from '../../../entities/office';
import { InvestmentGallery } from './InvestmentGallery';
import { Card } from '../../../shared/ui/Card';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { HomeAwayBadge } from '../../../shared/ui/HomeAwayBadge';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';

export function NextMatchCard({ w, onPrepare }: { w: World; onPrepare: () => void }) {
  const locale = useTextLocale();
  const next = nextOwnFixture(w);
  const home = next?.home === w.playerClub;
  const opponent = next && w.clubs.find((c) => c.id === (home ? next.away : next.home));
  const formation = FORMATIONS[w.tactic];
  return (
    <section
      className={s.fixture}
      aria-label={displayMessage('copy.ClubHub.3bfd9db66e')}
      data-home-part="fixture"
    >
      <div className={s.fixtureInfo}>
        <div className={s.fixtureHead}>
          <h2 className={s.fixtureTitle}>{richMessage('copy.ClubHub.c0ee2913e3')}</h2>
          {next && (
            <>
              <span className={s.fixtureTag}>{localizeValue(competitionLabel(w, next))}</span>
              <HomeAwayBadge side={home ? 'home' : 'away'} />
            </>
          )}
        </div>
        <div className={s.fixtureRow}>
          <div className={s.fixtureDetail}>
            <h3>
              {opponent
                ? richMessage('copy.ClubHub.906befedbd', {
                    p0: <ClubLink w={w} id={opponent.id} crest={18} large />,
                  })
                : richMessage(next ? 'copy.MatchBriefing.6a3b6fa71b' : 'copy.ClubHub.1015d8ff31')}
            </h3>
            {next && (
              <p className={s.fixtureFacts}>
                <span>
                  {locale?.formatters.gameDate(seasonDayUtc(next.year, fixtureDay(next))) ??
                    fixtureDate(w, next)}
                </span>
                {formation && (
                  <span>
                    {richMessage('home.fixture.currentTactic', {
                      formation: <bdi>{formation.name}</bdi>,
                      tactic: tacticLabel[w.tactic],
                    })}
                  </span>
                )}
              </p>
            )}
          </div>
          <button
            className={s.prepare}
            data-ui="primary"
            aria-haspopup="dialog"
            disabled={!!w.critical}
            onClick={(event) => {
              event.currentTarget.focus();
              onPrepare();
            }}
          >
            {richMessage('copy.ClubHub.f2bef7802a')}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Applied football choices beside the illustrated route to the board (→WEB-11/116). */
function OfficePriorities({ w }: { w: World }) {
  useTextLocale();
  const policy = policyOf(w);
  const build = buildOf(w);
  const card = BUILD_SLOTS.find((slot) => build[slot]);
  const decisionMaker = (responsibility: 'recruitment' | 'academy') =>
    isDelegated(w, responsibility)
      ? displayMessage('home.strategy.delegatedTo', {
          post: displayMessage(
            responsibility === 'academy' ? 'staff.role.youth' : 'staff.role.director',
          ),
        })
      : displayMessage('delegation.badge.direct');
  const rows = [
    {
      label: POLICY_INFO.recruitment.label,
      value: POLICY_INFO.recruitment.levels[policy.recruitment - 1].name,
      authority: decisionMaker('recruitment'),
    },
    {
      label: DIRECTION_INFO.debut.label,
      value: directionOption(w, 'debut').name,
      authority: decisionMaker('academy'),
    },
    card
      ? { label: BUILD_SLOT_INFO[card].label, value: cardOf(build, card).label }
      : {
          label: POLICY_INFO.support.label,
          value: POLICY_INFO.support.levels[policy.support - 1].name,
        },
  ];
  return (
    <dl className={s.priorities} aria-label={displayMessage('copy.catalog.dd3b883de1')}>
      {rows.map(({ label, value, authority }) => (
        <div key={label}>
          <dt>{localizeValue(label)}</dt>
          <dd>
            <strong>{localizeValue(value)}</strong>
            {authority && <span>{authority}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function OfficeEntrance({ w }: { w: World }) {
  useTextLocale();
  const requests = approvalRequests(w);
  const pending = requests.length,
    overdue = overdueSummary(w, requests).overdue;
  return (
    <section
      className={s.office}
      data-home-part="office"
      aria-label={displayMessage('copy.catalog.9a8019d09c')}
    >
      <FacilityArt kind="manager" world={w} className={s.officeArt} />
      <div className={s.officeCaption}>
        <div className={s.officeHead}>
          <div>
            <h2>{richMessage('copy.catalog.9a8019d09c')}</h2>
            <span data-testid="office-waiting">
              {richMessage('copy.ClubHub.a51a602b0a', {
                p0: ' ',
                p1:
                  pending > 0 ? (
                    <b data-ui="count">{pending > 99 ? '99+' : number(pending)}</b>
                  ) : (
                    number(0)
                  ),
                p2: overdue > 0 && (
                  <strong className={s.officeLate}>
                    {richMessage('copy.ApprovalButtons.51598323eb', { p0: number(overdue) })}
                  </strong>
                ),
              })}
            </span>
          </div>
          <button
            type="button"
            data-ui="primary"
            className={s.officeEnter}
            onClick={() => openPrimary('business')}
          >
            {richMessage('copy.ClubHub.851ea8409a')}
          </button>
        </div>
        <OfficePriorities w={w} />
      </div>
    </section>
  );
}

export function CupBriefing({ w, onOpen }: { w: World; onOpen?: () => void }) {
  useTextLocale();
  return (
    <section className={s.competitions} aria-label={displayMessage('copy.ClubHub.1c4fa642c2')}>
      {localizeValue(
        currentCupBriefings(w).map((cup) => (
          <Card
            key={cup.key}
            title={localizeValue(cup.name)}
            meta={<PixelIcon name="cup" size={28} />}
            actions={
              <button
                data-ui="secondary"
                aria-label={displayMessage('copy.ClubHub.5d3690a8c5', { p0: cup.name })}
                onClick={() => {
                  onOpen?.();
                  openCupSeason(w.year, cup.key, w.year);
                }}
              >
                {richMessage('copy.ClubHub.c769579672')}
              </button>
            }
          >
            <strong>{localizeValue(cup.status)}</strong>
            {localizeValue(cup.detail && <p>{localizeValue(cup.detail)}</p>)}
            {localizeValue(cup.winner && <p>{localizeValue(cup.winner)}</p>)}
          </Card>
        )),
      )}
    </section>
  );
}

/**
 * Where this season stands (→WEB-11): our division's round, our rank and the record change only
 * when a round is played, so they read together above the season-progress rule. Only the card
 * on screen carries the round's test ids. The card only reads; the links below open the league
 * and the cups.
 */
export function SeasonCard({ w, active }: { w: World; active: boolean }) {
  useTextLocale();
  const table = w.tables[w.playerClub];
  const ids = orderIds(ownLeagueIds(w), w.tables),
    played = !!table?.played,
    rank = ids.indexOf(w.playerClub) + 1;
  const round = ownDivisionRound(w);
  const cupCount = currentCupBriefings(w).filter((cup) => cup.active).length;
  // Home content skips day-only changes; progress reads the shown world so it moves every day.
  const progress = useGameState((state) => ownLeagueProgress(state.view?.world ?? w));
  return (
    <section
      className={s.seasonCard}
      data-home-part="season-card"
      aria-label={displayMessage('copy.ClubHub.ece63ccd56')}
    >
      <div className={s.seasonSummary}>
        <span className={s.groupTitle} data-home-part="season-group">
          {localizeValue(leagueName(ownLeague(w)))}
        </span>
        <span className={s.groupTitle} data-home-part="season-group" aria-hidden="true">
          {richMessage('navigation.short.europe')}
        </span>
        <div className={s.resources} data-home-part="season-stats">
          <div
            aria-label={displayMessage('copy.ClubHub.9a0f4b3241', {
              p0: round.total,
              p1: round.played,
            })}
          >
            <span>{richMessage('copy.ClubHub.0fcb288d12')}</span>
            <b>
              <span
                key={round.played}
                className={s.bump}
                data-testid={active ? 'game-round' : undefined}
              >
                {localizeValue(round.played)}
              </span>
              <small data-testid={active ? 'game-round-total' : undefined}>
                / {localizeValue(round.total)}
              </small>
            </b>
          </div>
          <div>
            <span>{richMessage('copy.AwaySummary.a1f8f34457')}</span>
            <b data-testid="hub-rank">
              <span key={played ? rank : '-'} className={s.bump}>
                {localizeValue(played ? rank : '—')}
              </span>
              <small>{richMessage('copy.ClubHub.327cd4f374', { p0: ids.length })}</small>
            </b>
          </div>
          <div>
            <span>
              {richMessage('copy.ClubHub.7776cad992', {
                p0: number(table ? leaguePoints(table) : 0),
              })}{' '}
              <PointsDeduction row={table} />
            </span>
            <b data-testid="hub-record">
              <span key={table ? table.played : 0} className={s.bump}>
                {localizeValue(table ? `${table.won}-${table.drawn}-${table.lost}` : '0-0-0')}
              </span>
            </b>
          </div>
        </div>
        <div className={s.cupSummary} data-home-part="cup-summary">
          <span>{richMessage('copy.ClubHub.30aa32ffee')}</span>
          <b>
            {localizeValue(cupCount)}
            <small>{richMessage('copy.ClubHub.a57ab05712')}</small>
          </b>
        </div>
        <div className={s.seasonMeter} data-home-part="season-meter">
          <span>
            {richMessage('copy.ClubHub.96a2c9fbff', {
              p0: <b>{localizeValue(progress.toFixed(1))}%</b>,
            })}
          </span>
          <progress
            aria-label={displayMessage('copy.ClubHub.11ed863eae')}
            value={progress}
            max={100}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Where the club stands now (→WEB-44), beside the office's owner work and quieter than it:
 * strength and its place in our division, who can play, fatigue, 분위기 and the manager's
 * standing, with warnings in plain words. It only reads — no tile redirects or remedies anything;
 * the club sections hold the real workflows.
 */
export function ClubSituation({ w }: { w: World }) {
  useTextLocale();
  return (
    <section
      className={s.situation}
      aria-label={displayMessage('copy.ClubHub.149de98d87')}
      data-testid="club-situation"
    >
      <dl>
        {localizeValue(
          clubSituation(w).map((fact) => (
            <div
              key={fact.key}
              data-ui="stat-tile"
              data-fact={fact.key}
              data-tone={fact.tone}
              className={s.fact}
            >
              <dt>{localizeValue(fact.label)}</dt>
              <dd>
                <b>{localizeValue(fact.value)}</b>
                <span className={s.factNote}>
                  {localizeValue(fact.note)}
                  {localizeValue(
                    fact.warning && (
                      <strong
                        className={s.factWarning}
                        data-testid={`situation-warning-${fact.key}`}
                      >
                        {localizeValue(' · ')}
                        {localizeValue(fact.warning)}
                      </strong>
                    ),
                  )}
                </span>
              </dd>
            </div>
          )),
        )}
      </dl>
    </section>
  );
}

/**
 * The office's supporting team content under its 결재함 (→WEB-39/44): the read-only club summary,
 * which never replaces the queue and offers no immediate owner action.
 */
export function OfficeTeam({ w }: { w: World }) {
  useTextLocale();
  return (
    <section
      className={s.team}
      aria-label={displayMessage('copy.ClubHub.be3c272ab3')}
      data-office-part="team"
    >
      <ClubSituation w={w} />
    </section>
  );
}

export function ClubHub({ w, client }: { w: World; client: GameClient }) {
  useTextLocale();
  // Home stays mounted while hidden: only leaving it matters, not moves between other pages.
  const away = useNavigation((state) => state.page !== 'dashboard');
  const [preparing, setPreparing] = useState(false);
  const [cupsOpen, setCupsOpen] = useState(false);
  useEffect(() => {
    if (away && (preparing || cupsOpen)) {
      setPreparing(false);
      setCupsOpen(false);
    }
  }, [away, preparing, cupsOpen]);
  return (
    <section
      className={s.hub}
      data-testid="club-hub"
      data-home-active={!away}
      aria-label={displayMessage('copy.ClubHub.463aec347d')}
    >
      <SeasonCard w={w} active={!away} />
      <NextMatchCard w={w} onPrepare={() => setPreparing(true)} />
      <OfficeEntrance w={w} />
      <div className={s.areas}>
        <RunningDimmer>
          <InvestmentGallery w={w} />
        </RunningDimmer>
      </div>

      {localizeValue(
        preparing && <StrategyPanel w={w} client={client} onClose={() => setPreparing(false)} />,
      )}
      {localizeValue(
        cupsOpen && (
          <Dialog
            label={displayMessage('copy.ClubHub.30aa32ffee')}
            wide
            onClose={() => setCupsOpen(false)}
          >
            <CupBriefing w={w} onOpen={() => setCupsOpen(false)} />
          </Dialog>
        ),
      )}
    </section>
  );
}
