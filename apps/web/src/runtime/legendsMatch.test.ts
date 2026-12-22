import { describe, expect, it, vi } from 'vitest';
import { canonical } from '../../../../packages/contracts/src/index';
import type { MatchPlayback } from '../../../../packages/contracts/src/types';
import { makePlayer, squadPlaces } from '../../../../packages/engine/src/world';
import { worldMarketFixture } from '../../../../packages/engine/src/world-market.testkit';
import { GameClient } from './client';
import { Host } from './host';
import { req } from './host.testkit';
import { requestSchema, type Reply, type View } from './protocol';
import { initialClientState } from './store';

/** A career whose former squad all retired with us, handed to a host without a save. */
function careerHost() {
  const world = worldMarketFixture();
  for (const [i, { position }] of squadPlaces('balanced').entries()) {
    const p = makePlayer('ENG', world.seed, `old:${i}`, world.year, 45, position, 36, 0);
    world.players.push({ ...p, status: 'retired' });
  }
  const host = new Host();
  host.world = world;
  return { host, world };
}
const plain = (value: unknown) => canonical(JSON.parse(JSON.stringify(value)));

describe('the exhibition read (LEGEND-1/5)', () => {
  it('answers with the elevens, then a match, and changes and publishes nothing', async () => {
    const { host, world } = careerHost();
    const before = plain(world);
    const ask = (id: string, seed?: number) =>
      host.handle(
        req(id, -1, {
          type: 'legends-match',
          world: world.id,
          ...(seed === undefined ? {} : { seed }),
        }),
      );
    const elevens = await ask('elevens');
    expect(elevens.ok).toBe(true);
    expect(elevens.legendsMatch!.elevens!.map((eleven) => eleven.length)).toEqual([11, 11]);
    expect(elevens.legendsMatch!.playback).toBeUndefined();
    const played = await ask('play', 7);
    expect(played.legendsMatch!.playback!.script).toBeDefined();
    for (const reply of [elevens, played]) {
      expect(reply.view).toBeUndefined();
      expect(reply.playback).toBeUndefined();
    }
    expect(host.world).toBe(world);
    expect(plain(world)).toBe(before);
  });

  it('is refused for another career and for a seed that is no small integer', async () => {
    const { host, world } = careerHost();
    const other = await host.handle(
      req('other', -1, { type: 'legends-match', world: 'elsewhere' }),
    );
    expect(other).toMatchObject({ ok: false });
    expect(other.legendsMatch).toBeUndefined();
    for (const seed of [-1, 0.5, 2 ** 32])
      expect(
        requestSchema.safeParse(req('seed', -1, { type: 'legends-match', world: world.id, seed }))
          .success,
      ).toBe(false);
  });

  it('goes past the command queue and leaves the real watched match as it is', async () => {
    const real = { record: { id: 'real' } } as MatchPlayback;
    const state = {
      ...initialClientState,
      view: { world: { id: 'career' } } as View,
      playback: real,
    };
    const read = { found: 0, missing: [], club: {} };
    const rpc = vi.fn(
      async () => ({ ok: true, requestId: 'r', legendsMatch: read }) as unknown as Reply,
    );
    const enqueue = vi.fn(),
      notify = vi.fn(),
      staging = { replace: vi.fn(), watching: vi.fn(), stop: vi.fn() };
    const client = Object.assign(Object.create(GameClient.prototype), {
      state,
      rpc,
      enqueue,
      notify,
      staging,
    }) as GameClient;
    const before = { ...state };
    await expect(client.legendsMatch(5)).resolves.toBe(read);
    expect(rpc).toHaveBeenCalledExactlyOnceWith({
      type: 'legends-match',
      world: 'career',
      seed: 5,
    });
    expect(enqueue).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    for (const call of Object.values(staging)) expect(call).not.toHaveBeenCalled();
    expect(client.state).toEqual(before);
    expect(client.state.playback).toBe(real);
    // The career changed while the read was away: its answer is for nobody.
    rpc.mockImplementationOnce(async () => {
      client.state.view = { world: { id: 'next' } } as View;
      return { ok: true, requestId: 'r', legendsMatch: read } as unknown as Reply;
    });
    await expect(client.legendsMatch()).rejects.toThrow();
  });
});
