import { useTextLocale } from '../../../presentation/text';
import { usePlayerDetail } from '../../../entities/player';
import type { GameClient } from '../../../runtime/client';
import { gameStore, useGameState } from '../../../runtime/store';
import { useRead } from '../../../shared/lib';
import { worldSelector } from '../../../shared/lib/liveState';
import { PlayerSheet } from './PlayerSheet';

const selectPlayerWorld = worldSelector([
  'id',
  'players',
  'clubs',
  'calendar',
  'ownMatches',
  'year',
  'playerClub',
  'tactic',
  'manager',
  'staff',
  'history',
  'discipline',
  'fixtures',
]);

/**
 * The player asked for over the world in play (loaded when a detail first opens), in the one
 * sheet every player opens in (→WEB-59): his row among our players, current or former, from the
 * view, and the worker's read of him as he is now, by the club he was named with.
 */
export function OpenPlayerDetail({ id, client }: { id: string; client: GameClient }) {
  useTextLocale();
  const w = useGameState(selectPlayerWorld);
  const scope = usePlayerDetail((state) => state.scope);
  const club = usePlayerDetail((state) => state.club);
  const opened = usePlayerDetail((state) => state.opened);
  const resolved = usePlayerDetail((state) => state.resolved);
  const close = usePlayerDetail((state) => state.close);
  const tallies = useGameState((state) => state.view?.tallies.players);
  const record = w?.players.find((p) => p.id === id);
  // A new season reads him again; the last answer stays shown until the new one arrives.
  const read = useRead(
    w ? `${w.id}:${w.year}:${id}` : undefined,
    () => {
      // The lazy sheet can load after the bookmark lookup. Check the live revision once.
      const live = gameStore.getState().view?.world;
      if (
        resolved &&
        resolved.profile.player.id === id &&
        resolved.world === live?.id &&
        resolved.revision === live.revision
      )
        return Promise.resolve(resolved.profile);
      return client.playerProfile(id, club);
    },
    { keep: true },
  );
  if (!w) return null;
  return (
    <PlayerSheet
      key={`${id}:${opened}`}
      w={w}
      id={id}
      record={record}
      read={read}
      scope={scope}
      client={client}
      onClose={close}
      tally={tallies?.[id]}
      tallies={tallies}
    />
  );
}
