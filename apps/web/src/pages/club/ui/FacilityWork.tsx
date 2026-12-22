import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useId, useState } from 'react';
import type { FacilityPart, World } from '../../../../../../packages/contracts/src/types';
import {
  ACADEMY_FACILITY,
  FACILITY_PART_LABEL,
  TRAINING_GROUND,
  STADIUM_STEPS,
  facilityWork,
  partLevel,
  partTop,
} from '../../../../../../packages/engine/src/facilities';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import type { OfficeRead } from '../../../runtime/officeRead';
import type { GameClient } from '../../../runtime/client';
import { Card } from '../../../shared/ui/Card';
import { Dialog } from '../../../shared/ui/Dialog';
import { Money } from '../../../shared/ui/Money';
import { number } from '../../../presentation/format';
import type { InvestmentArea } from '../../../shared/routing/investmentAreas';
import { FacilityArt, useClubSettingAction } from '../../../entities/office';
import s from '../../../shared/ui/styles/InvestmentView.module.css';

/**
 * The facility each area's page reads and its strategy board group builds (→ECON-32, WEB-14/116):
 * 1군 the training ground, 유소년 the academy facilities, 경기장 the stadium.
 */
export const AREA_FACILITY: Partial<Record<InvestmentArea, FacilityPart>> = {
  firstTeam: 'training',
  youth: 'academy',
  stadium: 'stadium',
};

function Amount({ w, value }: { w: World; value: string | bigint }) {
  useTextLocale();
  return <Money value={value} code={clubOf(w).country} year={w.year} plain />;
}

function WorkFinances({
  w,
  cost,
  cashBefore,
  cashAfter,
}: {
  w: World;
  cost: string;
  cashBefore: string;
  cashAfter: string;
}) {
  useTextLocale();
  return (
    <dl className={s.upgradeFinances}>
      <div>
        <dt>{richMessage('copy.InvestmentView.8195d755b6')}</dt>
        <dd>
          <b>
            <Amount w={w} value={cost} />
          </b>
        </dd>
      </div>
      <div>
        <dt>{richMessage('copy.InvestmentView.5f3f7a7be9')}</dt>
        <dd className={s.balanceChange}>
          <span className={s.previousMoney}>
            <Amount w={w} value={cashBefore} />
          </span>
          <span aria-hidden="true">→</span>
          <b>
            <Amount w={w} value={cashAfter} />
          </b>
        </dd>
      </div>
    </dl>
  );
}

function facilityEffect(part: FacilityPart, level: number) {
  if (part === 'stadium')
    return sourceMessage('copy.ClubOperations.e718a2e7a8', {
      p0: number(STADIUM_STEPS[level].capacity),
    });
  if (part === 'training') {
    const terms = TRAINING_GROUND[level];
    return sourceMessage('copy.FacilityParts.22f747ccff', {
      p0: terms.growth,
      p1: terms.recoveryBonus,
      p2: terms.goodwill,
    });
  }
  const effect = ACADEMY_FACILITY[level];
  return sourceMessage('copy.InvestmentView.87c8b2640a', {
    p0: effect.intake,
    p1: effect.potential,
    p2: effect.growth,
  });
}

function facilityBenefits(
  part: FacilityPart,
  level: number,
): readonly (readonly [string, string])[] {
  if (part === 'training') {
    const terms = TRAINING_GROUND[level];
    return [
      [sourceMessage('copy.InvestmentTotals.f5d5d839bb'), `×${terms.growth}`],
      [sourceMessage('copy.InvestmentTotals.2aa2ff71ea'), `+${terms.recoveryBonus}`],
      [sourceMessage('copy.InvestmentTotals.4d46fe50b9'), `+${terms.goodwill}%`],
    ];
  }
  if (part === 'academy') {
    const terms = ACADEMY_FACILITY[level];
    return [
      [sourceMessage('copy.InvestmentTotals.f695772131'), `×${terms.growth}`],
      [
        sourceMessage('copy.InvestmentView.45b26f37cf'),
        sourceMessage('copy.InvestmentView.81485f02e2', { p0: terms.intake }),
      ],
      [sourceMessage('copy.ClubSettingControl.8b55b3cb94'), `+${terms.potential}`],
    ];
  }
  return [
    [
      sourceMessage('copy.InvestmentView.57d5273aac'),
      sourceMessage('copy.ClubOperations.e718a2e7a8', {
        p0: number(STADIUM_STEPS[level].capacity),
      }),
    ],
  ];
}

function facilityUpgradeTitle(part: FacilityPart, expansion: boolean) {
  if (part === 'stadium')
    return expansion
      ? sourceMessage('copy.InvestmentView.6a917c7c3d')
      : sourceMessage('copy.InvestmentView.b9b72199fd');
  return sourceMessage('copy.InvestmentView.9ac1f3f25a', { p0: FACILITY_PART_LABEL[part] });
}

function FacilitySnapshot({
  w,
  part,
  level,
  maintenance,
  future = false,
}: {
  w: World;
  part: FacilityPart;
  level: number;
  maintenance: string;
  future?: boolean;
}) {
  useTextLocale();
  const scene = {
    ...w,
    ...(part === 'training'
      ? { trainingGround: level }
      : part === 'academy'
        ? { academyFacility: level }
        : { stadium: level }),
  };
  return (
    <Card
      surface="detail"
      title={localizeValue(
        future
          ? sourceMessage('copy.InvestmentView.5c31b4aa99')
          : sourceMessage('copy.InvestmentView.72d2bae2a7'),
      )}
      className={s.facilitySnapshot}
      data-future={future || undefined}
      aria-label={localizeValue(
        `${future ? sourceMessage('copy.InvestmentView.5c31b4aa99') : sourceMessage('copy.InvestmentView.72d2bae2a7')} ${FACILITY_PART_LABEL[part]}`,
      )}
    >
      <div className={s.compareScene}>
        <FacilityArt
          kind={part}
          world={scene}
          view={part === 'stadium' ? 'exterior' : undefined}
          className={s.art}
          eager
        />
        <div className={s.overlay}>
          {localizeValue(
            part === 'stadium' && <small>{localizeValue(STADIUM_STEPS[level].name)}</small>,
          )}
          <b>{richMessage('copy.InvestmentView.5186c5563f', { p0: level, p1: partTop(part) })}</b>
        </div>
      </div>
      <dl className={s.benefitFacts}>
        {localizeValue(
          facilityBenefits(part, level).map(([label, value]) => (
            <div key={label}>
              <dt>{localizeValue(label)}</dt>
              <dd>{localizeValue(value)}</dd>
            </div>
          )),
        )}
      </dl>
      <div className={s.maintenance}>
        <span>{richMessage('copy.InvestmentTotals.7993f638ba')}</span>
        <b>
          <Amount w={w} value={maintenance} />
        </b>
      </div>
    </Card>
  );
}

/** A work under way on a part: its target stage, the days left and what it brings. */
function WorkUnderWay({ w, part, statusId }: { w: World; part: FacilityPart; statusId: string }) {
  useTextLocale();
  const running = facilityWork(w, part)!;
  return (
    <div className={s.selection} data-surface="inset" role="status">
      <b id={statusId}>
        {richMessage('copy.InvestmentView.5619d2ed25', { p0: running.to, p1: running.left })}
      </b>
      <progress
        max={running.days}
        value={running.days - running.left}
        aria-label={displayMessage('copy.InvestmentView.4cf5e9130e', {
          p0: FACILITY_PART_LABEL[part],
        })}
      />
      <p>
        {richMessage('copy.InvestmentView.8962810e09', { p0: facilityEffect(part, running.to) })}
      </p>
    </div>
  );
}

/**
 * A facility as its area's page reads it (→WEB-14): its art and completed stage, any work under
 * way and the top stage reached. Construction and its continuation are set on the board.
 */
export function FacilityStage({ w, part }: { w: World; part: FacilityPart }) {
  useTextLocale();
  const level = partLevel(w, part);
  const top = partTop(part);
  const statusId = useId();
  return (
    <Card
      surface="sheet"
      title={localizeValue(FACILITY_PART_LABEL[part])}
      meta={sourceMessage('copy.InvestmentView.f6ce82d21d')}
      className={s.panel}
      id={`investment-facility-${part}`}
      data-facility={part}
    >
      <div className={s.facilityScene}>
        <FacilityArt
          kind={part}
          world={w}
          view={part === 'stadium' ? 'exterior' : undefined}
          className={s.art}
          eager
        />
        <div className={`${s.overlay} ${s.facilityCaption}`}>
          <b>{richMessage('copy.InvestmentView.5186c5563f', { p0: level, p1: top })}</b>
          <p>{localizeValue(facilityEffect(part, level))}</p>
        </div>
      </div>
      {facilityWork(w, part) ? (
        <WorkUnderWay w={w} part={part} statusId={statusId} />
      ) : (
        level >= top && <p className={s.note}>{richMessage('copy.InvestmentView.c36d1bbda5')}</p>
      )}
    </Card>
  );
}

/** A facility's stage on its strategy board topic card: the completed stage or the work under way. */
export function FacilityCardValue({ w, part }: { w: World; part: FacilityPart }) {
  useTextLocale();
  const running = facilityWork(w, part);
  return (
    <span className={s.topicValue} data-facility-stage={part}>
      <small>{localizeValue(FACILITY_PART_LABEL[part])}</small>
      <b>
        {running
          ? displayMessage('copy.InvestmentView.5619d2ed25', { p0: running.to, p1: running.left })
          : displayMessage('copy.InvestmentView.5186c5563f', {
              p0: partLevel(w, part),
              p1: partTop(part),
            })}
      </b>
    </span>
  );
}

/**
 * A facility's construction on the strategy board (→WEB-116, ECON-32/43): the next step's quote
 * and start, and whether its completion starts the next stage by itself.
 */
export function FacilityUpgrade({
  w,
  client,
  part,
  office,
}: {
  w: World;
  client: GameClient;
  part: FacilityPart;
  office: OfficeRead;
}) {
  useTextLocale();
  const level = partLevel(w, part);
  const preview = office.facilities[part];
  const running = facilityWork(w, part);
  const next = preview.next;
  const top = partTop(part);
  const atTop = level >= top;
  const continuation = atTop ? undefined : w.facilityAutoUpgrade?.[part];
  const statusId = useId();
  const action = useClubSettingAction(client);
  const [quote, setQuote] = useState<{
    from: number;
    to: number;
    cost: string;
    days: number;
    maintenanceBefore: string;
    maintenanceAfter: string;
    cashBefore: string;
    cashAfter: string;
    capacityDuring: number;
    expansion: boolean;
  }>();
  const label = FACILITY_PART_LABEL[part];
  return (
    <Card
      surface="sheet"
      title={localizeValue(label)}
      meta={sourceMessage('copy.InvestmentView.f6ce82d21d')}
      className={s.panel}
      aria-label={localizeValue(label)}
      data-control={`facility:${part}`}
    >
      {localizeValue(
        running ? (
          <WorkUnderWay w={w} part={part} statusId={statusId} />
        ) : (
          <>
            <div className={s.selection} data-surface="inset">
              <b>{richMessage('copy.InvestmentView.5186c5563f', { p0: level, p1: top })}</b>
              <p>{localizeValue(facilityEffect(part, level))}</p>
            </div>
            {next ? (
              <div className={s.facilityAction}>
                <button
                  type="button"
                  data-ui="primary"
                  disabled={action.blocked || !preview.affordable || !preview.eligible}
                  onClick={() =>
                    setQuote({
                      from: level,
                      to: next.to,
                      cost: next.cost,
                      days: next.days,
                      maintenanceBefore: preview.partMaintenanceBefore,
                      maintenanceAfter: preview.partMaintenanceAfter,
                      cashBefore: w.cash,
                      cashAfter: preview.cashAfter,
                      capacityDuring: preview.capacityDuring,
                      expansion: next.kind === 'expansion',
                    })
                  }
                >
                  {localizeValue(
                    part === 'stadium'
                      ? sourceMessage('copy.InvestmentView.50ab8a9c19', {
                          p0: facilityUpgradeTitle(part, next.kind === 'expansion'),
                        })
                      : sourceMessage('copy.InvestmentView.89e6fab330', { p0: label, p1: next.to }),
                  )}
                </button>
                {localizeValue(
                  !preview.affordable && (
                    <>
                      <p className={s.note}>{richMessage('copy.InvestmentView.59cd37be3b')}</p>
                      <WorkFinances
                        w={w}
                        cost={next.cost}
                        cashBefore={w.cash}
                        cashAfter={preview.cashAfter}
                      />
                    </>
                  ),
                )}
              </div>
            ) : (
              <p className={s.note} id={atTop ? statusId : undefined}>
                {richMessage('copy.InvestmentView.c36d1bbda5')}
              </p>
            )}
          </>
        ),
      )}
      <label className={s.facilityAuto}>
        <input
          type="checkbox"
          checked={continuation !== undefined}
          disabled={action.blocked || atTop}
          aria-describedby={running || atTop || continuation ? statusId : undefined}
          onChange={(event) => {
            const enabled = event.currentTarget.checked;
            void action.apply(
              { type: 'facility-auto-upgrade', part, enabled },
              sourceMessage(enabled ? 'facility.auto.enabled' : 'facility.auto.disabled', {
                part: label,
              }),
            );
          }}
        />
        <span>
          {part === 'stadium'
            ? richMessage('facility.auto.stadiumLabel')
            : richMessage('facility.auto.label', { part: label })}
        </span>
      </label>
      {continuation && !running && (
        <p className={s.note} id={statusId} role="status">
          {richMessage(
            continuation === 'awaiting-funds'
              ? 'facility.auto.awaitingFunds'
              : 'facility.auto.manualStart',
          )}
        </p>
      )}
      {localizeValue(action.error && !quote && <p role="alert">{localizeValue(action.error)}</p>)}
      {localizeValue(
        quote && (
          <Dialog
            label={displayMessage('copy.InvestmentView.8383739d64', {
              p0: facilityUpgradeTitle(part, quote.expansion),
              p1: quote.days,
            })}
            wide
            onClose={() => {
              if (!action.busy) setQuote(undefined);
            }}
            summary={
              <WorkFinances
                w={w}
                cost={quote.cost}
                cashBefore={quote.cashBefore}
                cashAfter={quote.cashAfter}
              />
            }
            actions={
              <div className={s.dialogActions}>
                <button type="button" disabled={action.busy} onClick={() => setQuote(undefined)}>
                  {richMessage('common.cancel')}
                </button>
                <button
                  type="button"
                  data-ui="primary"
                  disabled={action.blocked}
                  onClick={async () => {
                    if (
                      await action.apply(
                        { type: 'facility-upgrade', part, from: quote.from, cost: quote.cost },
                        sourceMessage('copy.InvestmentView.05b58d46d5'),
                      )
                    )
                      setQuote(undefined);
                  }}
                >
                  {localizeValue(
                    action.busy
                      ? sourceMessage('copy.InvestmentView.b3e37d48d2')
                      : sourceMessage('copy.InvestmentView.625fb343b0'),
                  )}
                </button>
              </div>
            }
          >
            <div className={s.upgradeComparison}>
              <FacilitySnapshot
                w={w}
                part={part}
                level={quote.from}
                maintenance={quote.maintenanceBefore}
              />
              <span className={s.comparisonArrow} aria-hidden="true">
                →
              </span>
              <FacilitySnapshot
                w={w}
                part={part}
                level={quote.to}
                maintenance={quote.maintenanceAfter}
                future
              />
            </div>
            <div className={s.upgradeNotes}>
              {localizeValue(
                quote.expansion && (
                  <p>
                    {richMessage('copy.InvestmentView.a52fe9a32c', {
                      p0: number(quote.capacityDuring),
                    })}
                  </p>
                ),
              )}
              <p>{richMessage('copy.InvestmentView.f393fd1495')}</p>
              {localizeValue(
                part === 'training' && <p>{richMessage('copy.InvestmentView.bba1582516')}</p>,
              )}
            </div>
            {localizeValue(action.error && <p role="alert">{localizeValue(action.error)}</p>)}
          </Dialog>
        ),
      )}
    </Card>
  );
}
