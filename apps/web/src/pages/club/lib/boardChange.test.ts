import { describe, expect, it } from 'vitest';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { operate } from '../../../../../../packages/engine/src/index';
import { isDelegated, settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import { boardRows } from '../ui/StrategyBoard';
import { boardChange, editSpan, type BoardRow } from './boardChange';

const rows = (values: Record<string, number>): BoardRow[] =>
  Object.entries(values).map(([id, value]) => ({ id, label: id, value, name: `step ${value}` }));

describe('what a change on the strategy board moved (→WEB-116)', () => {
  it('names the changed control alone when nothing else moved', () => {
    const before = rows({ a: 1, b: 2, c: 3 });
    expect(boardChange(before, rows({ a: 2, b: 2, c: 3 }), 'a')).toEqual({
      control: { id: 'a', label: 'a', from: 'step 1', to: 'step 2' },
      moved: [],
    });
    // Nothing moved: a refused change, or steps that ended where they began.
    expect(boardChange(before, before, 'a')).toBeUndefined();
    // Rows only on one side are no move.
    expect(boardChange(before, rows({ a: 1, b: 2 }), 'a')).toBeUndefined();
  });

  it('returns rows that moved with it in the board order, even if the control ended in place', () => {
    const change = boardChange(rows({ a: 1, b: 2, c: 3 }), rows({ a: 1, b: 3, c: 4 }), 'a');
    expect(change?.control).toEqual({ id: 'a', label: 'a', from: 'step 1', to: 'step 1' });
    expect(change?.moved.map(({ id }) => id)).toEqual(['b', 'c']);
  });

  it('spans an edit of several commands, leaving out a publication between them', () => {
    // Command 1 moves a and b; another publication moves c; command 2 moves a on and b back.
    const steps = [
      { before: rows({ a: 1, b: 1, c: 1 }), after: rows({ a: 2, b: 2, c: 1 }) },
      { before: rows({ a: 2, b: 2, c: 5 }), after: rows({ a: 3, b: 1, c: 5 }) },
    ];
    const span = editSpan(steps, 'a');
    expect(boardChange(span.before, span.after, 'a')).toEqual({
      control: { id: 'a', label: 'a', from: 'step 1', to: 'step 3' },
      moved: [],
    });
  });

  it("names an owner-held dial's change alone on a real board", () => {
    const w = careerWorld({ country: 'ENG', seed: 'board-change' });
    operate(w, { type: 'settings', settings: { ...settingsOf(w), mode: 'manual' } });
    operate(w, {
      type: 'settings',
      settings: {
        ...settingsOf(w),
        responsibilities: { ...settingsOf(w).responsibilities, recruitment: 'direct' },
      },
    });
    const before = boardRows(w);
    operate(w, { type: 'club-policy', key: 'globalScouting', level: 3 });
    expect(boardChange(before, boardRows(w), 'policy:globalScouting')).toEqual({
      control: {
        id: 'policy:globalScouting',
        label: expect.any(String),
        from: expect.any(String),
        to: expect.any(String),
      },
      moved: [],
    });
  });

  it('names both rows a delegated 단장 re-plans when the recruitment request moves', () => {
    // The live read: one nudge of 선수 영입 (3 → 4) in automatic mode moved two other rows.
    const w = careerWorld({ country: 'ENG', seed: 'board-change' });
    expect(isDelegated(w, 'recruitment')).toBe(true);
    const before = boardRows(w);
    operate(w, { type: 'delegation-request', responsibility: 'recruitment', level: 4 });
    expect(boardChange(before, boardRows(w), 'request:recruitment')).toEqual({
      control: { id: 'request:recruitment', label: '선수 영입', from: '적당히', to: '넉넉히' },
      moved: [
        { id: 'policy:recruitment', label: '영입 기조', from: '균형', to: '경험 위주' },
        {
          id: 'direction:recruitmentSupport',
          label: '단장·감독 지원',
          from: '균형',
          to: '감독 우선',
        },
      ],
    });
  });
});
