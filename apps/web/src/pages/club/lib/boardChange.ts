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

/** One command of an edit: the board before the world it acted on and after the world it published. */
export interface BoardStep {
  before: readonly BoardRow[];
  after: readonly BoardRow[];
}

/**
 * The rows an edit of several commands moved, as one before and after for `boardChange`: each row
 * as it read before the first command that moved it and after the last. A publication between the
 * commands is no command of the edit, so what it moved alone is left out.
 */
export function editSpan(steps: readonly BoardStep[], control: string) {
  const first = new Map<string, BoardRow>();
  const last = new Map<string, BoardRow>();
  for (const { before, after } of steps) {
    const previous = new Map(before.map((row) => [row.id, row]));
    for (const row of after) {
      const old = previous.get(row.id);
      if (!old || (old.value === row.value && row.id !== control)) continue;
      if (!first.has(row.id)) first.set(row.id, old);
      last.set(row.id, row);
    }
  }
  const ids = (steps.at(-1)?.after ?? []).map(({ id }) => id).filter((id) => last.has(id));
  return {
    before: ids.map((id) => first.get(id)!),
    after: ids.map((id) => last.get(id)!),
  };
}
