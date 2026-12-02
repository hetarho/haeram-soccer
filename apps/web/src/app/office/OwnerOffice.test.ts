import { captureRender } from '../../shared/lib/render.testkit';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { World } from '../../../../../packages/contracts/src/types';
import { defaultSettings } from '../../../../../packages/engine/src/responsibilities';
import { manualSettings } from '../../../../../packages/engine/src/testing';
import type { ClientState, GameClient } from '../../runtime/client';
import type { ProgressionController } from '../../runtime/progression';
import type { View } from '../../runtime/protocol';
import { gameStore, initialClientState } from '../../runtime/store';
import { ApprovalRequestHost } from '../../pages/club';
import type { ApprovalRequest } from '../../shared/routing/eventRouting';
import { OfficeRow, OwnerOffice } from './OwnerOfficeView';
import { PendingHandover } from '../../features/approvals';
import { DESK_RESPONSIBILITIES } from '../../shared/routing/officeDesks';
import { officeBulkChange, officeProposal, officeSettings } from '../../entities/office';
import { AppMenu } from '../ui/AppMenu';
vi.mock('../../presentation/react', async (original) => ({
  ...(await original<typeof import('../../presentation/react')>()),
  useLocale: () => ({ t: (id: string) => id }),
  usePresentation: () => ({
    themeRegistry: { entries: [] },
    theme: { id: 'theme' },
    localeRegistry: { entries: [] },
    locale: { id: 'locale' },
  }),
  usePresentationSettings: () => ({ show: vi.fn() }),
}));
vi.mock('../../shared/ui/Dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../runtime/store', async (original) => ({
  ...(await original<typeof import('../../runtime/store')>()),
  useGameState: (selector: (state: ClientState) => unknown) => selector(gameStore.getState()),
}));
vi.mock('../../runtime/progression', async (original) => ({
  ...(await original<typeof import('../../runtime/progression')>()),
  approvalRequests: () => [{ id: 'request' }],
}));
vi.mock('../../../../../packages/engine/src/pending-work-preview', () => ({
  pendingWorkPreview: () => [],
}));
vi.mock('../../entities/office/ui/FacilityArt', () => ({
  FacilityArt: ({ kind }: { kind: string }) => createElement('img', { 'data-facility-art': kind }),
}));
const controller = {
  store: createStore(() => ({ background: { hidden: false, away: 'month', resultNotice: true } })),
} as unknown as ProgressionController;
const render = () =>
  renderToStaticMarkup(createElement(OwnerOffice, { client: {} as GameClient, controller }));
const renderMenu = () =>
  renderToStaticMarkup(
    createElement(AppMenu, {
      controller,
      onClose: vi.fn(),
      onNews: vi.fn(),
      onGuide: vi.fn(),
      onGlossary: vi.fn(),
      saveTools: null,
    }),
  );
beforeEach(() =>
  gameStore.setState(
    {
      ...initialClientState,
      busy: false,
      processing: false,
      view: {
        world: {
          id: 'office-settings',
          settings: defaultSettings(),
          staff: [{ role: 'director', name: 'Ari Park' }],
        } as World,
      } as View,
    },
    true,
  ),
);
afterEach(() => gameStore.setState(initialClientState, true));
describe('owner office page', () => {
  it('keeps every report and delegation edit disabled across automatic day calculations', () => {
    for (const processing of [false, true, false]) {
      gameStore.setState({ clockRunning: true, processing });
      const markup = render();
      const buttons = [...markup.matchAll(/<button([^>]*aria-pressed[^>]*)>/g)];
      expect(buttons).toHaveLength(20);
      expect(buttons.every(([, attributes]) => attributes.includes('disabled=""'))).toBe(true);
      expect(markup).toContain('Ari Park');
    }
    gameStore.setState({ clockRunning: false, processing: true });
    expect(render()).toMatch(/<button[^>]*disabled=""/);
    gameStore.setState({ processing: false });
    const stopped = render();
    expect(stopped).toMatch(/aria-pressed="true"(?![^>]*disabled)/);
  });
  it('in automatic mode reads every business choice 자동, 직접 and 전체 직접 unavailable naming manual mode', () => {
    const markup = render();
    const reason = '자동 모드에서는 모든 업무를 위임해요. 직접 결정하려면 수동 모드로 바꿔 주세요.';
    expect(markup).toContain(`data-testid="automatic-delegation">${reason}</p>`);
    const direct = [...markup.matchAll(/<button([^>]*)>직접<\/button>/g)].map(([, a]) => a);
    expect(direct).toHaveLength(7);
    for (const attributes of direct) {
      expect(attributes).toContain('aria-pressed="false"');
      expect(attributes).toContain(`disabled="" title="${reason}" aria-describedby=`);
    }
    expect(markup.match(/aria-pressed="true"(?![^>]*disabled)[^>]*>자동<\/button>/g)).toHaveLength(
      7,
    );
    expect(markup).toMatch(new RegExp(`disabled="" title="${reason}"[^>]*>전체 직접</button>`));
    expect(markup).toMatch(/aria-pressed="false"(?![^>]*disabled)[^>]*>전체 자동/);
    // Observations keep their own choices in either mode (→WEB-120).
    expect(markup).toMatch(/aria-pressed="true"(?![^>]*disabled)[^>]*>보고받기/);
    expect(markup).toMatch(/aria-pressed="false"(?![^>]*disabled)[^>]*>보고받기/);
  });
  it('renders applied authority pairs with no enclosing dialog or global apply footer', () => {
    gameStore.getState().view!.world.settings = manualSettings();
    const markup = render();
    expect(markup).not.toContain('data-testid="automatic-delegation"');
    expect(markup).not.toContain('title="자동 모드');
    expect(markup).toContain('data-testid="owner-office"');
    expect(markup).toContain('data-facility-art="manager"');
    expect(markup).toContain('aria-label="선수 영입"');
    expect(markup).toMatch(/aria-pressed="true"[^>]*>직접/);
    expect(markup.match(/>보고받기<\/button>/g)).toHaveLength(2);
    expect(markup.match(/>위임<\/button>/g)).toHaveLength(2);
    expect(markup.indexOf('전체 직접')).toBeLessThan(markup.indexOf('data-facility-art'));
    expect(markup).not.toContain('진행 방식 변경');
    expect(markup).not.toContain('진행 모드');
    expect(markup).toMatch(/aria-pressed="false"[^>]*>전체 직접/);
    expect(markup).toMatch(/aria-pressed="false"[^>]*>전체 자동/);
    expect(markup).not.toContain('role="dialog"');
    expect(markup).toContain('구단주');
    expect(markup).toContain('Ari Park');
    expect(markup).toContain('스태프 채용·계약 관리 열기');
    expect(markup).not.toContain('요청 보내기');
    expect(markup).not.toContain('data-testid="delegation-request-');
    expect(markup).not.toContain('자동 모드의 백그라운드 진행');
    expect(markup).not.toContain('경기 결과 알림');
  });
  it('keeps the owner and both staff profile links on a direct recruitment row', () => {
    const w = gameStore.getState().view!.world;
    w.settings = manualSettings();
    w.settings = officeSettings(w, officeBulkChange(w, 'direct')!);
    const recruitment = renderToStaticMarkup(
      createElement(OwnerOffice, { client: {} as GameClient, controller, scope: ['recruitment'] }),
    );
    expect(recruitment).toMatch(/aria-pressed="true"[^>]*>직접/);
    expect(recruitment).toContain('구단주');
    expect(recruitment).toMatch(/aria-haspopup="dialog">단장 <span>Ari Park<\/span><\/button>/);
    expect(recruitment).toMatch(/aria-haspopup="dialog">감독 <span>공석<\/span><\/button>/);
  });
  it('allows manual with match eve off', () => {
    const settings = gameStore.getState().view!.world.settings!;
    settings.mode = 'manual';
    settings.observations.matchEve = false;
    const before = structuredClone(settings),
      markup = render();
    expect(markup).toContain('aria-label="경기 전날 보고"');
    expect(markup).toContain('aria-label="이적시장 개장 보고"');
    expect(markup).toContain('aria-label="보고·위임 설정"');
    expect(markup).not.toContain('aria-label="자동 모드의 백그라운드 진행"');
    expect(markup).not.toContain('경기 결과 알림');
    expect(markup).not.toContain('경기 이벤트가 필요');
    expect(markup).not.toContain('모달');
    expect(markup).not.toContain('멈추기');
    expect(markup).toContain('위임</button>');
    expect(markup).not.toContain('받지 않기');
    expect(settings).toEqual(before);
  });
  it('discloses transferred and jointly held work before confirmation', () => {
    const proposal = officeProposal(gameStore.getState().view!.world, {
      responsibilities: { recruitment: 'delegated' },
    });
    proposal.pending = [
      { key: 'recruitment', to: 'delegated', count: 2, held: 1, refs: ['one', 'two'] },
    ];
    const markup = renderToStaticMarkup(createElement(PendingHandover, { proposal }));
    expect(markup).toContain('대기 중인 선수 영입 2건도 위임됩니다.');
    expect(markup).toContain('공동 승인 1건은 다른 업무의 구단주 승인이 필요해 대기해요.');
  });
  it.each(['direct', 'delegated'] as const)(
    'marks the bulk choice only when all rows are %s',
    (value) => {
      const w = gameStore.getState().view!.world;
      w.settings = manualSettings();
      w.settings = officeSettings(w, officeBulkChange(w, value)!);
      const markup = render();
      expect(markup).toMatch(
        new RegExp(`aria-pressed="true"[^>]*>${value === 'direct' ? '전체 직접' : '전체 자동'}`),
      );
      expect(markup).toContain(`${value === 'direct' ? 0 : 9} / 9개 자동`);
    },
  );
  it('scopes each player work confirmation to its single saved responsibility', () => {
    for (const responsibility of DESK_RESPONSIBILITIES.players) {
      const html = renderToStaticMarkup(
        createElement(OwnerOffice, {
          client: {} as GameClient,
          controller,
          scope: [responsibility],
        }),
      );
      expect(html.match(/>직접<\/button>/g)).toHaveLength(1);
      expect(html.match(/>자동<\/button>/g)).toHaveLength(1);
      expect(html).not.toContain('전체 자동');
      expect(html).not.toContain('경기 전날 보고');
      expect(html).not.toContain('경기 결과 알림');
    }
  });
  it('shares the editor with each desk without exposing unrelated authority or background settings', () => {
    const before = structuredClone(gameStore.getState().view!.world.settings);
    for (const desk of ['players', 'staff', 'sponsor'] as const) {
      const markup = renderToStaticMarkup(
        createElement(OwnerOffice, {
          client: {} as GameClient,
          controller,
          scope: DESK_RESPONSIBILITIES[desk],
        }),
      );
      expect(markup.match(/>직접<\/button>/g)).toHaveLength(DESK_RESPONSIBILITIES[desk].length);
      expect(markup.match(/>자동<\/button>/g)).toHaveLength(DESK_RESPONSIBILITIES[desk].length);
      expect(markup).not.toContain('전체 직접');
      expect(markup).not.toContain('경기 전날 보고');
      expect(markup).not.toContain('경기 결과 알림');
    }
    expect(gameStore.getState().view!.world.settings).toEqual(before);
  });
  it('only proposes a changed explicit choice; inspecting an applied choice submits nothing', () => {
    const select = vi.fn();
    const row = captureRender(() =>
      OfficeRow({
        label: '선수 계약',
        detail: '계약',
        delegated: true,
        blocked: false,
        onSelect: select,
      }),
    );
    const choices = row.props.children[1].props.children;
    expect(choices[1].props['data-ui']).toBe('secondary');
    expect(choices[0].props['data-ui']).toBeUndefined();
    choices[1].props.onClick();
    expect(select).not.toHaveBeenCalled();
    choices[0].props.onClick();
    expect(select).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('locks only 직접 on a row with a reason, leaving 자동 and its proposal as they are', () => {
    const select = vi.fn();
    const row = captureRender(() =>
      OfficeRow({
        label: '선수 계약',
        delegated: true,
        blocked: false,
        onSelect: select,
        directLock: { reason: '수동 모드로 바꿔 주세요.', id: 'lock' },
      }),
    );
    const [direct, delegated] = row.props.children[1].props.children;
    expect(direct.props).toMatchObject({
      disabled: true,
      title: '수동 모드로 바꿔 주세요.',
      'aria-describedby': 'lock',
    });
    expect(delegated.props).toMatchObject({ disabled: false, 'aria-pressed': true });
    expect(delegated.props.title).toBeUndefined();
  });

  it('fills only applied office choices, leaving a mixed bulk choice unselected', () => {
    for (const delegated of [false, true]) {
      const row = captureRender(() =>
        OfficeRow({
          label: '계약',
          detail: '',
          delegated,
          blocked: false,
          onSelect: vi.fn(),
        }),
      );
      const buttons = row.props.children[1].props.children;
      expect(buttons[Number(!delegated)].props['data-ui']).toBeUndefined();
      expect(buttons[Number(delegated)].props['aria-pressed']).toBe(true);
    }
    const w = gameStore.getState().view!.world;
    w.settings = manualSettings();
    w.settings = officeSettings(w, officeBulkChange(w, 'direct')!);
    expect(render()).toMatch(/data-ui="secondary" aria-pressed="true"[^>]*>전체 직접/);
    w.settings!.responsibilities.recruitment = 'delegated';
    const markup = render();
    expect(markup).not.toMatch(/data-ui="secondary" aria-pressed="true"[^>]*>전체 (직접|자동)/);
  });
});

describe('game menu progression preferences', () => {
  it('shows the controller preferences and applies the management lock only in automatic mode', () => {
    const enabled = renderMenu();
    expect(enabled).toContain('게임 설정');
    expect(enabled).toMatch(/<input[^>]*checked=""[^>]*\/>경기 결과 알림/);
    expect(enabled).toMatch(/<input type="checkbox"\/>부재 중에도 업무 계속/);
    expect(enabled).toMatch(/<button[^>]*role="combobox"[^>]*data-value="month"/);
    expect(enabled).not.toContain('disabled=""');

    for (const [clockRunning, processing] of [
      [true, false],
      [true, true],
      [false, true],
    ]) {
      gameStore.setState({ clockRunning, processing });
      const locked = renderMenu();
      expect(locked.match(/<input[^>]*disabled=""/g)).toHaveLength(2);
      expect(locked).toMatch(/<button[^>]*disabled=""[^>]*role="combobox"/);
    }

    gameStore.getState().view!.world.settings!.mode = 'manual';
    const manual = renderMenu();
    expect(manual).not.toContain('경기 결과 알림');
    expect(manual).not.toContain('부재 중에도 업무 계속');
    expect(manual).not.toContain('자리 비운 동안 진행 한도');
  });
});

describe('approval return controls', () => {
  it('holds the named return for queued and active submissions, then allows it', () => {
    const request: ApprovalRequest = {
      world: 'office',
      desk: 'players',
      item: {
        id: 'request',
        ref: 'bid',
        kind: 'incoming-bid',
        title: 'Synthetic request',
        detail: '',
        year: 1950,
        day: 0,
        attention: true,
      },
    };
    const client = {
      get state() {
        return gameStore.getState();
      },
    } as GameClient;
    for (const [busy, pendingActions] of [
      [false, 0],
      [false, 1],
      [true, 0],
    ] as const) {
      gameStore.setState({ busy, pendingActions });
      const markup = renderToStaticMarkup(
        createElement(ApprovalRequestHost, {
          client,
          request,
          children: () => null,
        }),
      );
      // One general return, no second 취소 beside it (→WEB-100).
      const buttons = [...markup.matchAll(/<button([^>]*)>([^<]*)</g)];
      expect(buttons.map(([, , name]) => name)).toEqual(['결재함으로']);
      expect(buttons.every(([, attrs]) => attrs.includes('disabled=""'))).toBe(
        busy || pendingActions > 0,
      );
    }
  });
});
