/**
 * What one change on the strategy board moved (→WEB-116): the board's applied rows before the
 * command and after the world it published, compared by their applied values.
 */

/** One control row of the board as it reads applied: its value and the name that value shows. */
export interface BoardRow {
  id: string;
  label: string;
  value: string | number;
  name: string;
}
/** A row whose applied value moved, with the names it showed before and after. */
export interface BoardMove {
  id: string;
  label: string;
  from: string;
  to: string;
}
export interface BoardChange {
  /** The changed control's old and new value; equal when only other rows moved. */
  control: BoardMove;
  /** Every other row whose applied value moved with it, in the board's order. */
  moved: BoardMove[];
}

/**
 * Compares the board's rows before and after a change of `control`. Undefined when no row moved
 * (a refused change, or steps that ended where they began) or when the control is not on both.
 */
export function boardChange(
  before: readonly BoardRow[],
  after: readonly BoardRow[],
  control: string,
): BoardChange | undefined {
  const previous = new Map(before.map((row) => [row.id, row]));
  const moves = after.flatMap((row): BoardMove[] => {
    const old = previous.get(row.id);
    return old && old.value !== row.value
      ? [{ id: row.id, label: row.label, from: old.name, to: row.name }]
      : [];
  });
  const from = previous.get(control);
  const to = after.find((row) => row.id === control);
  if (!moves.length || !from || !to) return undefined;
  return {
    control: { id: control, label: to.label, from: from.name, to: to.name },
    moved: moves.filter((move) => move.id !== control),
  };
}
