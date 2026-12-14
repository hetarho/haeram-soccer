import { describe, expect, it } from 'vitest';
import { popoverPlace } from './popoverPlace';

const box = (left: number, width: number) => ({ left, width, right: left + width });

describe('a board popover inside the board (→WEB-116)', () => {
  it('opens 20rem wide from its row toward the wider side when it fits', () => {
    const board = box(0, 344);
    // A left-column row opens from its start, a right-column row ends at its end.
    expect(popoverPlace(box(12, 156), board, 16)).toEqual({ left: -4, width: 320, arrow: 32 });
    const right = popoverPlace(box(180, 152), board, 16);
    expect(right.width).toBe(320);
    expect(180 + right.left + right.width).toBeLessThanOrEqual(344 - 8);
  });

  it('keeps the whole popover inside a 480px board with a 24px root, from any column', () => {
    const board = box(100, 480);
    for (const row of [box(112, 140), box(270, 140), box(428, 140)]) {
      const place = popoverPlace(row, board, 24);
      const left = row.left + place.left;
      // 20rem is 480px here: the popover narrows to the board and moves back inside it.
      expect(place.width).toBe(464);
      expect(left).toBeGreaterThanOrEqual(board.left + 8);
      expect(left + place.width).toBeLessThanOrEqual(board.right - 8);
      expect(place.arrow).toBeGreaterThanOrEqual(16);
      expect(place.arrow).toBeLessThanOrEqual(place.width - 16);
    }
  });
});
