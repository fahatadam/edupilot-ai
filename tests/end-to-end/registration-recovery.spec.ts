import { test, expect, type Page } from '@playwright/test';
async function personal(page: Page) {
  await page.getByLabel(/^First name/).fill('Amina');
  await page.getByLabel(/^Last name/).fill('Yusuf');
  await page.getByLabel(/^Phone number/).fill('+2348012345678');
  await page.getByLabel(/^Email address/).fill('amina.yusuf@example.test');
  await page.getByLabel(/^Password\s*\*?$/).fill('FixtureStrong1!');
  await page.getByLabel(/^Confirm password/).fill('FixtureStrong1!');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Academic information' })).toBeVisible();
}
async function academic(page: Page) {
  await page.getByLabel(/^Country/).fill('Japan');
  await page.getByLabel(/^University or institution/).fill('A student-entered university');
  await page.getByLabel(/^Faculty/).fill('Science');
  await page.getByLabel(/^Department or course of study/).fill('Environmental Studies');
  await page.getByLabel(/^Degree\/programme/).selectOption('Other');
  await page.getByLabel(/^Your degree\/programme/).fill('Professional Certificate');
  await page.getByLabel(/^Current academic level/).selectOption('Other');
  await page.getByLabel(/^Your academic level/).fill('Year seven');
  await page.getByLabel(/^Expected graduation year/).fill(String(new Date().getUTCFullYear() + 3));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Interests & development goals' })).toBeVisible();
}
test('all registration steps preserve custom academic data and selected preferences', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await expect(page).toHaveTitle('Create Your Account | EduPilot AI');
  await personal(page);
  await expect(
    page.locator('datalist#registration-institutions option[value="Federal University Dutse"]'),
  ).toHaveCount(1);
  await academic(page);
  await page.getByRole('checkbox', { name: 'Artificial Intelligence', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Data Science', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Build real-world projects', exact: true }).check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your account, your preferences' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Decide later' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /optional product updates/ })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Create My Account' })).toBeEnabled();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(
    page.getByRole('checkbox', { name: 'Artificial Intelligence', exact: true }),
  ).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Data Science', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByLabel(/^Your degree\/programme/)).toHaveValue('Professional Certificate');
  await expect(page.getByLabel(/^Your academic level/)).toHaveValue('Year seven');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByLabel(/^First name/)).toHaveValue('Amina');
  await expect(page.getByLabel(/^Password\s*\*?$/)).toHaveValue('FixtureStrong1!');
  expect(errors).toEqual([]);
});
test('registration validation and keyboard password controls are accessible', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText('Enter your first name.')).toBeVisible();
  await expect(page.getByLabel(/^First name/)).toBeFocused();
  await page.getByLabel(/^Password\s*\*?$/).fill('Weak1!');
  await expect(page.getByRole('progressbar', { name: 'Password strength' })).toHaveAttribute(
    'aria-valuenow',
    '4',
  );
  await page.getByLabel(/^Confirm password/).fill('Different1!');
  await page.getByLabel(/^Confirm password/).blur();
  await expect(page.getByText('Your passwords do not match.')).toBeVisible();
  await page.getByRole('button', { name: 'Show password', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel(/^Password\s*\*?$/)).toHaveAttribute('type', 'text');
  await expect(page.getByLabel(/^Confirm password/)).toHaveAttribute('type', 'password');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel(/^Password\s*\*?$/)).toHaveAttribute('type', 'password');
});
test('optional interests can be skipped and policies remain available by keyboard', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url());
  });
  await page.goto('/register');
  await personal(page);
  await academic(page);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Terms of Service', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Current pilot disclosure');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button', { name: 'Privacy Policy', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Academic profiles, contact details');
  await page.keyboard.press('Escape');
  await page.getByRole('checkbox', { name: 'I agree to the Terms of Service' }).check();
  await page.getByRole('checkbox', { name: 'I have read the Privacy Policy' }).check();
  await expect(page.getByRole('checkbox', { name: /optional product updates/ })).not.toBeChecked();
  await page.getByRole('button', { name: 'Create My Account' }).click();
  await expect(page.getByText('Registration preview complete')).toBeVisible();
  await expect(page.getByText(/No account has been created/)).toBeVisible();
  await page.getByRole('link', { name: 'Go to Email Verification' }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  await expect(page.getByText('amina.yusuf@example.test', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Resend Verification Email' }).click();
  await expect(page.getByRole('status')).toContainText('No verification email was sent');
  await expect(page.getByRole('button', { name: /Resend available in/ })).toBeDisabled();
  expect(requests).toEqual([]);
});
test('verification notices never substitute for confirmed provider state', async ({ page }) => {
  await page.goto('/verify-email?notice=verified');
  await expect(page.getByRole('heading', { name: 'Verify Your Email Address' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Email Is Verified' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
  await expect(page.getByRole('note', { name: 'Frontend preview' })).toBeVisible();
  await page.goto('/verify-email?notice=invalid-link');
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'invalid, expired or already used',
  );
  await page.getByRole('link', { name: 'Back to login' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
test('frontend password recovery validates email and does not claim delivery', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/auth/forgot-password')) requests++;
  });
  await page.goto('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  await page.getByLabel(/^Email address/).fill('invalid');
  await page.getByLabel(/^Email address/).blur();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send Reset Link' })).toBeEnabled();
  await page.getByRole('button', { name: 'Send Reset Link' }).click();
  expect(requests).toBe(0);
  await expect(page.getByRole('heading', { name: 'Check Your Inbox' })).toHaveCount(0);
});
test('missing recovery links provide a safe and usable path to request another', async ({
  page,
}) => {
  await page.goto('/reset-password?notice=invalid-link');
  await expect(page.getByRole('heading', { name: 'Let’s get you a new link' })).toBeVisible();
  await expect(page.getByLabel(/^New password/)).toHaveCount(0);
  await page.getByRole('link', { name: 'Request a New Reset Link' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});
test('authentication layouts stay usable from 320px phones to wide desktop screens', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/register', '/verify-email', '/forgot-password', '/reset-password']) {
    await page.goto(route);
    for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (width <= 960) await expect(page.getByRole('complementary')).not.toBeVisible();
    }
  }
});
