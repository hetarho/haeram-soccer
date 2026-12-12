import { integer } from './primitives';

/** Descending Fisher–Yates. The caller owns the array and supplies one [0, 1) draw per swap. */
export function shuffleInPlace<T>(items: T[], draw: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = integer(draw, 0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
}
