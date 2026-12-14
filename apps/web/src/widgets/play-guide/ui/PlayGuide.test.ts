import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { World } from '../../../../../../packages/contracts/src/types';
import type { ClubGoal } from '../../../../../../packages/engine/src/goals';
import { defaultSettings } from '../../../../../../packages/engine/src/responsibilities';
import type { ClientState } from '../../../runtime/client';
import type { View } from '../../../runtime/protocol';
import type { ProgressionController, ProgressionState } from '../../../runtime/progression';
import { gameStore, initialClientState } from '../../../runtime/store';
import { captureRender } from '../../../shared/lib/render.testkit';
import {
  openOwnerOffice,
  openPrimary,
  openStrategyBoard,
  openTeam,
} from '../../../shared/routing/state';
import { teamAddress } from '../../../shared/routing/teamNavigation';
import { useNewsSheet } from '../../../features/news-feed';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import arabic from '../../../../public/presentation/locales/ar-SA.json';
import registryData from '../../../../public/presentation/locales/index.json';
import { validateLocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import { guideNavigation } from '../lib/navigation';
import { PlayGuide } from './PlayGuide';

vi.mock('../../../shared/routing/state', async (original) => ({
  ...(await original<typeof import('../../../shared/routing/state')>()),
  openOwnerOffice: vi.fn(),
  openPrimary: vi.fn(),
  openStrategyBoard: vi.fn(),
  openTeam: vi.fn(),
}));
vi.mock('../../../presentation/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../presentation/react')>()),
  useLocale: () => ({
    t: (key: string) => korean.messages[key as keyof typeof korean.messages] ?? key,
  }),
}));
vi.mock('../../../runtime/store', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../runtime/store')>();
  return {
    ...original,
    useGameState: (selector: (state: ClientState) => unknown) =>
      selector(original.gameStore.getState()),
  };
});
// The dialog frame is the shared one; these units read the guide inside it.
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

const goal = (id: string, done: boolean) => ({ id, done }) as ClubGoal;
const fresh = [goal('debut', false), goal('first-win', false), goal('player-growth', false)];
/** The shown view the guide reads: the world's mode and its milestones. */
function career(mode: 'automatic' | 'manual', goals = fresh) {
  gameStore.setState(
    {
      ...initialClientState,
      view: {
        world: { settings: { ...defaultSettings(), mode } } as World,
        milestones: { goals },
      } as unknown as View,
    },
    true,
  );
}
const onNews = vi.fn();
/** The shell's wiring (App): the game's own navigation, 알림·뉴스 through the host's menu. */
const destinations = guideNavigation(onNews);
/** A clock with no match being watched; the lock itself is driven in PlayGuide.live.test.ts. */
const controller = {
  store: createStore<ProgressionState>(() => ({ watching: false }) as ProgressionState),
} as unknown as ProgressionController;
/** Renders the guide over the shown view with `goals` as its milestones. */
const render = (goals = fresh, onClose = vi.fn()) => {
  const view = gameStore.getState().view!;
  gameStore.setState({ view: { ...view, milestones: { goals } } as View });
  return renderToStaticMarkup(createElement(PlayGuide, { controller, destinations, onClose }));
};
const steps = (markup: string) =>
  [...markup.matchAll(/<li data-guide-step="\d">(.*?)<\/li>/g)].map(([, step]) => step);
const actions = (onClose: () => void) => {
  const found: ReactElement<{ onClick: () => void; children: ReactNode }>[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!isValidElement(node)) return;
    const props = node.props as { children?: unknown; 'data-ui'?: string };
    if (node.type === 'button' && props['data-ui'] === 'secondary') found.push(node as never);
    walk(props.children);
  };
  walk(captureRender(() => PlayGuide({ controller, destinations, onClose })));
  return found;
};

beforeEach(() => career('automatic'));
afterEach(() => {
  gameStore.setState(initialClientState, true);
  useNewsSheet.setState({ open: false });
  vi.clearAllMocks();
});

describe('클럽 키우기 가이드 (→WEB-16)', () => {
  it("explains the owner's loop in five steps, the first stating the current mode's rule", () => {
    const automatic = steps(render());
    expect(automatic).toHaveLength(5);
    expect(automatic.map((step) => step.match(/<h3>(.*?)<\/h3>/)![1].trim())).toEqual([
      '누가 결정하나요',
      '구단의 방향을 정해요',
      '경기까지 날짜를 넘겨요',
      '결과를 읽고 조정해요',
      '선수의 성장을 지켜봐요',
    ]);
    expect(automatic[0]).toContain(
      '지금은 자동 모드예요. 구단 업무는 모두 위임돼 단장과 스태프가 결정해요.',
    );
    expect(automatic[0]).toContain('‘위임 설정’');
    expect(automatic[0]).not.toContain('결재함');
    career('manual');
    const manual = steps(render());
    expect(manual[0]).toContain(
      '지금은 수동 모드예요. 직접 맡은 업무의 요청은 ‘결재함’에 올라오고',
    );
    expect(manual[0]).toContain('‘위임 설정’');
    expect(manual[1]).toContain('‘구단 전략판’');
    expect(manual[2]).toContain('‘다음 이벤트’');
    expect(manual[2]).toContain('‘NEXT MATCH’');
    expect(manual[3]).toContain('‘알림·뉴스’');
    expect(manual[4]).toContain('유망주의 성장은 ‘팀’ › ‘유소년’ 목록의 ‘성장’ 열에서 봐요.');
  });

  it('numbers its steps two places wide in the reader’s own digits', () => {
    const badges = (markup: string) =>
      steps(markup).map((step) => step.match(/^<b>(.*?)<\/b>/)![1]);
    expect(badges(render())).toEqual(['01', '02', '03', '04', '05']);
    const baseline = validateLocalePack(korean);
    setTextLocale(
      createLoadedLocale(
        validateRegistry(registryData, 'locale'),
        validateLocalePack(arabic, baseline),
        baseline,
      ),
    );
    try {
      expect(badges(render())).toEqual(['٠١', '٠٢', '٠٣', '٠٤', '٠٥']);
    } finally {
      setTextLocale(undefined);
    }
  });

  it('gives each step one action that closes the guide and opens the surface it names', () => {
    const markup = render();
    for (const step of steps(markup)) expect(step.match(/<button/g)).toHaveLength(1);
    expect(steps(markup).map((step) => step.match(/<button[^>]*>([^<]*)/)![1])).toEqual([
      '위임 설정',
      '구단 전략판',
      '클럽하우스',
      '알림·뉴스',
      '팀 › 유소년',
    ]);
    const onClose = vi.fn();
    const opened = [
      () => expect(openOwnerOffice).toHaveBeenCalledOnce(),
      () => expect(openStrategyBoard).toHaveBeenCalledOnce(),
      () => expect(openPrimary).toHaveBeenCalledExactlyOnceWith('dashboard'),
      () => expect(onNews).toHaveBeenCalledOnce(),
      // 유소년's list carries the growth column; 1군's shows fatigue.
      () => {
        expect(openTeam).toHaveBeenCalledExactlyOnceWith('academy');
        expect(teamAddress('academy')).toBe('/team?view=academy');
      },
    ];
    const game = gameStore.getState(),
      news = useNewsSheet.getState();
    const buttons = actions(onClose);
    expect(buttons).toHaveLength(5);
    buttons.forEach((button, index) => {
      button.props.onClick();
      expect(onClose).toHaveBeenCalledTimes(index + 1);
      opened[index]();
    });
    // The guide holds no client or clock: no action sends a command or moves the calendar.
    expect(gameStore.getState()).toBe(game);
    // 알림·뉴스 goes through the host's own action; the guide touches no news store.
    expect(useNewsSheet.getState()).toBe(news);
  });

  it('leads each step where its host says, so a preview shows its own sample surfaces', () => {
    const sample = {
      delegation: vi.fn(),
      strategy: vi.fn(),
      home: vi.fn(),
      news: vi.fn(),
      academy: vi.fn(),
    };
    const found: ReactElement<{ onClick: () => void }>[] = [];
    const walk = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!isValidElement(node)) return;
      const props = node.props as { children?: unknown; 'data-ui'?: string };
      if (node.type === 'button' && props['data-ui'] === 'secondary') found.push(node as never);
      walk(props.children);
    };
    walk(captureRender(() => PlayGuide({ controller, destinations: sample, onClose: vi.fn() })));
    const order = [sample.delegation, sample.strategy, sample.home, sample.news, sample.academy];
    found.forEach((button, index) => {
      button.props.onClick();
      order.forEach((destination, at) =>
        expect(destination).toHaveBeenCalledTimes(at <= index ? 1 : 0),
      );
    });
    // None of the game's own routes is taken.
    for (const route of [openOwnerOffice, openStrategyBoard, openPrimary, openTeam])
      expect(route).not.toHaveBeenCalled();
  });

  it('never asks to turn on the match-eve report and marks only actual milestones', () => {
    const markup = render();
    for (const banned of ['보고받기', '로 설정하세요', '설정하세요'])
      expect(markup).not.toContain(banned);
    expect(markup).not.toContain('완료 ✓');
    const played = steps(render([goal('debut', true), goal('player-growth', false)]));
    expect(played.map((step) => step.includes('완료 ✓'))).toEqual([
      false,
      false,
      true,
      false,
      false,
    ]);
    const grown = steps(
      render([goal('debut', true), goal('first-win', true), goal('player-growth', true)]),
    );
    expect(grown.map((step) => step.includes('완료 ✓'))).toEqual([false, false, true, false, true]);
  });
});
