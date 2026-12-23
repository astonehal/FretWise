import { expect, test } from '@playwright/test';

test('issue 1 AC1: the placeholder page is rendered by React with no console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await page.goto('/', { waitUntil: 'networkidle' });

  // The served HTML has no FretWise heading of its own, so the one on screen comes from script.
  expect(await response?.text()).not.toMatch(/<h1/i);
  await expect(page.locator('#root').getByRole('heading', { level: 1 })).toHaveText('FretWise');
  await expect(page.getByRole('heading', { level: 1, name: 'FretWise' })).toBeVisible();
  await expect(page).toHaveTitle('FretWise');
  expect(errors).toEqual([]);
});
