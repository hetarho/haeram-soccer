import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useEffect } from 'react';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { OfficeRead } from '../../../runtime/officeRead';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import {
  STAFF_INFO,
  STAFF_ROLES,
  staffMember,
} from '../../../../../../packages/engine/src/staff-info';
import type { ClientState, GameClient } from '../../../runtime/client';
import { gameActionsBlocked, useGameState } from '../../../runtime/store';
import { Card } from '../../../shared/ui/Card';
import { FacilityArt } from '../../../entities/office';
import { DeskStats } from '../../../entities/office';
import { Money } from '../../../shared/ui/Money';
import { useAddressTab } from '../../../shared/ui/PageTabs';
import { OPERATIONS_VIEWS, operationsAddress } from '../../../shared/routing/clubSections';
import {
  INVESTMENT_AREAS,
  INVESTMENT_PAGES,
  type InvestmentArea,
} from '../../../shared/routing/investmentAreas';
import { openStaff, useControlRequest, useFacilityRequest } from '../../../shared/routing/state';
import { BusinessWorkbench, FinanceLedger } from './BusinessWorkbench';
import { AREA_FACILITY, FacilityStage } from './FacilityWork';
import { InvestmentTotals } from './InvestmentTotals';
import { StrategyBoard, StrategyFacts } from './StrategyBoard';
import { TaskReturn } from './TaskReturn';
import { YouthCoach } from './YouthCoach';
import { AREA_DELEGATIONS, ClubBudget, DelegationNote, OfficeLink } from '../../../entities/office';
import { RunningDimmer } from '../../../shared/ui/RunningDimmer';
import { FixtureKitSelector } from '../../../features/match-prep';
import s from '../../../shared/ui/styles/InvestmentView.module.css';

function Amount({ w, value }: { w: World; value: string | bigint }) {
  useTextLocale();
  return <Money value={value} code={clubOf(w).country} year={w.year} />;
}

function CoachingInvestment({ w, office }: { w: World; office: OfficeRead }) {
  useTextLocale();
  const count = STAFF_ROLES.filter((post) => staffMember(w, post)).length;
  return (
    <>
      <Card
        surface="sheet"
        title={displayMessage('copy.InvestmentView.3c901b69a8', {
          p0: count,
          p1: STAFF_ROLES.length,
        })}
        className={s.panel}
      >
        <DeskStats
          label={displayMessage('copy.InvestmentView.b72edcb499')}
          stats={[
            {
              label: sourceMessage('copy.InvestmentTotals.5bbadf590b'),
              value: <Amount w={w} value={office.costs.staffWages} />,
            },
            {
              label: sourceMessage('team.vacant'),
              value: sourceMessage('copy.ClubOperations.df32dea4ca', {
                p0: STAFF_ROLES.length - count,
              }),
            },
          ]}
        />
        <dl className={s.staff}>
          {localizeValue(
            STAFF_ROLES.map((post) => {
              const member = staffMember(w, post);
              return (
                <div key={post}>
                  <dt>
                    <button type="button" data-ui="link" onClick={() => openStaff(post)}>
                      {localizeValue(STAFF_INFO[post].label)}
                    </button>
                  </dt>
                  <dd>
                    {localizeValue(
                      member ? (
                        <>
                          {member.name}{' '}
                          <small>
                            {richMessage('copy.InvestmentView.7071838530', {
                              p0: localizeValue(member.ability),
                            })}
                          </small>
                        </>
                      ) : (
                        sourceMessage('team.vacant')
                      ),
                    )}
                  </dd>
                </div>
              );
            }),
          )}
        </dl>
      </Card>
    </>
  );
}

function InvestmentDetails({
  area,
  state,
  client,
}: {
  area: InvestmentArea;
  state: ClientState;
  client: GameClient;
}) {
  useTextLocale();
  const w = state.view!.world;
  const blocked = useGameState(gameActionsBlocked);
  const office = useOfficeRead(w);
  if (area === 'finance') {
    return (
      <section aria-label={displayMessage('copy.BusinessWorkbench.0bfdd0eaa8')}>
        <ClubBudget
          w={w}
          titled={false}
          currentActions={<FinanceLedger state={state} />}
          strategyFacts={<StrategyFacts w={w} area={area} linked />}
          currentDetails={
            <details className={s.financeDetails}>
              <summary>{richMessage('office.strategy.effects')}</summary>
              <InvestmentTotals w={w} area={area} />
            </details>
          }
        />
      </section>
    );
  }
  const facility = AREA_FACILITY[area];
  return (
    <>
      {office && (
        <>
          {AREA_DELEGATIONS[area].map((key) => (
            <DelegationNote key={key} w={w} responsibility={key} />
          ))}
          {area === 'youth' && <YouthCoach w={w} office={office} />}
        </>
      )}
      {/* The stage and any work read from the world alone; they are built on the board (→WEB-14). */}
      {facility && <FacilityStage w={w} part={facility} />}
      {office ? (
        area === 'coaches' && <CoachingInvestment w={w} office={office} />
      ) : (
        <RunningDimmer>
          {!state.clockRunning && (
            <p role="status">{richMessage('copy.InvestmentView.d6008342de')}</p>
          )}
        </RunningDimmer>
      )}
      {localizeValue(
        area === 'identity' && (
          <>
            <BusinessWorkbench state={state} client={client} part="identity" />
            <Card
              surface="sheet"
              title={displayMessage('copy.InvestmentView.33dc0d2f31')}
              className={s.panel}
            >
              <FixtureKitSelector client={client} blocked={blocked} />
            </Card>
          </>
        ),
      )}
    </>
  );
}

export function InvestmentView({ state, client }: { state: ClientState; client: GameClient }) {
  useTextLocale();
  const w = state.view!.world;
  const [view] = useAddressTab('view', OPERATIONS_VIEWS, 'investment', {
    world: w.id,
    key: 'club-operations',
    path: '/club-operations',
    keepFirst: true,
  });
  const [area] = useAddressTab('area', INVESTMENT_PAGES, 'overview', {
    world: w.id,
    key: 'investment-area',
    path: operationsAddress('investment'),
  });
  const selected = INVESTMENT_AREAS.find((item) => item.id === area);
  const request = useFacilityRequest((store) => store.request);
  const control = useControlRequest((store) => store.request);
  const ready = !!useOfficeRead(w);
  useEffect(() => {
    const id = control ?? (request ? `investment-facility-${request}` : undefined);
    if (!id || !selected || !ready) return;
    const frame = requestAnimationFrame(() => {
      if (control) useControlRequest.getState().take();
      if (request) useFacilityRequest.getState().take();
      const element = document.getElementById(id);
      if (!element) return;
      element.tabIndex = -1;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [control, request, selected, ready]);
  // A detour from another task (a facility opened from its people page) names its way back (→WEB-74).
  if (view !== 'investment')
    return (
      <div className={s.page}>
        <TaskReturn />
        <BusinessWorkbench state={state} client={client} part={view} />
      </div>
    );
  return (
    <section
      className={s.page}
      aria-label={localizeValue(
        selected
          ? sourceMessage('copy.InvestmentView.3c4ac6460f', { p0: selected.title })
          : sourceMessage('copy.catalog.9a8019d09c'),
      )}
    >
      <TaskReturn />
      {localizeValue(
        selected ? (
          <>
            <header className={s.title}>
              <div>
                <h2>{localizeValue(selected.title)}</h2>
                <p>{localizeValue(selected.description)}</p>
              </div>
              {/* The page reads; its settings change on the board's group (→WEB-14/116). */}
              {selected.id !== 'identity' && <OfficeLink group={selected.id} world={w.id} />}
            </header>
            {selected.id !== 'finance' && (
              <>
                <InvestmentTotals w={w} area={selected.id} />
                <StrategyFacts w={w} area={selected.id} linked />
              </>
            )}
            {localizeValue(
              selected.id !== 'finance' &&
                selected.id !== 'firstTeam' &&
                selected.id !== 'youth' &&
                selected.id !== 'stadium' && (
                  <div className={s.hero}>
                    <FacilityArt kind={selected.art} world={w} className={s.art} eager />
                    <div className={s.overlay}>
                      <b>{localizeValue(selected.title)}</b>
                    </div>
                  </div>
                ),
            )}
            <div className={s.details} key={`${w.id}:${selected.id}`}>
              <InvestmentDetails area={selected.id} state={state} client={client} />
            </div>
          </>
        ) : (
          <StrategyBoard key={w.id} w={w} client={client} />
        ),
      )}
    </section>
  );
}
