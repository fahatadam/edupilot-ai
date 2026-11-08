import { test, expect, type Page } from '@playwright/test';

function observeServices(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.startsWith('/api/') ||
      url.hostname.includes('supabase') ||
      url.port === '4000' ||
      url.port === '8000'
    )
      requests.push(request.url());
  });
  return requests;
}

async function workspaceLink(page: Page, name: string) {
  const mobile = page.getByRole('button', { name: 'Open navigation' });
  if (await mobile.isVisible()) {
    await mobile.click();
    await page.getByRole('dialog').getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  } else
    await page
      .getByRole('navigation', { name: 'Student navigation' })
      .getByRole('link', { name, exact: true })
      .click();
}

test('student pages open directly without service requests or browser errors', async ({ page }) => {
  test.setTimeout(60000);
  const requests = observeServices(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of [
    '/dashboard',
    '/profile',
    '/onboarding',
    '/academy',
    '/portfolio',
    '/edututor',
    '/mentor',
    '/settings',
    '/modules/researchmate',
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(route + '$'));
    await expect(page.getByRole('note', { name: 'Frontend preview' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('profile changes survive navigation and reset with the preview workspace', async ({
  page,
}) => {
  const requests = observeServices(page);
  await page.goto('/profile');
  await page.getByLabel('Full name', { exact: true }).fill('Preview Student');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText('Profile updated in this preview only');
  await workspaceLink(page, 'Overview');
  await expect(page.getByRole('heading', { name: 'Welcome, Preview.' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset preview' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Amina.' })).toBeVisible();
  await workspaceLink(page, 'My profile');
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Amina Yusuf');
  expect(requests).toEqual([]);
});

test('example courses support search, filters, pagination and local selection', async ({
  page,
}) => {
  const requests = observeServices(page);
  await page.goto('/academy');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByLabel('Filter by course level').selectOption('advanced');
  await expect(page.getByRole('heading', { name: 'Cloud Architecture Essentials' })).toBeVisible();
  await page.getByLabel('Search courses').fill('No matching example');
  await expect(page.getByRole('heading', { name: 'No matching courses.' })).toBeVisible();
  await page.getByLabel('Filter by course level').selectOption('all');
  await page.getByLabel('Search courses').fill('Web Development');
  await page.getByRole('button', { name: 'Enrol in course' }).click();
  await expect(page.getByRole('button', { name: 'Selected in preview' })).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('No enrolment has been created');
  await workspaceLink(page, 'Overview');
  await expect(page.locator('.stat-card').filter({ hasText: 'Courses selected' })).toContainText(
    '1',
  );
  await workspaceLink(page, 'Learning Academy');
  await expect(page.getByRole('button', { name: 'Selected in preview' })).toBeDisabled();
  expect(requests).toEqual([]);
});

test('portfolio creation and deletion update local data without publishing', async ({ page }) => {
  const requests = observeServices(page);
  await page.goto('/portfolio');
  await page.getByRole('button', { name: 'Add a project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Project title').fill('My preview project');
  await dialog
    .getByLabel('What did you build or learn?')
    .fill('A fictional project for a frontend design review.');
  await dialog.getByLabel('Visibility', { exact: true }).selectOption('public');
  await dialog.getByRole('button', { name: 'Save project' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('status')).toContainText('Nothing has been published');
  const card = page
    .locator('.tool-card')
    .filter({ has: page.getByRole('heading', { name: 'My preview project' }) });
  await expect(card).toContainText('Public preview');
  await card.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete project' }).click();
  await expect(page.getByRole('heading', { name: 'My preview project' })).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.tool-card')).toHaveCount(2);
  expect(requests).toEqual([]);
});

test('conversation preview displays user messages without AI responses', async ({ page }) => {
  const requests = observeServices(page);
  await page.goto('/edututor');
  await page
    .getByLabel('Message EduTutor')
    .fill('An example student question for the design review');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.message-user')).toContainText('An example student question');
  await expect(page.locator('.message-assistant')).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'No AI response is generated' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New conversation' }).click();
  await expect(
    page.getByRole('heading', { name: 'What would you like to understand?' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'An example student question for the design review', exact: true })
    .click();
  await expect(page.locator('.message-user')).toHaveCount(1);
  expect(requests).toEqual([]);
});

test('login and recovery previews never authenticate, send email or update passwords', async ({
  page,
}) => {
  const requests = observeServices(page);
  await page.goto('/login');
  await page.getByLabel('Email address').fill('student@example.test');
  await page.getByLabel('Password', { exact: true }).fill('FixtureStrong1!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/forgot-password');
  await page.getByLabel(/^Email address/).fill('student@example.test');
  await page.getByRole('button', { name: 'Send Reset Link' }).click();
  await expect(page.getByRole('heading', { name: 'Check Your Inbox — Preview' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('No password reset email was sent');
  await page.getByRole('link', { name: 'Preview New Password Form' }).click();
  await page.getByLabel(/^New password/).fill('FixtureStrong1!');
  await page.getByLabel(/^Confirm new password/).fill('Different1!');
  await page.getByRole('button', { name: 'Update Password' }).click();
  await expect(page.getByText('Your passwords do not match.')).toBeVisible();
  await page.getByLabel(/^Confirm new password/).fill('FixtureStrong1!');
  await page.getByRole('button', { name: 'Update Password' }).click();
  await expect(
    page.getByRole('heading', { name: 'Password Reset Preview Complete.' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText('No account password has been changed');
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('the preview gateways refuse real auth and backend requests', async ({ request }) => {
  const backend = await request.get('/api/backend/v1/students/me');
  const auth = await request.post('/api/auth/register', {
    headers: { Origin: 'http://127.0.0.1:3100' },
    data: {},
  });
  for (const response of [backend, auth]) {
    expect(response.status()).toBe(503);
    expect((await response.json()).error.code).toBe('FRONTEND_PREVIEW');
  }
});

test('student layouts remain usable on phones, tablets and desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of [
    '/dashboard',
    '/profile',
    '/academy',
    '/portfolio',
    '/edututor',
    '/settings',
  ]) {
    await page.goto(route);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await expect(page.getByRole('button', { name: 'Reset preview' })).toBeVisible();
    }
  }
});
