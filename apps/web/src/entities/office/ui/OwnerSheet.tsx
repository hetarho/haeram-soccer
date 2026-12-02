import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useEffect, useId, useRef, useState } from 'react';
import type { DividendShare } from '../../../../../../packages/contracts/src/owner';
import type { Command, World } from '../../../../../../packages/contracts/src/types';
import {
  FAN_MOOD,
  FFP,
  OWNER_BUSINESS,
  OWNER_SETTLEMENTS,
} from '../../../../../../packages/engine/src/owner-config';
import type { GameClient } from '../../../runtime/client';
import { useGameState } from '../../../runtime/store';
import { Card } from '../../../shared/ui/Card';
import { Money } from '../../../shared/ui/Money';
import { SeasonStepper } from '../../../shared/ui/SeasonStepper';
import { useOfficeRead } from '../../../shared/lib/useOfficeRead';
import { compactMoney, percent, seasonName } from '../../../presentation/format';
import {
  DIVIDEND_DIAL,
  dividendOutlook,
  ffpRoom,
  injectionLimit,
  injectionOutlook,
  lastDividend,
  moodChange,
  ownerIdentity,
  ownerLock,
  ownerStatuses,
  ownerSeasonRows,
  ownMoney,
  settlementsLeft,
  stakeExpectation,
  stakeOutlook,
  type OwnerSeasonRow,
} from '../lib/ownerFigures';
import s from '../../../shared/ui/styles/OwnerSheet.module.css';
import { OfficeLink } from './OfficeLink';

const NO_FLOWS = { business: '0', living: '0', injected: '0', dividend: '0' };
/** A change's tone by sign (→DESIGN-SYSTEM: a rise in red, a fall in blue). */
const tone = (value: bigint | number) => (value > 0 ? s.up : value < 0 ? s.down : undefined);
const odds = (chance: number) => percent(chance * 100, 100);

export interface OwnerSheetBodyProps {
  w: World;
  /** Why the controls are locked (→WEB-97); drafts and previews stay open while they are. */
  lock?: string;
  /** A command in flight. */
  sending: boolean;
  /** The last command's outcome or refusal. */
  message: string;
  onCommand(command: Command, success: string): Promise<boolean>;
}

/** The FFP room left for injections, when the cap applies (→OWNER-10). */
function FfpRoom({ w }: { w: World }) {
  useTextLocale();
  const ffp = ffpRoom(w);
  if (!ffp) return null;
  return (
    <p className={s.note} data-testid="owner-ffp">
      {richMessage('copy.OwnerSheet.b6382bb843', {
        p0: <b>{localizeValue(ownMoney(w, ffp.left))}</b>,
        p1: seasonName(ffp.from),
        p2: FFP.window,
        p3: (ffp.euros / 1_000_000).toFixed(0),
        p4: ownMoney(w, ffp.cap),
        p5: ' ',
        p6: ownMoney(w, ffp.used),
      })}
    </p>
  );
}

/** Why nothing can go in now: the FFP room used up, or no fortune above zero. */
function noInjection(w: World) {
  const ffp = ffpRoom(w);
  return ffp && BigInt(ffp.left) <= 0n
    ? sourceMessage('copy.OwnerSheet.903a277fe8')
    : sourceMessage('copy.OwnerSheet.fd69e56359');
}

/**
 * 내 자산 in the HUD's money dialog (→WEB-114): the owner's money, where it goes and its seasons,
 * then the applied stake and dividend and the injection room. It only reads; its one action opens
 * the board's owner group, where all three are set.
 */
export function OwnerSheetBody({ w, onOpenStrategy }: { w: World; onOpenStrategy?: () => void }) {
  useTextLocale();
  const owner = w.owner!;
  const id = useId();
  const identity = ownerIdentity(owner);
  const office = useOfficeRead(w);
  const statuses = ownerStatuses(w);
  const own = w.clubs.find((club) => club.id === w.playerClub)!;
  const money = (value: string) => <Money value={value} code={own.country} year={w.year} />;

  const business = stakeOutlook(w, owner.stake);
  const limit = injectionLimit(w);
  const fortune = BigInt(owner.fortune);
  const left = settlementsLeft(w),
    expected = BigInt(stakeExpectation(business.chance, business.amount, left)),
    rows = ownerSeasonRows(w, office?.ownerFlows ?? NO_FLOWS),
    now = rows.at(-1)!;
  return (
    <div className={s.sheet} data-testid="owner-sheet">
      <Card
        as="section"
        surface="ticket"
        aria-label={displayMessage('owner.money.title')}
        meta={[identity.tier, ...identity.traits].join(' · ')}
      >
        <p className={s.fortune}>
          <small>{richMessage('owner.money.title')}</small>
          <b
            className={`${s.businessAmount} ${fortune < 0n ? s.negative : ''}`}
            data-testid="owner-fortune"
          >
            {localizeValue(money(owner.fortune))}
          </b>
        </p>
        {localizeValue(
          statuses.map((status) => (
            <p key={status.id} className={s.crisis} role="status">
              <b>{localizeValue(status.title)}</b> {localizeValue(status.detail)}
            </p>
          )),
        )}
        <p className={s.note}>
          {richMessage('owner.money.next', {
            date: business.next.date.replace(/^\d+년 /, ''),
            days: business.next.days,
            left,
          })}
        </p>
      </Card>

      <section className={s.section} aria-labelledby={`${id}-flows`}>
        <h3 id={`${id}-flows`}>{richMessage('owner.flows.title')}</h3>
        <p className={s.note}>{richMessage('owner.flows.lead')}</p>
        <div className={s.flows}>
          <Card
            as="article"
            surface="detail"
            meta={displayMessage('owner.flows.business')}
            title={localizeValue(
              ownMoney(w, fortune > 0n ? (fortune * BigInt(owner.stake)) / 100n : 0n),
            )}
          >
            <p>
              {richMessage('owner.flows.businessBody', {
                stake: owner.stake,
                chance: odds(business.chance),
                swing: ownMoney(w, business.amount),
              })}
            </p>
            <p className={tone(expected)}>
              {richMessage('owner.flows.businessExpect', {
                left,
                amount: `${expected > 0n ? '+' : expected < 0n ? '−' : ''}${ownMoney(w, expected < 0n ? -expected : expected)}`,
              })}
            </p>
          </Card>
          <Card
            as="article"
            surface="detail"
            meta={displayMessage('owner.flows.living')}
            title={localizeValue(ownMoney(w, business.living))}
          >
            <p>{richMessage('owner.flows.livingBody', { spent: ownMoney(w, now.living) })}</p>
          </Card>
          <Card
            as="article"
            surface="detail"
            meta={displayMessage('owner.flows.club')}
            title={localizeValue(ownMoney(w, now.injected))}
          >
            <p>
              {richMessage('owner.flows.clubBody', {
                share: owner.dividendShare,
                received: ownMoney(w, now.dividend),
              })}
            </p>
          </Card>
        </div>
      </section>

      <OwnerHistory w={w} rows={rows} />

      <section className={s.section} aria-labelledby={`${id}-move`} data-testid="owner-applied">
        <h3 id={`${id}-move`}>{richMessage('owner.move.title')}</h3>
        <dl className={s.facts}>
          <div>
            <dt>{richMessage('copy.influences.db4838080d')}</dt>
            <dd>{localizeValue(percent(owner.stake, 100))}</dd>
          </div>
          <div>
            <dt>{richMessage('copy.influences.9ecab69458')}</dt>
            <dd>{localizeValue(percent(owner.dividendShare, 100))}</dd>
          </div>
          <div>
            <dt>{richMessage('copy.OwnerEras.64a6c964ab')}</dt>
            <dd>
              {localizeValue(
                BigInt(limit.max) > 0n
                  ? sourceMessage('copy.OwnerSheet.16175e8ef5', { p0: ownMoney(w, limit.max) })
                  : noInjection(w),
              )}
            </dd>
          </div>
        </dl>
        <FfpRoom w={w} />
        <div className={s.actions}>
          <OfficeLink group="owner" world={w.id} onOpen={onOpenStrategy} />
        </div>
      </section>
    </div>
  );
}

function OwnerFeedback({ lock, message }: Pick<OwnerSheetBodyProps, 'lock' | 'message'>) {
  useTextLocale();
  return (
    <>
      {localizeValue(
        lock && (
          <p className={s.lock} role="status" data-testid="owner-lock">
            {localizeValue(lock)}
          </p>
        ),
      )}
      <p className={s.message} aria-live="polite" data-testid="owner-message">
        {localizeValue(message)}
      </p>
    </>
  );
}

/**
 * 자금 투입 on the board's owner group (→OWNER-9/10, WEB-116): a draft share of what the fortune can
 * put in, its effect on both purses and 팬 민심, and the FFP room; the draft previews while locked.
 * The group's lock reason and last result read under its button, the group's first, so a phone
 * shows why 넣기 is disabled.
 */
function OwnerInjection({ w, lock, sending, message, onCommand }: OwnerSheetBodyProps) {
  useTextLocale();
  const owner = w.owner!;
  const id = useId();
  const [injectionPercent, setInjectionPercent] = useState(0);
  const limit = injectionLimit(w);
  const injection = ((BigInt(limit.max) * BigInt(injectionPercent)) / 100n).toString();
  const chosen = BigInt(injection) > 0n ? injection : undefined;
  const put = chosen === undefined ? undefined : injectionOutlook(w, chosen);
  const disabled = !!lock || sending;
  return (
    <section
      className={s.section}
      data-surface="sheet"
      data-control="inject"
      aria-labelledby={`${id}-inject`}
    >
      <h3 id={`${id}-inject`} className={s.anchor}>
        {richMessage('copy.OwnerSheet.3defbad5e4', {
          p0: (
            <span>{richMessage('copy.OwnerSheet.16175e8ef5', { p0: ownMoney(w, limit.max) })}</span>
          ),
        })}
      </h3>
      <FfpRoom w={w} />
      {localizeValue(
        BigInt(limit.max) > 0n ? (
          <>
            <label className={s.slider}>
              <span>
                {richMessage('copy.OwnerSheet.afcd2e5f12', {
                  p0: <b>{localizeValue(ownMoney(w, injection))}</b>,
                  p1: injectionPercent,
                })}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={injectionPercent}
                aria-label={displayMessage('copy.OwnerSheet.b7000c2d83')}
                aria-valuetext={displayMessage('copy.OwnerSheet.556357ca07', {
                  p0: ownMoney(w, injection),
                  p1: injectionPercent,
                })}
                disabled={sending}
                onChange={(event) => setInjectionPercent(Number(event.currentTarget.value))}
              />
              <span className={s.sliderScale} aria-hidden="true">
                <span>{localizeValue(ownMoney(w, '0'))}</span>
                <span>{localizeValue(ownMoney(w, limit.max))}</span>
              </span>
            </label>
            {localizeValue(
              put && chosen ? (
                <dl className={s.facts}>
                  <div>
                    <dt>{richMessage('copy.HudCash.5008c66043')}</dt>
                    <dd>
                      {localizeValue(ownMoney(w, w.cash))} →{' '}
                      <b className={s.up}>{localizeValue(ownMoney(w, put.cash))}</b>
                    </dd>
                  </div>
                  <div>
                    <dt>{richMessage('copy.InvestmentTotals.aa2afbf21f')}</dt>
                    <dd>
                      {localizeValue(ownMoney(w, owner.fortune))} →{localizeValue(' ')}
                      <b className={s.down}>{localizeValue(ownMoney(w, put.fortune))}</b>
                    </dd>
                  </div>
                  <div>
                    <dt>{richMessage('copy.ClubOverview.27bdec9180')}</dt>
                    <dd>
                      {localizeValue(
                        put.mood === undefined ? (
                          sourceMessage('copy.OwnerSheet.5dfb4506d1', {
                            p0: FAN_MOOD.injection.perPercent,
                            p1: FAN_MOOD.injection.max,
                          })
                        ) : (
                          <b className={tone(put.mood)}>{localizeValue(moodChange(put.mood))}</b>
                        ),
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className={s.note}>{richMessage('copy.OwnerSheet.266a5d0ae2')}</p>
              ),
            )}
          </>
        ) : (
          <p className={s.note}>{localizeValue(noInjection(w))}</p>
        ),
      )}
      <div className={s.actions}>
        <button
          type="button"
          data-ui="primary"
          disabled={disabled || !chosen}
          onClick={async () => {
            if (!chosen) return;
            const done = await onCommand(
              { type: 'owner-inject', amount: chosen },
              sourceMessage('copy.OwnerSheet.627f05f52c', { p0: ownMoney(w, chosen) }),
            );
            if (done) setInjectionPercent(0);
          }}
        >
          {localizeValue(
            chosen
              ? sourceMessage('copy.OwnerSheet.24d161b034', { p0: ownMoney(w, chosen) })
              : sourceMessage('copy.OwnerSheet.cb210a20d7'),
          )}
        </button>
      </div>
      <OwnerFeedback lock={lock} message={message} />
    </section>
  );
}

/**
 * The board's owner group (→WEB-116): 자금 투입 and the two recurring owner policies, with their
 * previews and guarded commands.
 */
export function OwnerStrategyBody({ w, lock, sending, message, onCommand }: OwnerSheetBodyProps) {
  useTextLocale();
  const owner = w.owner!;
  const id = useId();
  const [stake, setStake] = useState(owner.stake);
  const [dividend, setDividend] = useState<DividendShare>(owner.dividendShare);
  useEffect(() => setStake(owner.stake), [w.id, owner.stake]);
  useEffect(() => setDividend(owner.dividendShare), [w.id, owner.dividendShare]);
  const disabled = !!lock || sending;
  const business = stakeOutlook(w, stake);
  const take = dividendOutlook(w, dividend);
  const last = lastDividend(owner);
  const own = w.clubs.find((club) => club.id === w.playerClub)!;
  return (
    <div className={s.ownerStrategy} data-testid="owner-strategy">
      <OwnerInjection w={w} lock={lock} sending={sending} message={message} onCommand={onCommand} />
      <section
        className={s.section}
        data-surface="sheet"
        data-control="stake"
        aria-labelledby={`${id}-business`}
      >
        <h3 id={`${id}-business`} className={s.anchor}>
          {richMessage('copy.OwnerSheet.da2dfee887', {
            p0: <span>{richMessage('copy.OwnerSheet.928f379bb6', { p0: owner.stake })}</span>,
          })}
        </h3>
        <label className={s.slider}>
          <span>
            {richMessage('copy.OwnerSheet.64f7abc79e', { p0: <b>{localizeValue(stake)}%</b> })}
          </span>
          <input
            type="range"
            min={OWNER_BUSINESS.stake.min}
            max={OWNER_BUSINESS.stake.max}
            step={1}
            value={stake}
            disabled={sending}
            aria-valuetext={percent(stake, 100)}
            onChange={(event) => setStake(Number(event.currentTarget.value))}
          />
        </label>
        <p className={s.note}>
          {richMessage('copy.OwnerSheet.7c3e91a5d2', {
            p0: OWNER_BUSINESS.swing,
            p1: OWNER_SETTLEMENTS,
          })}
        </p>
        {localizeValue(
          business.staked && stake > 0 ? (
            <dl className={s.outcomes}>
              <div>
                <dt>
                  {richMessage('copy.OwnerSheet.a43a7aa3d8', {
                    p0: <small>{localizeValue(odds(business.chance))}</small>,
                  })}
                </dt>
                <dd className={tone(BigInt(business.amount))}>
                  +{localizeValue(ownMoney(w, business.amount))}
                </dd>
                <dd>
                  {richMessage('copy.OwnerSheet.345a508e49', { p0: ownMoney(w, business.win) })}
                </dd>
              </div>
              <div>
                <dt>
                  {richMessage('copy.OwnerSheet.6a6e6fd8c6', {
                    p0: <small>{localizeValue(odds(1 - business.chance))}</small>,
                  })}
                </dt>
                <dd className={tone(-BigInt(business.amount))}>
                  −{localizeValue(ownMoney(w, business.amount))}
                </dd>
                <dd>
                  {richMessage('copy.OwnerSheet.345a508e49', { p0: ownMoney(w, business.lose) })}
                </dd>
              </div>
            </dl>
          ) : (
            <p className={s.note}>
              {localizeValue(
                business.staked
                  ? sourceMessage('copy.OwnerSheet.bbdfc835e7', { p0: ownMoney(w, business.win) })
                  : sourceMessage('copy.OwnerSheet.91146ba139'),
              )}
            </p>
          ),
        )}
        <p className={s.note}>
          {richMessage('copy.OwnerSheet.42ff9fb1ea', {
            p0: business.next.date,
            p1: ownMoney(w, business.living),
          })}
        </p>
        <div className={s.actions}>
          <button
            type="button"
            data-ui="primary"
            disabled={disabled || stake === owner.stake}
            onClick={() =>
              void onCommand(
                { type: 'owner-stake', percent: stake },
                sourceMessage('copy.OwnerSheet.5ec119faf4', { p0: stake, p1: business.next.date }),
              )
            }
          >
            {richMessage('copy.OwnerSheet.87b2bb7374', { p0: stake })}
          </button>
        </div>
      </section>

      <section
        className={s.section}
        data-surface="sheet"
        data-control="dividend"
        aria-labelledby={`${id}-dividend`}
      >
        <h3 id={`${id}-dividend`} className={s.anchor}>
          {richMessage('copy.OwnerSheet.5279fa5469', {
            p0: (
              <span>{richMessage('copy.OwnerSheet.928f379bb6', { p0: owner.dividendShare })}</span>
            ),
          })}
        </h3>
        <label className={s.slider}>
          <span>
            {richMessage('copy.OwnerSheet.8d554d87a3', { p0: <b>{localizeValue(dividend)}%</b> })}
          </span>
          <input
            type="range"
            min={0}
            max={DIVIDEND_DIAL.length - 1}
            step={1}
            value={DIVIDEND_DIAL.indexOf(dividend)}
            aria-label={displayMessage('copy.influences.9ecab69458')}
            aria-valuetext={percent(dividend, 100)}
            disabled={sending}
            onChange={(event) => setDividend(DIVIDEND_DIAL[Number(event.currentTarget.value)])}
          />
          <span className={s.sliderScale} aria-hidden="true">
            {localizeValue(
              DIVIDEND_DIAL.map((share) => <span key={share}>{localizeValue(share)}%</span>),
            )}
          </span>
        </label>
        <dl className={s.facts}>
          <div>
            <dt>{richMessage('copy.ClubCashSummary.27b011448c')}</dt>
            <dd className={tone(BigInt(take.result))}>{localizeValue(ownMoney(w, take.result))}</dd>
          </div>
          <div>
            <dt>{richMessage('copy.OwnerSheet.d8bdc25d3e')}</dt>
            <dd>
              {localizeValue(
                BigInt(take.amount) > 0n
                  ? sourceMessage('copy.OwnerSheet.a746a8e796', { p0: ownMoney(w, take.amount) })
                  : sourceMessage('copy.BusinessWorkbench.72ea3d64ac'),
              )}
              {localizeValue(
                take.mood < 0 && (
                  <>
                    {richMessage('copy.OwnerSheet.c8dabf519b', {
                      p0: ' ',
                      p1: (
                        <b className={tone(take.mood)}>
                          {richMessage('copy.OwnerSheet.a746a8e796', { p0: moodChange(take.mood) })}
                        </b>
                      ),
                    })}
                  </>
                ),
              )}
            </dd>
          </div>
          <div>
            <dt>{richMessage('copy.OwnerSheet.9aef941f30')}</dt>
            <dd>
              {localizeValue(
                last
                  ? `${seasonName(last.year)} ${compactMoney(last.dividend, own.country, last.year)}`
                  : sourceMessage('copy.OwnerSheet.ea254b1804'),
              )}
            </dd>
          </div>
        </dl>
        <p className={s.note}>{richMessage('copy.OwnerSheet.0df0a99760')}</p>
        <div className={s.actions}>
          <button
            type="button"
            data-ui="primary"
            disabled={disabled || dividend === owner.dividendShare}
            onClick={() =>
              void onCommand(
                { type: 'owner-dividend', share: dividend },
                sourceMessage('copy.OwnerSheet.09acc2a6ec', { p0: dividend }),
              )
            }
          >
            {richMessage('copy.OwnerSheet.87b2bb7374', { p0: dividend })}
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * 구단주 자금 season by season (→OWNER-17), browsed with the league pages' ‹ season › stepper: what
 * the season began with, what the business won or lost, the living costs, the money put into the
 * club and the dividend taken out, and what was left.
 */
function OwnerHistory({ w, rows }: { w: World; rows: readonly OwnerSeasonRow[] }) {
  useTextLocale();
  const [chosen, setYear] = useState(w.year);
  const row = rows.find((one) => one.year === chosen) ?? rows.at(-1);
  if (!row) return null;
  const code = w.clubs.find((club) => club.id === w.playerClub)!.country,
    amount = (value: string, sign: 1 | -1 = 1) => {
      const n = BigInt(value) * BigInt(sign);
      return `${n > 0n ? '+' : n < 0n ? '−' : ''}${compactMoney((n < 0n ? -n : n).toString(), code, row.year)}`;
    };
  const lines: [string, string, bigint][] = [
    [sourceMessage('owner.history.business'), amount(row.business), BigInt(row.business)],
    [sourceMessage('owner.history.living'), amount(row.living, -1), -BigInt(row.living)],
    [sourceMessage('owner.history.injected'), amount(row.injected, -1), -BigInt(row.injected)],
    [sourceMessage('owner.history.dividend'), amount(row.dividend), BigInt(row.dividend)],
  ];
  return (
    <section className={s.section} aria-label={displayMessage('owner.history.title')}>
      <header className={s.historyHead}>
        <h3>{richMessage('owner.history.title')}</h3>
        <SeasonStepper
          years={rows.map((one) => one.year)}
          value={row.year}
          current={w.year}
          onChange={setYear}
        />
      </header>
      <dl className={s.flowFacts}>
        <div>
          <dt>{richMessage('owner.history.start')}</dt>
          <dd>{localizeValue(compactMoney(row.start, code, row.year))}</dd>
        </div>
        {localizeValue(
          lines.map(([label, text, value]) => (
            <div key={label}>
              <dt>{localizeValue(label)}</dt>
              <dd className={tone(value)}>{localizeValue(text)}</dd>
            </div>
          )),
        )}
        <div data-total="">
          <dt>
            {localizeValue(
              row.closed
                ? sourceMessage('owner.history.closed')
                : sourceMessage('owner.history.now'),
            )}
          </dt>
          <dd>{localizeValue(compactMoney(row.fortune, code, row.year))}</dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * The owner's money: 내 자산 in the HUD's money dialog, which only reads, or (`strategy`) the
 * board's owner group, whose controls lock as →WEB-97 locks every management change. Each command
 * goes through the client, so its outcome card shows once no dialog covers it (→WEB-36).
 */
export function OwnerFunds({
  client,
  strategy = false,
  onOpenStrategy,
}: {
  client?: GameClient;
  strategy?: boolean;
  /** Opens the board's owner group from 내 자산; the board opens itself by default. */
  onOpenStrategy?: () => void;
}) {
  useTextLocale();
  const w = useGameState((state) => state.view?.world);
  const lock = useGameState((state) => ownerLock(state, !!client));
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  if (!w?.owner) return null;
  const send = async (command: Command, success: string) => {
    if (!client || inFlight.current || ownerLock(client.state, true)) return false;
    inFlight.current = true;
    setSending(true);
    setMessage('');
    try {
      const reply = await client.command(command, { background: true });
      setMessage(
        reply?.ok
          ? success
          : (client.state.error || sourceMessage('copy.OwnerSheet.388400ecc0')).replace(
              /^Error: /,
              '',
            ),
      );
      return !!reply?.ok;
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : sourceMessage('copy.OwnerSheet.388400ecc0'),
      );
      return false;
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };
  return strategy ? (
    <OwnerStrategyBody w={w} lock={lock} sending={sending} message={message} onCommand={send} />
  ) : (
    <OwnerSheetBody w={w} onOpenStrategy={onOpenStrategy} />
  );
}
