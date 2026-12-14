import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import {
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import type { Fixture, World } from '../../../../../../packages/contracts/src/types';
import { careerEnded } from '../../../../../../packages/contracts/src/owner';
import {
  fixtureDate,
  fixtureDay,
  nextOwnFixture,
  seasonDayUtc,
} from '../../../../../../packages/engine/src/calendar';
import { FORMATIONS } from '../../../../../../packages/engine/src/formations';
import { leaguePoints } from '../../../../../../packages/engine/src/league-fixtures';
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
import {
  openApprovalInbox,
  openCupSeason,
  openPrimary,
  useNavigation,
} from '../../../shared/routing/state';
import {
  approvalRequests,
  overdueSummary,
  useProgression,
  type ProgressionController,
} from '../../../runtime/progression';
import { useUnfinishedPlayback } from '../../../runtime/matchView';
import { ownerAgenda } from '../lib/ownerAgenda';
import { useLineLaunchers } from '../lib/lineLaunchers';
import { currentCupBriefings } from '../../../shared/routing/competitionNavigation';
import { ClubLink } from '../../../entities/club';
import { EventCenter } from '../../../widgets/event-center';
import { StrategyPanel } from '../../../features/match-prep';
import { Dialog } from '../../../shared/ui/Dialog';
import s from './ClubHub.module.css';
import g from '../../../shared/ui/styles/InvestmentView.module.css';
import { FacilityArt } from '../../../entities/office';
import { InvestmentGallery } from './InvestmentGallery';
import { Card } from '../../../shared/ui/Card';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import { HomeAwayBadge } from '../../../shared/ui/HomeAwayBadge';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';

/** A fixture's scheduled date in the display locale, as NEXT MATCH reads it. */
function fixtureDateText(locale: ReturnType<typeof useTextLocale>, w: World, fixture: Fixture) {
  return (
    locale?.formatters.gameDate(seasonDayUtc(fixture.year, fixtureDay(fixture))) ??
    fixtureDate(w, fixture)
  );
}

/** A fixture's month and day in the shared game-date formatter, for the home line. */
function fixtureDayText(locale: ReturnType<typeof useTextLocale>, w: World, fixture: Fixture) {
  return (
    locale?.formatters.gameDate(seasonDayUtc(fixture.year, fixtureDay(fixture)), {
      month: 'long',
      day: 'numeric',
    }) ?? fixtureDate(w, fixture)
  );
}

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
                <span>{fixtureDateText(locale, w, next)}</span>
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

/** The illustrated route to the board (→WEB-11/116): the whole card opens the office. */
export function OfficeEntrance({ w }: { w: World }) {
  useTextLocale();
  const id = useId();
  const requests = approvalRequests(w);
  const pending = requests.length,
    overdue = overdueSummary(w, requests).overdue;
  return (
    <section
      className={s.office}
      data-home-part="office"
      aria-label={displayMessage('copy.catalog.9a8019d09c')}
    >
      <button
        type="button"
        className={`${g.destination} ${s.officeCard}`}
        aria-labelledby={`${id}-title ${id}-waiting`}
        onClick={() => openPrimary('business')}
      >
        <FacilityArt kind="manager" world={w} className={g.art} />
        <span className={`${g.overlay} ${s.officeOverlay}`}>
          <b id={`${id}-title`}>{richMessage('copy.catalog.9a8019d09c')}</b>
          <span id={`${id}-waiting`} data-testid="office-waiting">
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
        </span>
        <span className={g.enter} aria-hidden="true">
          <PixelIcon name="chevronRight" size={24} />
        </span>
      </button>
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

/**
 * Home's first block (→WEB-11): one line stating the single most urgent owner matter from the
 * shown day's facts, with at most one action. It reads while the clock runs, as the controls'
 * 결재함 does, and states a report only once the clock has stopped on its day (→WEB-97).
 */
/**
 * The line's sentence as laid out on its one row: each run of prose is its own clipped span, so a
 * long sentence gives up its prose and never the club link inside it (→WEB-11/58).
 */
function lineSentence(sentence: ReactNode) {
  const parts = Array.isArray(sentence) ? sentence : [sentence];
  const runs: ReactNode[][] = [];
  for (const part of parts) {
    const prose = !isValidElement(part);
    const last = runs.at(-1);
    if (prose && last && !isValidElement(last[0])) last.push(part);
    else runs.push([part]);
  }
  return runs.map((run, index) =>
    isValidElement(run[0]) ? (
      run[0]
    ) : (
      <span key={`prose-${index}`} className={s.agendaProse}>
        {run}
      </span>
    ),
  );
}

export function OwnerLine({
  w,
  controller,
  onGuide,
  guideOpen = false,
  lineRef,
}: {
  w: World;
  controller: ProgressionController;
  /** Opens the first-session guide the menu opens; offered until the first match (→WEB-16). */
  onGuide?: () => void;
  /** The guide is open, however it was opened: the line's launchers read when it closes. */
  guideOpen?: boolean;
  /** The hub brings the line into view when a stop's card first appears under it. */
  lineRef?: Ref<HTMLElement>;
}) {
  const locale = useTextLocale();
  const shown = useGameState((state) => state.view?.world) ?? w;
  const debut = useGameState(
    (state) => !!state.view?.milestones?.goals.some((goal) => goal.id === 'debut' && goal.done),
  );
  const stopping = useGameState((state) => !!state.clockRunning);
  const running = useProgression(controller, (state) => state.running) || stopping;
  const observing = !!useUnfinishedPlayback();
  const launch = useLineLaunchers(guideOpen);
  if (careerEnded(shown)) return null;
  const agenda = ownerAgenda(shown, { stopped: !running, observing });
  // A club named on the line opens its team sheet as anywhere (→WEB-58); it is not the action.
  const opponent = (id?: string) =>
    id && <ClubLink w={shown} id={id} crest={16} large className={s.agendaClub} />;
  const inbox = (
    <button
      type="button"
      data-ui="primary"
      data-agenda-action
      aria-haspopup="dialog"
      onClick={(event) => {
        const button = event.currentTarget;
        button.focus();
        launch('inbox', button, () => openApprovalInbox(button));
      }}
    >
      <span className={s.agendaLabel}>{richMessage('copy.ApprovalButtons.216a759610')}</span>
    </button>
  );
  const view =
    agenda.kind === 'overdue'
      ? {
          lead: richMessage('copy.ApprovalButtons.12b1f0f7b7', { p0: number(agenda.count) }),
          // The queue heading's terms: the deduction each settled round (→WEB-100, STAFF-48).
          statement: richMessage('home.agenda.overdue', {
            count: number(agenda.count),
            morale: number(agenda.morale),
          }),
          action: inbox,
        }
      : agenda.kind === 'waiting'
        ? {
            lead: richMessage('home.agenda.waiting.lead', { count: number(agenda.count) }),
            // The queue's D-n notation, its days in the reader's digits.
            statement: richMessage('home.agenda.waiting', {
              deadline: (
                <bdi>
                  {displayMessage('home.agenda.waiting.deadline', { days: number(agenda.left) })}
                </bdi>
              ),
            }),
            action: inbox,
          }
        : agenda.kind === 'match-eve'
          ? {
              lead: richMessage('copy.OwnerOfficeView.281583de02'),
              statement: richMessage('home.agenda.matchEve', {
                opponent: opponent(agenda.opponent),
              }),
              // Manual mode reopens the report through 다음 이벤트 (→WEB-83).
              action: agenda.automatic && (
                <button
                  type="button"
                  data-ui="primary"
                  data-agenda-action
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    event.currentTarget.focus();
                    launch('report', event.currentTarget, () => controller.openMatchReport());
                  }}
                >
                  <span className={s.agendaLabel}>{richMessage('home.agenda.openReport')}</span>
                </button>
              ),
            }
          : agenda.kind === 'window'
            ? {
                lead: richMessage('home.agenda.window.lead'),
                // Answered on its own event card, right under the line.
                statement: richMessage('home.agenda.window', { window: agenda.title }),
                action: undefined,
              }
            : {
                lead: richMessage('home.agenda.clear.lead'),
                statement: agenda.fixture
                  ? richMessage('home.agenda.clear', {
                      // The HUD shows the year: the line names month and day only.
                      date: fixtureDayText(locale, shown, agenda.fixture),
                      opponent: opponent(agenda.opponent),
                    })
                  : richMessage('home.agenda.clear.noFixture'),
                note: agenda.automatic && richMessage('delegation.automatic.manualOnly'),
                action: undefined,
              };
  // One structure for every case and control set, so the line keeps its declared height (→WEB-11).
  return (
    <section
      ref={lineRef}
      className={s.agenda}
      data-surface="inset"
      data-home-part="agenda"
      data-agenda={agenda.kind}
      data-tone={agenda.kind === 'overdue' ? 'warn' : undefined}
      aria-label={displayMessage('home.agenda.label')}
    >
      <div className={s.agendaBody}>
        <b className={s.agendaLead}>{view.lead}</b>
        <p className={s.agendaText}>
          <span className={s.agendaStatement}>{lineSentence(view.statement)}</span>
        </p>
        {/* The mode's rule has its own reserved row; manual mode leaves it blank. */}
        <p className={s.agendaNote}>{'note' in view && view.note}</p>
        <div className={s.agendaActions}>
          {view.action}
          {onGuide && !debut && (
            <button
              type="button"
              data-ui="secondary"
              data-agenda-guide
              aria-haspopup="dialog"
              aria-label={displayMessage('shell.guide')}
              onClick={(event) => {
                event.currentTarget.focus();
                launch('guide', event.currentTarget, onGuide);
              }}
            >
              <span className={s.agendaLabel}>{richMessage('home.agenda.guide')}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function ClubHub({
  w,
  client,
  controller,
  onGuide,
  guideOpen,
  shown = true,
}: {
  w: World;
  client: GameClient;
  /** The clock the line reads and reopens a report through. */
  controller: ProgressionController;
  /** Opens the same guide as the menu (→WEB-16). */
  onGuide?: () => void;
  /** The guide is open: the line returns its focus when the offer left meanwhile. */
  guideOpen?: boolean;
  /**
   * Whether home is on screen with its scroll restored: the shell keeps it mounted behind other
   * pages and restores its scroll after showing it, so a reveal waits for this.
   */
  shown?: boolean;
}) {
  useTextLocale();
  // Home stays mounted while hidden: only leaving it matters, not moves between other pages.
  const away = useNavigation((state) => state.page !== 'dashboard');
  const [preparing, setPreparing] = useState(false);
  const [cupsOpen, setCupsOpen] = useState(false);
  // A stop's card lands under the line wherever home was scrolled: bring the line, and the card
  // right below it, into view once (→WEB-11/42).
  const line = useRef<HTMLElement>(null);
  const reveal = useCallback(() => line.current?.scrollIntoView({ block: 'nearest' }), []);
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
      <OwnerLine
        w={w}
        controller={controller}
        onGuide={onGuide}
        guideOpen={guideOpen}
        lineRef={line}
      />
      {/* An observation's inline card and its action follow the line (→WEB-11/42). */}
      <div className={s.agendaEvent}>
        {localizeValue(
          !away && (
            <EventCenter
              client={client}
              controller={controller}
              part="card"
              onShown={shown ? reveal : undefined}
            />
          ),
        )}
      </div>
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
