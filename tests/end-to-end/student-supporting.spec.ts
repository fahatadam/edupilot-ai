import { test, expect, type Page } from '@playwright/test';

function serviceRequests(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.startsWith('/api/') ||
      /supabase|openai|anthropic|generativelanguage/.test(url.hostname) ||
      ['4000', '8000'].includes(url.port)
    )
      requests.push(request.url());
  });
  return requests;
}
async function workspaceLink(page: Page, name: string) {
  const mobile = page.getByRole('button', { name: 'Open navigation', exact: true });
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

test('profile validates, keeps local changes through navigation and resets drafts', async ({
  page,
}) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/profile');
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.getByLabel('First name', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByText('Enter your first name.')).toBeVisible();
  await page.getByLabel('First name', { exact: true }).fill('Preview');
  await page.getByLabel(/^Phone number/).fill('+234 800 000 0000');
  await page.getByLabel('University or institution', { exact: true }).fill('My Example University');
  await page.getByLabel('Graduation year', { exact: true }).fill('2020');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByText('Graduation year must be on or after admission year.')).toBeVisible();
  await page.getByLabel('Graduation year', { exact: true }).fill('2028');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Profile saved in this preview only' }),
  ).toBeVisible();
  await workspaceLink(page, 'Dashboard');
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening), Preview/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Student profile completion' }),
  ).toHaveAttribute('aria-valuenow', '100');
  await workspaceLink(page, 'My Profile');
  await expect(page.getByLabel('University or institution', { exact: true })).toHaveValue(
    'My Example University',
  );
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.getByLabel('First name', { exact: true }).fill('Unsaved');
  await page.getByRole('button', { name: 'Cancel editing' }).click();
  await expect(page.getByLabel('First name', { exact: true })).toHaveValue('Preview');
  await page.getByRole('button', { name: 'Reset preview', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reset preview', exact: true })
    .click();
  await expect(page.getByLabel('First name', { exact: true })).toHaveValue('Fahad');
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(requests).toEqual([]);
});

test('settings shares theme and privacy preferences across the workspace', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/settings');
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: 'Dark theme' }).check();
  await expect(page.locator('.student-app')).toHaveAttribute('data-theme', 'dark');
  await workspaceLink(page, 'Learning Academy');
  await expect(page.locator('.student-app')).toHaveAttribute('data-theme', 'dark');
  await workspaceLink(page, 'Settings');
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: 'System preference' }).check();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('.student-app')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('.student-app')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('tab', { name: 'Privacy' }).click();
  await page.getByRole('switch', { name: 'Public portfolio', exact: true }).click();
  await expect(
    page.getByText('Nothing is published or discoverable.', { exact: false }),
  ).toBeVisible();
  await workspaceLink(page, 'My Portfolio');
  await expect(page.getByRole('switch', { name: 'Public portfolio preview' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  expect(requests).toEqual([]);
});

test('notifications support read, delete, category and empty states', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/notifications');
  await page.getByRole('tab', { name: 'Unread (3)' }).click();
  await expect(page.locator('.d-notification-list article')).toHaveCount(3);
  await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'You’re all caught up' })).toBeVisible();
  await page.getByRole('tab', { name: 'All notifications (4)' }).click();
  await page.getByRole('combobox', { name: 'Notification category' }).selectOption('Mentor');
  await expect(page.locator('.d-notification-list article')).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Notification category' })
    .selectOption('All categories');
  for (let i = 0; i < 4; i++)
    await page
      .getByRole('button', { name: /^Delete notification:/ })
      .first()
      .click();
  await expect(page.getByRole('heading', { name: 'A little quiet can be nice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});

test('support search, guides and contact form work without sending messages', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/support');
  await page.getByRole('textbox', { name: 'Search help' }).fill('attach');
  await page
    .locator('summary')
    .filter({ hasText: 'What happens when I attach lecture notes?' })
    .click();
  await expect(page.getByText(/does not read the content, upload the file/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Search help' }).fill('no matching support topic');
  await expect(page.getByRole('heading', { name: 'No answers match yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear help search' }).click();
  await page.getByRole('button', { name: 'Preview support message', exact: true }).click();
  await expect(page.getByText('Select a topic.')).toBeVisible();
  await expect(page.getByText('Please include at least 15 characters.')).toBeVisible();
  await page.getByLabel('Topic', { exact: true }).selectOption('Getting started');
  await page
    .getByLabel('Your message', { exact: true })
    .fill('A demonstration enquiry about the student dashboard.');
  await page.getByRole('button', { name: 'Preview support message', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'No ticket was created or email sent' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Your first steps/ }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Review your profile' }).click();
  await expect(page).toHaveURL(/\/dashboard\/profile$/);
  expect(requests).toEqual([]);
});

test('activity search, category, sorting and pagination update the timeline', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/activity');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Activity pagination' })
    .getByRole('button', { name: 'Next', exact: true })
    .click();
  await expect(page.locator('.d-activity-timeline li')).toHaveCount(1);
  await page
    .getByRole('group', { name: 'Filter activity' })
    .getByRole('button', { name: 'Learning', exact: true })
    .click();
  await expect(page.locator('.d-activity-timeline li')).toHaveCount(3);
  await page.getByRole('combobox', { name: 'Sort activity' }).selectOption('oldest');
  await expect(page.locator('.d-activity-timeline li').first()).toContainText(
    'Reviewed a research question',
  );
  await page.getByRole('textbox', { name: 'Search activity' }).fill('no matching activity');
  await expect(page.getByRole('heading', { name: 'No activity matches' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset activity filters' }).click();
  await expect(page.locator('.d-activity-timeline li')).toHaveCount(6);
  expect(requests).toEqual([]);
});

test('all sidebar routes navigate to one responsive frontend shell', async ({ page }) => {
  test.setTimeout(180000);
  const requests = serviceRequests(page),
    errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const routes = [
    ['Dashboard', '/dashboard'],
    ['My Activity', '/dashboard/activity'],
    ['EduTutor', '/dashboard/edututor'],
    ['ResearchMate', '/dashboard/researchmate'],
    ['DataLab', '/dashboard/datalab'],
    ['EduWorkspace', '/dashboard/workspace'],
    ['Learning Academy', '/dashboard/academy'],
    ['EduPilot Mentor', '/dashboard/mentor'],
    ['My Portfolio', '/dashboard/portfolio'],
    ['CareerPilot Soon', '/dashboard/coming-soon/careerpilot'],
    ['OpportunityHub Soon', '/dashboard/coming-soon/opportunityhub'],
    ['EduTalent Network Soon', '/dashboard/coming-soon/edutalent'],
    ['Global Student Network Soon', '/dashboard/coming-soon/global-network'],
    ['My Profile', '/dashboard/profile'],
    ['Settings', '/dashboard/settings'],
    ['Help and Support', '/dashboard/support'],
  ];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard');
  for (const [name, route] of routes) {
    await workspaceLink(page, name!);
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(page.locator('.student-app')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (route!.includes('coming-soon'))
      await expect(
        page.getByText('No workflow or service is available yet.', { exact: false }),
      ).toBeVisible();
  }
  for (const route of [
    '/dashboard/profile',
    '/dashboard/activity',
    '/dashboard/settings',
    '/dashboard/notifications',
    '/dashboard/support',
    '/dashboard/researchmate',
    '/dashboard/datalab',
    '/dashboard/workspace',
    '/dashboard/workspace/documents',
    '/dashboard/workspace/documents/doc-research-proposal',
    '/dashboard/workspace/notes',
    '/dashboard/workspace/tasks',
    '/dashboard/workspace/projects',
    '/dashboard/workspace/calendar',
    '/dashboard/workspace/library',
  ]) {
    await page.goto(route);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${route} at ${width}px`,
      ).toBe(true);
    }
  }
  const invalid = await page.goto('/dashboard/academy/courses/not-a-course');
  expect(invalid?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'This page isn’t in your workspace.' }),
  ).toBeVisible();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});
