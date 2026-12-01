import { describe, expect, it } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import { strategyGroups } from './StrategyBoard';

describe('the strategy board groups (→WEB-114/116)', () => {
  it('adds the owner-finance group only to a career with an owner', () => {
    const legacy = strategyGroups({ owner: undefined } as Pick<World, 'owner'>);
    expect(legacy.map(({ id }) => id)).not.toContain('owner');
    const owned = strategyGroups({ owner: {} } as Pick<World, 'owner'>);
    expect(owned.map(({ id }) => id)).toEqual([...legacy.map(({ id }) => id), 'owner']);
  });
});
