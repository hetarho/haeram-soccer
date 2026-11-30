import { richMessage } from '../../../presentation/LocalizedMessage';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { localizeValue, useTextLocale } from '../../../presentation/text';
import { useEffect, useState } from 'react';
import type { GameEntry } from '../../../adapters/games';
import { PORTABLE_FILE_LIMIT } from '../../../adapters/repository';
import { SAVE_FILE_EXTENSION } from '../../../adapters/saveFile';
import { BetaMark } from '../../../shared/ui/BetaMark';
import { earlierRules, summarize, type GameSlots } from '../../../runtime/slots';
import { gameStore, useGameState } from '../../../runtime/store';
import { CrestMark } from '../../../entities/club';
import type { Crest } from '../../../entities/club';
import { Dialog } from '../../../shared/ui/Dialog';
import a from '../../../shared/ui/styles/App.module.css';
import s from './GameSlotScreen.module.css';
import { useLocale } from '../../../presentation/react';
import { PresentationSettingsTrigger } from '../../../widgets/presentation-settings';

const gameStoreWorld = () => gameStore.getSnapshot().view?.world;

const played = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * The game slot screen (→WEB-62): three slots, each a club in progress or room for a new game.
 * The game in play shows its live summary; the others read what the index kept when they were
 * last played.
 */
export function GameSlotScreen({
  slots,
  onEnter,
  onNew,
  onRecovery,
  onExport,
  onRemovedInPlay,
}: {
  slots: GameSlots;
  onEnter: () => void;
  /** Readies the slot (saving the game in play) and opens founding for it. */
  onNew: (slot: number) => Promise<void>;
  /** A slot's game failed to open as corrupted: its recovery path opens (→WEB-8, →SAVE-31). */
  onRecovery: (slot: number) => void;
  onExport: (file: Uint8Array, label: string) => void;
  /** The game in play was deleted: a fresh page reads what remains, on this screen. */
  onRemovedInPlay: () => void;
}) {
  useTextLocale();
  const { t } = useLocale();
  const world = useGameState((state) => state.view?.world);
  const loading = useGameState((state) => state.busy && !state.view);
  const clientError = useGameState((state) => state.error);
  const [index, setIndex] = useState(() => slots.display(world));
  const refresh = () => setIndex(slots.display(gameStoreWorld()));
  // The loaded game joins the index (a save from before slots becomes slot 1).
  const worldId = world?.id;
  useEffect(() => {
    if (!worldId) return;
    slots.sync(gameStoreWorld());
    setIndex(slots.display(gameStoreWorld()));
  }, [slots, worldId]);
  // A load that settles after the screen opened may have found an earlier-rules checkpoint in
  // play: the slots are read again once it does (→SAVE-16).
  useEffect(() => {
    if (!loading) setIndex(slots.display(gameStoreWorld()));
  }, [slots, loading, clientError]);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  /** The slot whose game 이어하기 is opening: only it reads 불러오는 중. */
  const [continuing, setContinuing] = useState<number>();
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'overwrite'; slot: number }>();
  const busy = !!working || loading;
  const run = async (label: string, task: () => Promise<void>) => {
    setWorking(label);
    setError('');
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setWorking('');
      refresh();
    }
  };
  const entryOf = (slot: number) => index.slots[slot];
  const live = (entry: GameEntry) =>
    world && entry.worldId === world.id ? summarize(world) : entry.summary;
  const continueSlot = (slot: number) => {
    const gameId = entryOf(slot)?.id;
    setContinuing(slot);
    return run('slots.loadingGame', async () => {
      try {
        await slots.continue(slot);
      } catch (failure) {
        // A corrupted game is not a slot-screen error: it opens its recovery path.
        if (gameId && gameStore.getSnapshot().recovery?.gameId === gameId) return onRecovery(slot);
        throw failure;
      }
      onEnter();
    }).finally(() => setContinuing(undefined));
  };
  const exportSlot = (slot: number) =>
    run('slots.exporting', async () => {
      const file = await slots.exportFile(slot);
      if (!file) throw new Error(t('slots.missingRecord'));
      onExport(file, entryOf(slot)!.summary.club);
    });
  const importInto = (slot: number, file?: File) => {
    if (!file) return;
    if (file.size > PORTABLE_FILE_LIMIT) {
      setError(sourceMessage('save.fileTooLarge'));
      return;
    }
    void run('slots.importing', async () => {
      await slots.importInto(slot, new Uint8Array(await file.arrayBuffer()));
      onEnter();
    });
  };
  return (
    <section
      className={s.screen}
      data-testid="game-slots"
      aria-label={localizeValue(t('slots.title'))}
    >
      <header className={s.head}>
        <div className={s.brand}>
          <span>{richMessage('copy.GameSlotScreen.0980486ee1')}</span>
          <BetaMark version />
        </div>
        <h2>{localizeValue(t('slots.title'))}</h2>
        <PresentationSettingsTrigger />
        <p>{localizeValue(t('slots.description'))}</p>
      </header>
      {localizeValue(
        !slots.available && (
          <p data-surface="inset" className={s.note} role="status">
            {localizeValue(t('slots.storageUnavailable'))}
          </p>
        ),
      )}
      {localizeValue(
        (error || clientError) && (
          <p data-surface="inset" className={s.error} role="alert">
            {localizeValue(error || clientError)}
          </p>
        ),
      )}
      {localizeValue(
        working && (
          <p data-surface="inset" className={s.note} role="status">
            {localizeValue(t(working))}
          </p>
        ),
      )}
      <ol className={s.list}>
        {localizeValue(
          index.slots.map((entry, slot) => {
            const label = t('slots.label', { slot: slot + 1 });
            if (!entry)
              return (
                <li
                  data-surface="panel"
                  key={slot}
                  className={`${s.slot} ${s.empty}`}
                  aria-label={localizeValue(t('slots.emptyLabel', { label }))}
                >
                  <div className={s.slotHead}>
                    <span className={s.number}>{localizeValue(label)}</span>
                    <b>{localizeValue(t('slots.empty'))}</b>
                  </div>
                  <div className={s.actions}>
                    <button
                      data-ui="primary"
                      className={a.primary}
                      disabled={busy || (!!world && !slots.available)}
                      onClick={() => void run('slots.preparing', async () => onNew(slot))}
                    >
                      {localizeValue(t('slots.new'))}
                    </button>
                    <label className={`${a.fileButton} ${busy ? s.disabled : ''}`}>
                      {localizeValue(t('slots.import'))}
                      <input
                        className={a.fileInput}
                        type="file"
                        accept={SAVE_FILE_EXTENSION}
                        disabled={busy || (!!world && !slots.available)}
                        onChange={(event) => {
                          importInto(slot, event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </li>
              );
            const summary = live(entry),
              inPlay = index.active === slot;
            const earlier = earlierRules(entry);
            if (earlier)
              // A career of earlier rules never opens: it can be kept as a file or deleted (→SAVE-16).
              return (
                <li
                  data-surface="panel"
                  key={entry.id}
                  className={`${s.slot} ${s.earlier}`}
                  aria-label={localizeValue(t('slots.earlierLabel', { label }))}
                  data-testid={`slot-earlier-${slot}`}
                >
                  <div className={s.slotHead}>
                    <span className={s.number}>{localizeValue(label)}</span>
                    <em>{localizeValue(t('slots.earlierRules', { version: earlier }))}</em>
                  </div>
                  <div className={s.club}>
                    <CrestMark crest={entry.summary.crest as Crest} size={40} />
                    <div>
                      <b>{localizeValue(entry.summary.club)}</b>
                      {localizeValue(
                        entry.summary.country && (
                          <small>
                            {localizeValue(entry.summary.country)} ·{' '}
                            {localizeValue(entry.summary.division)}
                          </small>
                        ),
                      )}
                      {localizeValue(
                        entry.summary.seasons > 0 && (
                          <small>
                            {localizeValue(
                              t('slots.seasonDate', {
                                seasons: entry.summary.seasons,
                                date: entry.summary.date,
                              }),
                            )}
                          </small>
                        ),
                      )}
                      <small className={s.played}>
                        {localizeValue(t('slots.earlierNotice', { version: earlier }))}
                      </small>
                    </div>
                  </div>
                  <div className={s.actions}>
                    <button disabled={busy} onClick={() => void exportSlot(slot)}>
                      {localizeValue(t('slots.export'))}
                    </button>
                    <button disabled={busy} onClick={() => setConfirm({ kind: 'delete', slot })}>
                      {localizeValue(t('slots.delete'))}
                    </button>
                  </div>
                </li>
              );
            return (
              <li
                data-surface="panel"
                key={entry.id}
                className={`${s.slot} ${inPlay ? s.inPlay : ''}`}
                aria-label={localizeValue(label)}
              >
                <div className={s.slotHead}>
                  <span className={s.number}>{localizeValue(label)}</span>
                  {localizeValue(inPlay && <em>{localizeValue(t('slots.inPlay'))}</em>)}
                </div>
                <div className={s.club}>
                  <CrestMark crest={summary.crest as Crest} size={40} />
                  <div>
                    <b>{localizeValue(summary.club)}</b>
                    <small>
                      {localizeValue(summary.country)} · {localizeValue(summary.division)}
                    </small>
                    <small>
                      {localizeValue(
                        t('slots.seasonDate', { seasons: summary.seasons, date: summary.date }),
                      )}
                    </small>
                    {localizeValue(
                      played(entry.playedAt) && (
                        <small className={s.played}>
                          {localizeValue(t('slots.lastPlayed', { date: played(entry.playedAt) }))}
                        </small>
                      ),
                    )}
                  </div>
                </div>
                <div className={s.actions}>
                  <button
                    data-ui="primary"
                    className={a.primary}
                    disabled={busy}
                    onClick={() => void continueSlot(slot)}
                  >
                    {localizeValue(t(continuing === slot ? 'slots.loading' : 'slots.continue'))}
                  </button>
                  <details data-ui="disclosure" className={s.more}>
                    <summary>{localizeValue(t('slots.manage'))}</summary>
                    <div className={s.moreActions}>
                      <button disabled={busy} onClick={() => void exportSlot(slot)}>
                        {localizeValue(t('slots.export'))}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'overwrite', slot })}
                      >
                        {localizeValue(t('slots.overwrite'))}
                      </button>
                      <button disabled={busy} onClick={() => setConfirm({ kind: 'delete', slot })}>
                        {localizeValue(t('slots.delete'))}
                      </button>
                    </div>
                  </details>
                </div>
              </li>
            );
          }),
        )}
      </ol>
      {localizeValue(
        confirm && entryOf(confirm.slot) && (
          <Dialog
            label={localizeValue(
              t(confirm.kind === 'delete' ? 'slots.confirmDelete' : 'slots.confirmOverwrite'),
            )}
            onClose={() => setConfirm(undefined)}
          >
            <p>
              {localizeValue(
                t('slots.removeNotice', {
                  slot: confirm.slot + 1,
                  club: entryOf(confirm.slot)!.summary.club,
                }),
              )}
            </p>
            <div className={a.actions}>
              <button onClick={() => void exportSlot(confirm.slot)}>
                {localizeValue(t('save.export'))}
              </button>
              <button onClick={() => setConfirm(undefined)}>
                {localizeValue(t('common.cancel'))}
              </button>
              <button
                data-ui="primary"
                className={a.primary}
                onClick={() => {
                  const { kind, slot } = confirm;
                  setConfirm(undefined);
                  void run(kind === 'delete' ? 'slots.deleting' : 'slots.preparing', async () => {
                    if (kind === 'overwrite') return onNew(slot);
                    // The game in play leaves with its checkpoints; the slot screen stays.
                    if (await slots.remove(slot)) onRemovedInPlay();
                  });
                }}
              >
                {localizeValue(t(confirm.kind === 'delete' ? 'slots.delete' : 'slots.startNew'))}
              </button>
            </div>
          </Dialog>
        ),
      )}
    </section>
  );
}

/**
 * The whole page of a tab whose game plays in another tab (→SAVE-6, →WEB-62): it says so, or that
 * the game moved there from this tab, and offers only 여기서 이어 하기; the language and theme
 * choices stay usable (→WEB-90).
 */
export function PlayingElsewhere({ onContinue }: { onContinue: () => void }) {
  useTextLocale();
  const { t } = useLocale();
  const elsewhere = useGameState((state) => state.elsewhere);
  const moved = !!elsewhere?.moved;
  const waiting = !!elsewhere?.requested && !elsewhere.unanswered;
  return (
    <section
      className={s.screen}
      data-testid="playing-elsewhere"
      aria-label={localizeValue(t(moved ? 'tab.moved.title' : 'tab.elsewhere.title'))}
    >
      <header className={s.head}>
        <div className={s.brand}>
          <span>{richMessage('copy.GameSlotScreen.0980486ee1')}</span>
          <BetaMark version />
        </div>
        <h2>{localizeValue(t(moved ? 'tab.moved.title' : 'tab.elsewhere.title'))}</h2>
        <PresentationSettingsTrigger />
        <p>{localizeValue(t(moved ? 'tab.moved.description' : 'tab.elsewhere.description'))}</p>
      </header>
      {localizeValue(
        elsewhere?.requested && (
          <p data-surface="inset" className={s.note} role="status">
            {localizeValue(t(elsewhere.unanswered ? 'tab.unanswered' : 'tab.waiting'))}
          </p>
        ),
      )}
      <div className={s.actions}>
        <button data-ui="primary" className={a.primary} disabled={waiting} onClick={onContinue}>
          {localizeValue(t('tab.continueHere'))}
        </button>
      </div>
    </section>
  );
}
