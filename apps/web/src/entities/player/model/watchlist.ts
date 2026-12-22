import type {
  Player,
  PlayerProfileRead,
  World,
  WorldMarketTarget,
} from '../../../../../../packages/contracts/src/types';
import { useTaskState } from '../../../shared/routing/taskMemory';

/** Keep only the identity across a move. A market target is valid for one fresh read (→WATCH). */
export function watchTarget(
  w: World,
  id: string,
  profile?: PlayerProfileRead,
): WorldMarketTarget | undefined {
  if (
    !profile ||
    profile.player.id !== id ||
    profile.player.status !== 'active' ||
    w.players.some((player) => player.id === id && player.status === 'active')
  )
    return;
  if (profile.kind === 'free') return { world: w.id, kind: 'offer', playerId: id };
  const club = profile.club;
  if (
    profile.kind === 'squad' &&
    club &&
    club !== w.playerClub &&
    w.clubs.some((team) => team.id === club && !team.representative)
  )
    return { world: w.id, kind: 'club', playerId: id, clubId: club };
}

export function usePlayerWatchlist(world: string) {
  const [entries, setEntries] = useTaskState<Pick<Player, 'id' | 'name'>[]>(
    world,
    'owner-watchlist',
    [],
  );
  return {
    entries,
    add: ({ id, name }: Player) =>
      setEntries((list) =>
        list.some((entry) => entry.id === id) ? list : [...list, { id, name }],
      ),
    remove: (id: string) => setEntries((list) => list.filter((entry) => entry.id !== id)),
  };
}
