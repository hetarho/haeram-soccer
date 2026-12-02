// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { World } from '../../../../../../packages/contracts/src/types';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import { partLevel, partTop } from '../../../../../../packages/engine/src/facilities';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import type { ClientState, GameClient } from '../../../runtime/client';
import { officeRead } from '../../../runtime/officeRead';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { openStrategyBoard } from '../../../shared/routing/state';
import { InvestmentView } from './InvestmentView';

vi.mock('../../../entities/office', async (original) => ({
  ...(await original<typeof import('../../../entities/office')>()),
  FacilityArt: () => null,
}));
vi.mock('../../../shared/routing/state', async (original) => ({
  ...(await original<typeof import('../../../shared/routing/state')>()),
  openStrategyBoard: vi.fn(),
}));

let root: Root | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  gameStore.setState(initialClientState, true);
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.mocked(openStrategyBoard).mockClear();
});

/**
 * Opens an investment area's page (→WEB-14) on a stopped clock with its office read; `back` keeps
 * the history entry's state, as returning to the page does.
 */
async function area(w: World, id: string, back = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const view = { world: w, office: officeRead(w), sponsors: [] } as unknown as View;
  gameStore.setState(
    { ...initialClientState, busy: false, processing: false, clockRunning: false, view },
    true,
  );
  history.replaceState(
    back ? history.state : null,
    '',
    `/club-operations?view=investment&area=${id}`,
  );
  const command = vi.fn<GameClient['command']>();
  const client = { command, state: gameStore.getState() } as unknown as GameClient;
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(
      createElement(InvestmentView, { state: gameStore.getState() as ClientState, client }),
    ),
  );
  return { container, command };
}

it('reads each facility area page with one way to its board group and no works control', async () => {
  const w = careerWorld({ seed: 'facility-area-read' });
  w.cash = '100000000000';
  w.stadium = 1;
  w.facilityWorks = { stadium: { to: 2, year: w.year, day: 0 } };
  w.facilityAutoUpgrade = { academy: 'armed' };
  for (const [id, part] of [
    ['firstTeam', 'training'],
    ['youth', 'academy'],
    ['stadium', 'stadium'],
  ] as const) {
    const { container, command } = await area(w, id);
    const facility = container.querySelector<HTMLElement>(`#investment-facility-${part}`)!;
    // The stage and any work under way read; construction and its continuation are on the board.
    expect(facility.textContent).toContain(`${partLevel(w, part)}/${partTop(part)}단계`);
    expect(facility.querySelector('button')).toBeNull();
    expect(facility.querySelector('input')).toBeNull();
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(container.querySelector('[data-control^="facility:"]')).toBeNull();
    if (part === 'stadium') {
      expect(facility.querySelector('[role="status"]')!.textContent).toContain('2단계 공사 중');
      expect(facility.querySelector('progress')).not.toBeNull();
      // The ticket price in force reads beside it, linked to the board's control.
      expect(container.querySelector('[data-strategy-fact="ticket"] dd')!.textContent).not.toBe('');
    } else expect(facility.querySelector('progress')).toBeNull();
    // One 구단주 사무실로 › action opens the board at this area's group.
    const links = container.querySelectorAll<HTMLButtonElement>('[data-office-link]');
    expect(links).toHaveLength(1);
    expect(links[0]!.dataset.officeLink).toBe(id);
    expect(links[0]!.textContent).toBe(korean.messages['copy.ClubNavigation.8647a2ee50']);
    // Its name adds the group: the office menu's back link also leads to the office.
    const title = container.querySelector('header h2')!.textContent;
    expect(links[0]!.getAttribute('aria-label')).toBe(`구단주 사무실로, ${title} 설정`);
    await act(async () => links[0]!.click());
    expect(openStrategyBoard).toHaveBeenCalledExactlyOnceWith(id);
    vi.mocked(openStrategyBoard).mockClear();
    expect(command).not.toHaveBeenCalled();
    await act(async () => root!.unmount());
    root = undefined;
    document.body.replaceChildren();
  }
});

it('links every other board area to its group and leaves the identity page in place', async () => {
  const w = careerWorld({ seed: 'facility-area-links' });
  for (const id of ['coaches', 'scouting', 'community', 'finance'] as const) {
    const { container } = await area(w, id);
    const links = container.querySelectorAll<HTMLButtonElement>('[data-office-link]');
    expect(links).toHaveLength(1);
    await act(async () => links[0]!.click());
    expect(openStrategyBoard).toHaveBeenLastCalledWith(id);
    await act(async () => root!.unmount());
    root = undefined;
    document.body.replaceChildren();
  }
  // 구단 디자인's commissions stay on their page, which has no board group (→WEB-14).
  const { container } = await area(w, 'identity');
  expect(container.querySelector('[data-office-link]')).toBeNull();
});

it('returns focus to 구단주 사무실로 › when its area page comes back, over an older choice link', async () => {
  const w = careerWorld({ seed: 'office-link-focus' });
  const frame = () =>
    act(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    });
  for (const id of ['stadium', 'coaches'] as const) {
    const { container } = await area(w, id);
    // An applied choice's link opened the board from this page earlier (경기장's ticket row).
    const fact = container.querySelector<HTMLButtonElement>('[data-strategy-fact] button')!;
    await act(async () => fact.click());
    expect(history.state.strategyAreaFocus).toEqual({ world: w.id, id: fact.id });
    const link = container.querySelector<HTMLButtonElement>(`#office-link-${id}`)!;
    await act(async () => link.click());
    expect(history.state.strategyAreaFocus).toEqual({ world: w.id, id: `office-link-${id}` });
    expect(openStrategyBoard).toHaveBeenLastCalledWith(id);
    // Back mounts the page again: focus returns to the action that left it.
    await act(async () => root!.unmount());
    document.body.replaceChildren();
    const again = await area(w, id, true);
    await frame();
    expect(document.activeElement).toBe(again.container.querySelector(`#office-link-${id}`));
    await act(async () => root!.unmount());
    root = undefined;
    document.body.replaceChildren();
  }
});
