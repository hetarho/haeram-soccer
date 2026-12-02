import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { operate } from '../../../../../../packages/engine/src/index';
import { settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import { takeBackOf, TakeBackWarning } from './StrategyBoard';

vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({
    label,
    children,
    actions,
  }: {
    label: string;
    children: ReactNode;
    actions: ReactNode;
  }) => createElement('section', { 'aria-label': label }, children, actions),
}));

const world = () => careerWorld({ country: 'ENG', seed: 'take-back' });

describe('taking delegated work back on the board (→WEB-116/120)', () => {
  it('takes nothing back in automatic mode, naming manual mode instead', () => {
    const w = world();
    const work = takeBackOf(w, { policy: 'academy' })!;
    expect(work).toMatchObject({ area: '유소년 운영', post: '단장' });
    expect(work.command).toBeUndefined();
    const confirm = vi.fn();
    const markup = renderToStaticMarkup(
      createElement(TakeBackWarning, {
        takeBack: work,
        blocked: false,
        onCancel: vi.fn(),
        onConfirm: confirm,
      }),
    );
    expect(markup).toContain('aria-label="자동 모드에서는 위임을 풀 수 없어요"');
    expect(markup).toContain(
      `단장 ${work.name}에게 맡긴 유소년 운영 업무예요. 자동 모드에서는 모든 업무를 위임하므로 위임을 풀 수 없어요. 직접 바꾸려면 수동 모드로 바꾼 뒤 다시 시도해 주세요.`,
    );
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toContain('>확인</button>');
    expect(markup).not.toContain('type="checkbox"');
    expect(markup).not.toContain('위임 풀고 바꾸기');
  });
  it('in manual mode takes the work back to the owner before the change', () => {
    const w = world();
    operate(w, { type: 'settings', settings: { ...settingsOf(w), mode: 'manual' } });
    const work = takeBackOf(w, { policy: 'academy' })!;
    expect(work.command).toEqual({
      type: 'settings',
      settings: {
        ...settingsOf(w),
        responsibilities: { ...settingsOf(w).responsibilities, academy: 'direct' },
      },
    });
    const markup = renderToStaticMarkup(
      createElement(TakeBackWarning, {
        takeBack: work,
        blocked: false,
        onCancel: vi.fn(),
        onConfirm: vi.fn(),
      }),
    );
    expect(markup).toContain('aria-label="위임을 풀고 직접 정할까요?"');
    expect(markup).toContain('>위임 풀고 바꾸기</button>');
    expect(markup).toContain('type="checkbox"');
    // An owner-held setting takes nothing back.
    expect(takeBackOf(w, { policy: 'recruitment' })).toBeUndefined();
  });
});
