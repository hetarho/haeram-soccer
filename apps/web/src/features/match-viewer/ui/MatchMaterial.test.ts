// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { setLocaleFormatters } from '../../../presentation/format';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import { MatchMaterial } from './MatchMaterial';

const ko = createLoadedLocale(
  validateRegistry(registry, 'locale'),
  korean as LocalePack,
  korean as LocalePack,
);
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setTextLocale(ko);
  setLocaleFormatters(ko.formatters);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  setTextLocale();
  setLocaleFormatters();
  vi.unstubAllGlobals();
});
describe('missing post-match material', () => {
  it('shows why current-season and earlier-season maps are unavailable without a false touch caption', async () => {
    const currentWorld = { year: 1950 } as World;
    const unwatched = { year: 1950 } as MatchRecord;
    await act(async () =>
      root.render(createElement(MatchMaterial, { record: unwatched, w: currentWorld })),
    );
    expect(container.textContent).toContain('이 경기는 관전하지 않아 지도가 없어요.');
    expect(container.textContent).not.toContain('최다 터치');

    const older = { ...unwatched, year: 1949 };
    await act(async () =>
      root.render(createElement(MatchMaterial, { record: older, w: currentWorld })),
    );
    expect(container.textContent).toContain('경기 지도는 시즌이 끝나면 보관하지 않아요.');
  });
});
