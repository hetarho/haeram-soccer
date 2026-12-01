import { clubhouseDate, openLeague } from './competition-navigation';
import { closeMatchDetails, openMatchDetails, watchNext } from './watch';
import { configureResponsibilities, delegateSales } from './events';
import { chooseOption } from './select';
import { expect, test } from '@playwright/test';
import { horizontalOverflow } from './layout';
import { startCareer } from './start';
test.use({ viewport: { width: 390, height: 844 } });

test('opens an own match material from its report and from the fixture notebook', async ({
  page,
}) => {
  await page.goto('/');
  await startCareer(page);
  await delegateSales(page);
  await watchNext(page, { manual: true });
  await page.getByRole('button', { name: '결과 보기', exact: true }).click();
  const details = await openMatchDetails(page);
  const report = details.getByRole('region', { name: '경기 분석 리포트', exact: true });
  await expect(report).toBeVisible();
  const date = await page.getByTestId('game-date').innerText();

  // From the final analysis (→WEB-84): the two retained materials, with the shot map first.
  await report.getByRole('button', { name: '경기 자료', exact: true }).click();
  const material = report.getByRole('region', { name: '경기 자료', exact: true });
  const tabs = material.getByRole('tablist', { name: '경기 자료 보기' }).getByRole('tab');
  await expect(tabs).toHaveText(['슛 지도', '전술 해설']);
  expect(await material.getByTestId('shot-dot').count()).toBeGreaterThan(0);
  const pitch = material.getByTestId('material-pitch');
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: width === 360 ? 740 : 844 });
    const box = (await pitch.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(1.9, 1);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  }
  await tabs.nth(1).click();
  await expect(material).toContainText('세트피스');
  await expect(material.getByRole('table')).toContainText('되찾기');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  // From a completed row of the own fixture notebook.
  await closeMatchDetails(page);
  await openLeague(page);
  await page.getByRole('tab', { name: '일정·결과', exact: true }).click();
  await page
    .getByRole('group', { name: '일정·결과 보기' })
    .getByRole('button', { name: '우리 경기', exact: true })
    .click();
  const notebook = page.getByRole('region', { name: '우리 팀 일정 노트', exact: true });
  await chooseOption(
    notebook.getByRole('combobox', { name: '일정 진행 상태', exact: true }),
    'completed',
  );
  await notebook.getByRole('button', { name: '경기 자료', exact: true }).first().click();
  const sheet = page.getByRole('dialog', { name: '일정 경기 자료' });
  await expect(sheet.getByRole('tab')).toHaveCount(2);
  expect(await sheet.getByTestId('shot-dot').count()).toBeGreaterThan(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await sheet.getByRole('button', { name: '창 닫기', exact: true }).click();
  // Reading the material changes nothing in the world.
  await expect(await clubhouseDate(page)).toHaveText(date);
});

test('explains missing maps for an own match settled by automatic play', async ({ page }) => {
  await page.goto('/');
  await startCareer(page);
  await configureResponsibilities(page, {
    observations: { matchEve: false, windowOpen: false },
  });
  const pace = page.getByRole('combobox', { name: '자동 진행 배속', exact: true });
  await chooseOption(pace, 'x10');
  await page.getByRole('button', { name: '자동 진행 시작', exact: true }).click();
  const round = page.getByTestId('game-round');
  await expect
    .poll(async () => Number((await round.innerText()).split('/')[0]!.trim()), {
      timeout: 60000,
    })
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: '자동 진행 정지', exact: true }).click();

  await openLeague(page);
  await page.getByRole('tab', { name: '일정·결과', exact: true }).click();
  await page
    .getByRole('group', { name: '일정·결과 보기' })
    .getByRole('button', { name: '우리 경기', exact: true })
    .click();
  const notebook = page.getByRole('region', { name: '우리 팀 일정 노트', exact: true });
  await chooseOption(
    notebook.getByRole('combobox', { name: '일정 진행 상태', exact: true }),
    'completed',
  );
  const fixture = notebook.getByTestId('fixture-card').first();
  await expect(fixture).toContainText('이 경기는 관전하지 않아 지도가 없어요.');
  await fixture.getByRole('button', { name: '이 경기 분석 보기' }).click();
  const report = page.getByRole('dialog', { name: '일정 경기 분석' });
  await expect(report).toContainText('이 경기는 관전하지 않아 지도가 없어요.');
});
