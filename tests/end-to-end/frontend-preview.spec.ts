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
  test.setTimeout(120000);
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
    '/dashboard/researchmate',
    '/dashboard/workspace',
    '/dashboard/workspace/documents',
    '/dashboard/workspace/notes',
    '/dashboard/workspace/tasks',
    '/dashboard/workspace/projects',
    '/dashboard/workspace/calendar',
    '/dashboard/workspace/library',
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(route + '$'));
    await expect(page.getByRole('note', { name: 'Frontend preview' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  const mobile = page.getByRole('button', { name: 'Open navigation', exact: true });
  if (await mobile.isVisible()) await mobile.click();
  await expect(
    page
      .getByRole('navigation', { name: 'Student navigation' })
      .getByRole('link', { name: 'EduWorkspace', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('legacy profile changes survive navigation and reset with the preview workspace', async ({
  page,
}) => {
  const requests = observeServices(page);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.getByLabel('First name', { exact: true }).fill('Preview');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Profile saved in this preview only' }),
  ).toBeVisible();
  await workspaceLink(page, 'Dashboard');
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening), Preview/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reset preview', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reset preview', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening), Fahad/ }),
  ).toBeVisible();
  await workspaceLink(page, 'My Profile');
  await expect(page.getByLabel('First name', { exact: true })).toHaveValue('Fahad');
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
  await page.getByLabel('Filter by course level').selectOption('Advanced');
  await expect(page.getByRole('heading', { name: 'Cloud Computing Essentials' })).toBeVisible();
  await page.getByLabel('Search courses').fill('No matching example');
  await expect(page.getByRole('heading', { name: 'No matching courses' })).toBeVisible();
  await page.getByLabel('Filter by course level').selectOption('All levels');
  await page.getByLabel('Search courses').fill('Data Analysis & Storytelling');
  await page.getByRole('button', { name: 'Enrol · demo', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Continue Learning', exact: true })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'No real enrolment was created' }),
  ).toBeVisible();
  await workspaceLink(page, 'Dashboard');
  await workspaceLink(page, 'Learning Academy');
  await page.getByRole('tab', { name: 'My Learning (4)' }).click();
  await expect(
    page.locator('.d-course-card').filter({ hasText: 'Data Analysis & Storytelling' }),
  ).toContainText('0%');
  expect(requests).toEqual([]);
});

test('portfolio creation and deletion update local data without publishing', async ({ page }) => {
  const requests = observeServices(page);
  await page.goto('/portfolio');
  await page.getByRole('tab', { name: 'Projects (2)' }).click();
  await page.getByRole('button', { name: 'Add project', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Project name', { exact: true }).fill('My preview project');
  await dialog
    .getByLabel('Project description', { exact: true })
    .fill('A fictional project for a frontend design review.');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Nothing has been published' }),
  ).toBeVisible();
  await page.getByRole('switch', { name: 'Public portfolio preview' }).click();
  await expect(page.getByRole('switch', { name: 'Public portfolio preview' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  const card = page
    .locator('.d-project-card')
    .filter({ has: page.getByRole('heading', { name: 'My preview project' }) });
  await card.getByRole('button', { name: 'Delete My preview project', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Delete My preview project', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove entry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My preview project' })).toHaveCount(0);
  await page.reload();
  await page.getByRole('tab', { name: 'Projects (2)' }).click();
  await expect(page.locator('.d-project-card')).toHaveCount(2);
  await expect(page.getByRole('switch', { name: 'Public portfolio preview' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  expect(requests).toEqual([]);
});

test('legacy conversation workspace labels authored examples and retains local history', async ({
  page,
}) => {
  const requests = observeServices(page);
  await page.goto('/edututor');
  await page
    .getByLabel('Message EduTutor')
    .fill('An example student question for the design review');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.d-message-user')).toContainText('An example student question');
  await expect(page.locator('.d-message-assistant')).toContainText('Prepared demonstration');
  await expect(page.locator('.d-message-assistant')).toContainText('authored sample content');
  await page.getByRole('button', { name: 'New conversation', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Hello, Fahad/ })).toBeVisible();
  const history = page.getByRole('button', { name: 'Open conversation history' });
  if (await history.isVisible()) await history.click();
  await page.getByRole('button', { name: /^An example student question/ }).click();
  await expect(page.locator('.d-message-user')).toHaveCount(1);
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
  test.setTimeout(120000);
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
