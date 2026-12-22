import type { MatchPlayback } from '../../../../../../packages/contracts/src/types';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import { useMatchView } from '../../../runtime/matchView';
import { gameStore } from '../../../runtime/store';
import { daysUntilNextMatch } from '../../../../../../packages/engine/src/calendar';
import { careerEnded } from '../../../../../../packages/contracts/src/owner';

/**
 * A new observed fixture is admitted only from the match-eve dialog (→WEB-50); the stories `told`
 * there are kept for their endings (→TALE-4).
 */
export async function watchNextMatch(
  client: GameClient,
  controller: ProgressionController,
  open: (playback: MatchPlayback) => void,
  {
    fromEve = false,
    background = false,
    told,
  }: {
    fromEve?: boolean;
    background?: boolean;
    told?: ReturnType<typeof useMatchView.getState>['told'];
  } = {},
) {
  const before = gameStore.getSnapshot();
  const worldId = before.view?.world.id;
  if (!fromEve || !worldId || daysUntilNextMatch(before.view!.world) !== 1) return;
  controller.beginWatch(true);
  await client.whenIdle();
  const state = gameStore.getSnapshot();
  if (
    state.error ||
    state.view?.world.critical ||
    (state.view && careerEnded(state.view.world)) ||
    state.view?.world.id !== worldId ||
    daysUntilNextMatch(state.view.world) !== 1
  ) {
    controller.pause();
    controller.endWatch();
    return;
  }
  let reply;
  try {
    reply = await client.command({ type: 'next-match' }, { background });
  } catch {
    // The client publishes its recovery error; a failed watch cannot resume progression.
    controller.pause();
    controller.endWatch();
    return;
  }
  if (reply?.ok && reply.playback && gameStore.getSnapshot().view?.world.id === worldId) {
    useMatchView.setState({ told });
    open(reply.playback);
  } else controller.endWatch();
}
