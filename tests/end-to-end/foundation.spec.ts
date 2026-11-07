import { test, expect } from '@playwright/test';
test('landing page presents a connected learning journey', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Big ambitions/ })).toBeVisible();
  await page.getByRole('link', { name: 'Start your journey' }).click();
  await expect(page).toHaveURL(/register/);
  await expect(page.getByLabel('Full name')).toBeVisible();
});
test('unauthenticated students are redirected to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
});
test('mobile navigation preserves access to registration', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Get started' })).toBeVisible();
});
