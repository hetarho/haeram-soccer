import { describe, expect, it } from 'vitest';
import { shuffleInPlace } from './shuffle';

describe('shuffleInPlace', () => {
  const [a, b, c, d, e] = [{}, {}, {}, {}, {}];
  const draws = [0.5, 0, 0.999, 0.25, 0.375];

  it.each([
    { name: 'empty', input: [], expected: [] },
    { name: 'singleton', input: [a], expected: [a] },
    { name: 'odd', input: [a, b, c, d, e], expected: [b, d, e, a, c] },
    { name: 'even', input: [a, b, c, d], expected: [d, b, a, c] },
    { name: 'duplicate', input: [a, a, b], expected: [b, a, a] },
  ])(
    'preserves references and leaves the next draw untouched for $name inputs',
    ({ input, expected }) => {
      let calls = 0;
      const draw = () => draws[calls++];
      const swaps = Math.max(0, input.length - 1);
      shuffleInPlace(input, draw);
      expect(input).toHaveLength(expected.length);
      expected.forEach((item, i) => expect(input[i]).toBe(item));
      expect(calls).toBe(swaps);
      expect(draw()).toBe(draws[swaps]);
    },
  );
});
