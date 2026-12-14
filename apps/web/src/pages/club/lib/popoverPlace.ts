/** A box as the board measures it (a `DOMRect`'s sides). */
export interface Box {
  left: number;
  right: number;
  width: number;
}
/** Where a popover fits inside the board: its width and offset from the row, and its arrow. */
export interface PopoverPlace {
  left: number;
  width: number;
  arrow: number;
}
const POPOVER_INSET = 8;
/**
 * Places a row's popover within the board's own width (→WEB-116): at most 20rem wide and never
 * wider than the board, opened toward the board's wider side and moved back inside its edges.
 */
export function popoverPlace(row: Box, board: Box, rem: number): PopoverPlace {
  const width = Math.max(0, Math.min(20 * rem, board.width - 2 * POPOVER_INSET));
  const right = row.left + row.width / 2 > board.left + board.width / 2;
  const ideal = right ? row.right + 4 - width : row.left - 4;
  const left = Math.min(
    Math.max(ideal, board.left + POPOVER_INSET),
    board.right - POPOVER_INSET - width,
  );
  const anchor = right ? row.right - 28 : row.left + 28;
  return {
    left: left - row.left,
    width,
    arrow: Math.min(Math.max(anchor - left, 16), Math.max(16, width - 16)),
  };
}
