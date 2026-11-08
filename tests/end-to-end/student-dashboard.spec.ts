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

test('workspace shell supports responsive navigation, local search and dropdowns', async ({
  page,
}) => {
  const requests = serviceRequests(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dashboard');
  await expect(page.getByRole('note', { name: 'Frontend preview' })).toBeVisible();
  const menu = page.getByRole('button', { name: 'Open navigation', exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await expect(
      page.getByRole('dialog').getByRole('navigation', { name: 'Student navigation' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();
  } else {
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
  }
  await page.getByRole('button', { name: /Search (your )?workspace/ }).click();
  await page.getByRole('textbox', { name: 'Search workspace', exact: true }).fill('Python');
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Python for Problem Solvers/ }),
  ).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Search workspace', exact: true })
    .fill('No matching result');
  await expect(page.getByRole('heading', { name: 'No matches yet' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Notifications, 3 unread/ }).click();
  await page.getByRole('menuitem', { name: 'Mark all as read' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open profile menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign Out · demo' }).click();
  await expect(page.getByRole('heading', { name: 'Sign out — interface preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep exploring' }).click();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('workspace shell fits phone, tablet and desktop widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('dashboard overview shows derived progress and honest opportunity previews', async ({
  page,
}, testInfo) => {
  const requests = serviceRequests(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening), Fahad/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Student profile completion' }),
  ).toHaveAttribute('aria-valuenow', '94');
  await expect(
    page.getByRole('heading', { name: 'Your Personal Development Roadmap' }),
  ).toBeVisible();
  await page.getByRole('combobox', { name: 'Activity chart period' }).selectOption('30');
  await expect(
    page.getByRole('img', { name: /demonstration learning activities over 30 days/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Frontend Learning Internship/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Not a verified listing');
  await expect(page.getByRole('dialog')).toContainText('No vacancy or application is available');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `test-results/dashboard-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(requests).toEqual([]);
});
