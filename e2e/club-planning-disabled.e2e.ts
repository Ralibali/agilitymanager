import { expect, test } from '@playwright/test';
test('club planning stays closed and makes no planning requests before enablement', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (request.url().includes('club_planning_')) requests.push(request.url()); });
  await page.goto('/klubbplanering');
  await expect(page.getByRole('heading', { name: 'Klubbplaneringen är inte öppnad ännu', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Klubbplanering', exact: true })).toHaveCount(0);
  expect(requests).toEqual([]);
});
