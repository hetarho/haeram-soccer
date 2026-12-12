import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('runs the documented tournament with the default seed', () => {
  const output = execFileSync(
    process.execPath,
    ['--import', 'tsx', 'packages/engine/examples/tournament.ts'],
    {
      cwd: new URL('../../', import.meta.url),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const { schedule, trainingSlots } = JSON.parse(output) as {
    schedule: { pairs: [string, string][]; bye: string }[];
    trainingSlots: Record<string, number>;
  };

  expect(trainingSlots).toEqual({ A: 7, B: 2, C: 1, D: 1, E: 1 });
  expect(schedule[0]).toEqual({
    pairs: [
      ['E', 'B'],
      ['A', 'C'],
    ],
    bye: 'D',
  });
  expect(schedule).toHaveLength(5);

  const teams = ['A', 'B', 'C', 'D', 'E'];
  const meetings = new Set<string>();
  for (const { pairs, bye } of schedule) {
    expect(pairs).toHaveLength(2);
    expect([...pairs.flat(), bye].sort()).toEqual(teams);
    for (const pair of pairs) {
      expect(pair).toHaveLength(2);
      meetings.add(pair.toSorted().join(''));
    }
  }
  expect(meetings.size).toBe(10);
  expect(schedule.map(({ bye }) => bye).sort()).toEqual(teams);
});
