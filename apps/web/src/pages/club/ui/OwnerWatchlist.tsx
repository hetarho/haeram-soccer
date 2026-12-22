import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { SourceMessageId } from '../../../../../../packages/contracts/src/messages';
import type {
  PlayerProfileRead,
  World,
  WorldMarketTarget,
} from '../../../../../../packages/contracts/src/types';
import {
  openPlayer,
  PlayerLink,
  usePlayerDetail,
  type usePlayerWatchlist,
  watchTarget,
} from '../../../entities/player';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import { gameActionsBlocked } from '../../../runtime/store';
import { Dialog } from '../../../shared/ui/Dialog';
import s from './RecruitmentDesk.module.css';

type Action = 'sheet' | 'review';
type Check = { id: string; reason?: SourceMessageId };

/** An owner's bookmarks carry no scouting data. Refresh just the person the owner requests. */
export function OwnerWatchlist({
  w,
  client,
  watchlist: { entries, remove },
  blocked,
  onClose,
  onReview,
}: {
  w: World;
  client: GameClient;
  watchlist: ReturnType<typeof usePlayerWatchlist>;
  blocked: boolean;
  onClose: () => void;
  onReview: (target: WorldMarketTarget) => void;
}) {
  useTextLocale();
  const prefix = useId();
  const opened = usePlayerDetail((state) => state.opened);
  const [check, setCheck] = useState<Check>();
  const request = useRef(0);
  // A newer sheet, a changed list, or time progressing ends the previous lookup.
  useLayoutEffect(() => {
    setCheck(undefined);
    return () => {
      request.current++;
    };
  }, [client, w.id, w.revision, blocked, entries, opened]);

  const current = (action: Action) => {
    const live = client.state.view?.world;
    return (
      live?.id === w.id &&
      live.revision === w.revision &&
      !live.critical &&
      (action === 'sheet' || (!blocked && !gameActionsBlocked(client.state)))
    );
  };
  const inspect = async (id: string, action: Action) => {
    if (!current(action)) return;
    const token = ++request.current;
    setCheck({ id });
    let profile: PlayerProfileRead | undefined;
    try {
      profile = await client.playerProfile(id);
    } catch {
      // A player can leave the world. A failed read must not open an old target.
    }
    if (token !== request.current) return;
    if (!current(action) || opened !== usePlayerDetail.getState().opened) {
      setCheck(undefined);
      return;
    }
    // A session bookmark alone does not keep a retired player's record alive (→HIST-25).
    if (action === 'sheet') {
      if (profile?.player.id !== id) {
        setCheck({ id, reason: 'copy.EventCenter.5a281e7e95' });
        return;
      }
      openPlayer({
        id,
        club: profile.club,
        resolved: { world: w.id, revision: w.revision, profile },
      });
      return;
    }
    const target = watchTarget(w, id, profile);
    if (target) {
      onReview(target);
      return;
    }
    const kind = profile?.player.id === id ? profile.kind : undefined;
    setCheck({
      id,
      reason:
        kind === 'own'
          ? 'copy.RecruitmentDesk.ea4236ffcd'
          : kind === 'retired'
            ? 'copy.Rich.fc798874df'
            : 'market.watch.unavailable',
    });
  };

  return (
    <Dialog label={displayMessage('market.watch.title')} onClose={onClose}>
      <p className={s.note}>{richMessage('market.watch.scope')}</p>
      {entries.length === 0 ? (
        <p>{richMessage('market.watch.empty')}</p>
      ) : (
        <ol className={s.watchlist} aria-label={displayMessage('market.watch.title')}>
          {entries.map(({ id, name }, index) => {
            const label = prefix + index;
            const status = check?.id === id ? check : undefined;
            const pending = !!status && !status.reason;
            return (
              <li key={id}>
                <div className={s.watchRow}>
                  <span id={label}>
                    <PlayerLink id={id} name={name} onOpen={() => void inspect(id, 'sheet')} />
                  </span>
                  <button
                    type="button"
                    data-ui="secondary"
                    disabled={blocked || pending}
                    id={label + '-review'}
                    aria-labelledby={label + ' ' + label + '-review'}
                    onClick={() => void inspect(id, 'review')}
                  >
                    {richMessage('copy.EventCenter.26985bcf98')}
                  </button>
                  <button
                    type="button"
                    data-ui="tertiary"
                    id={label + '-remove'}
                    aria-labelledby={label + ' ' + label + '-remove'}
                    onClick={() => remove(id)}
                  >
                    {richMessage('market.watch.remove')}
                  </button>
                </div>
                {status && (
                  <p className={s.note} role="status">
                    {richMessage(status.reason ?? 'copy.RecruitmentDesk.965c4d30c9')}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Dialog>
  );
}
