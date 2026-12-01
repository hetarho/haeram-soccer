import { message as sourceMessage } from '../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../presentation/text';
import { richMessage } from '../../presentation/LocalizedMessage';
import { useEffect, useRef, useState } from 'react';
import type { World } from '../../../../../packages/contracts/src/types';
import { currency } from '../../../../../packages/catalogs/src/index';
import type { GameClient } from '../../runtime/client';
import { useGameState } from '../../runtime/store';
import { AnimatedMoney } from './AnimatedMoney';
import { Dialog } from '../../shared/ui/Dialog';
import { openStrategyBoard } from '../../shared/routing/state';
import { ClubBudget, OwnerFunds, type OwnerStrategyControl } from '../../entities/office';
import { TabList, TabPanel } from '../../shared/ui/PageTabs';
import { compactMoney, money } from '../../presentation/format';
import { cashState } from '../../entities/player';
import s from '../../shared/ui/styles/App.module.css';
import o from '../../shared/ui/styles/OwnerSheet.module.css';

type MoneyTab = 'club' | 'owner';
type MoneyReturn = { world: string; control: OwnerStrategyControl; injectionPercent: number };
/**
 * 자금 관리 (→WEB-114): the HUD money action's dialog. 구단 예산 reads the club's money season by
 * season; 내 자산, for an owner, shows where his own money goes and moves it.
 */
export function MoneySheet({
  w,
  client,
  onClose,
  returning,
  onOpenStrategy,
}: {
  w: World;
  client?: GameClient;
  onClose: () => void;
  returning?: MoneyReturn;
  onOpenStrategy: (control: OwnerStrategyControl, injectionPercent: number) => void;
}) {
  useTextLocale();
  const [tab, setTab] = useState<MoneyTab>(returning ? 'owner' : 'club');
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!returning) return;
    const frame = requestAnimationFrame(() => {
      const action = body.current?.querySelector<HTMLButtonElement>(
        `[data-owner-strategy="${returning.control}"]`,
      );
      action?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [returning]);
  const tabs: readonly (readonly [MoneyTab, string])[] = [
    ['club', sourceMessage('budget.title')],
    ['owner', sourceMessage('owner.money.title')],
  ];
  return (
    <Dialog
      label={displayMessage('copy.OwnerSheet.3b1b6aab0e')}
      onClose={onClose}
      actions={null}
      wide
      summary={
        w.owner ? (
          <TabList
            tabs={tabs}
            value={tab}
            onChange={setTab}
            label={displayMessage('copy.OwnerSheet.3b1b6aab0e')}
            idPrefix="money"
          />
        ) : undefined
      }
    >
      {localizeValue(
        w.owner ? (
          <TabPanel idPrefix="money" value={tab}>
            <div ref={body}>
              {localizeValue(
                tab === 'club' ? (
                  <ClubBudget w={w} titled={false} />
                ) : (
                  <OwnerFunds
                    client={client}
                    initialInjection={returning?.injectionPercent}
                    onOpenStrategy={onOpenStrategy}
                  />
                ),
              )}
            </div>
          </TabPanel>
        ) : (
          <ClubBudget w={w} />
        ),
      )}
    </Dialog>
  );
}

/** One HUD action shows club cash over business funds and opens their shared management dialog. */
export function HudCash({ client }: { client?: GameClient } = {}) {
  useTextLocale();
  const w = useGameState((state) => state.view?.world);
  const [open, setOpen] = useState(false);
  const [returning, setReturning] = useState<MoneyReturn>();
  const ownerWorld = w?.owner ? w.id : undefined;
  useEffect(() => {
    const restore = () => {
      const origin = history.state?.ownerMoney as MoneyReturn | undefined;
      const match = origin && origin.world === ownerWorld ? origin : undefined;
      setReturning(match);
      setOpen(!!match);
    };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [ownerWorld]);
  const close = () => {
    setOpen(false);
    setReturning(undefined);
    if (history.state?.ownerMoney) {
      history.replaceState({ ...history.state, ownerMoney: undefined }, '');
    }
  };
  if (!w) return null;
  const own = w.clubs.find((club) => club.id === w.playerClub)!;
  const state = cashState(w);
  const exact = money(w.cash, own.country, w.year);
  const fortuneExact = w.owner ? money(w.owner.fortune, own.country, w.year) : undefined;
  const label = sourceMessage('copy.HudCash.d6cbac6325', {
    p0: exact,
    p1: fortuneExact ? sourceMessage('copy.HudCash.5262848bba', { p0: fortuneExact }) : '',
  });
  const symbol = currency(own.country, w.year).symbol;
  const amount = (value: string) => {
    const text = compactMoney(value, own.country, w.year),
      at = text.indexOf(symbol);
    if (at < 0) return text;
    return (
      <>
        {localizeValue(text.slice(0, at))}
        <span className={s.hudCurrency} data-ui="currency">
          {localizeValue(symbol)}
        </span>
        {localizeValue(text.slice(at + symbol.length))}
      </>
    );
  };
  return (
    <>
      <button
        type="button"
        className={`${s.hudCash} ${o.combinedMoney} ${BigInt(w.cash) < 0n ? s.hudCashNegative : state.tone === 'warn' || state.tone === 'bad' ? s.hudCashWarn : ''}`}
        data-testid="hud-cash"
        data-ui="hud-money"
        title={localizeValue(label)}
        aria-label={localizeValue(label)}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus();
          setReturning(undefined);
          setOpen(true);
        }}
      >
        <span className={o.clubBalance}>
          <small>{richMessage('copy.HudCash.5008c66043')}</small>
          <AnimatedMoney value={w.cash} format={amount} upClass={s.cashUp} downClass={s.cashDown} />
        </span>
        {localizeValue(
          w.owner && (
            <span
              className={o.businessBalance}
              data-negative={BigInt(w.owner.fortune) < 0n || undefined}
            >
              <AnimatedMoney
                value={w.owner.fortune}
                format={amount}
                className={o.businessAmount}
                upClass={s.cashUp}
                downClass={s.cashDown}
              />
            </span>
          ),
        )}
      </button>
      {open && (
        <MoneySheet
          key={w.id}
          w={w}
          client={client}
          returning={returning}
          onClose={close}
          onOpenStrategy={(control, injectionPercent) => {
            history.replaceState(
              {
                ...history.state,
                ownerMoney: { world: w.id, control, injectionPercent } satisfies MoneyReturn,
              },
              '',
            );
            setOpen(false);
            setReturning(undefined);
            const previous = location.href;
            openStrategyBoard('owner', control);
            if (location.href === previous) {
              // The same editor can be reopened from its own HUD. Back still returns to that sheet.
              history.pushState({ ...history.state, ownerMoney: undefined }, '', previous);
              requestAnimationFrame(() => {
                const editor = document.querySelector<HTMLElement>(
                  `#strategy-editor-owner [data-control="${control}"]`,
                );
                editor?.focus();
              });
            }
          }}
        />
      )}
    </>
  );
}
