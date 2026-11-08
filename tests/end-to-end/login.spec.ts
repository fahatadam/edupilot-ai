import { test, expect } from '@playwright/test';

test('login keeps authentication honest and account navigation available', async ({ page }) => {
  await page.goto('/login');
  await expect(page).toHaveTitle('Sign In | EduPilot AI');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome back.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeEnabled();
  await expect(page.getByRole('note', { name: 'Frontend preview' })).toContainText(
    'Fictional example data',
  );
  await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0);
  await page.getByRole('link', { name: /Create an account/ }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel('First name')).toBeVisible();
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole('button', { name: 'Send Reset Link' })).toBeVisible();
});

test('password visibility works by keyboard and retains entered values', async ({ page }) => {
  await page.goto('/login');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('test-only-password');
  await page.getByRole('button', { name: 'Show password' }).focus();
  await page.keyboard.press('Enter');
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('test-only-password');
  await page.keyboard.press('Enter');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('checkbox', { name: 'Remember me' }).check();
  await expect(page.getByRole('checkbox', { name: 'Remember me' })).toBeChecked();
  await expect(page).toHaveURL(/\/login$/);
});

test('invalid inputs show associated errors without an authentication request', async ({
  page,
}) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/auth/login')) requests++;
  });
  await page.goto('/login');
  const email = page.getByLabel('Email address');
  await email.fill('invalid');
  await email.blur();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Password', { exact: true }).focus();
  await page.getByLabel('Password', { exact: true }).blur();
  await expect(page.getByText('Enter your password.')).toBeVisible();
  expect(requests).toBe(0);
});

test('responsive login prioritizes the form and labels sample content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/login');
  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(page.getByLabel('Email address')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeInViewport();
    if (width <= 960) await expect(page.getByRole('complementary')).not.toBeVisible();
    else
      await expect(
        page.getByText('Illustrative preview · fictional data · includes planned features'),
      ).toBeVisible();
  }
  expect(errors).toEqual([]);
});
