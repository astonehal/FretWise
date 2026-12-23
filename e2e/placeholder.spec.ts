import { expect, test } from '@playwright/test';

test('issue 1 AC1: the placeholder page renders with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'FretWise' })).toBeVisible();
  expect(errors).toEqual([]);
});
