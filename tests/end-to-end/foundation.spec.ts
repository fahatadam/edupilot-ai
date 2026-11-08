import { test, expect } from '@playwright/test';
test('landing page presents a connected learning journey', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Your future starts/ })).toBeVisible();
  await page.getByRole('link', { name: 'Get Started — It’s Free', exact: true }).click();
  await expect(page).toHaveURL(/register/);
  await expect(page.getByLabel('First name')).toBeVisible();
});
test('the frontend preview dashboard opens without an account', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('note', { name: 'Frontend preview' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening), Fahad/ }),
  ).toBeVisible();
});
test('navigation menus reach the platform and close after selection', async ({
  page,
  viewport,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Get Started', exact: true })).toBeVisible();
  if (viewport && viewport.width <= 1050) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('link', { name: 'Platform', exact: true }).click();
    await expect(dialog).not.toBeVisible();
  } else {
    await page.getByRole('button', { name: 'Platform' }).click();
    await page.getByRole('menuitem', { name: /Explore all 11 modules/ }).click();
    await expect(page.getByRole('menu')).not.toBeVisible();
  }
  await expect(page).toHaveURL(/#modules$/);
  await expect(page.getByRole('heading', { name: /Powerful tools/ })).toBeInViewport();
});

test('ecosystem selection explains planned opportunity discovery', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Real opportunities/ }).click();
  const detail = page.locator('#ecosystem-detail');
  await expect(detail).toContainText('OpportunityHub · coming soon');
  await expect(detail).toContainText('traceable official sources');
  await expect(page.getByRole('button', { name: /Real opportunities/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('module details expose availability and preserve keyboard dismissal', async ({ page }) => {
  await page.goto('/');
  await page.locator('#module-researchmate').getByRole('button', { name: 'Learn more' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'ResearchMate' })).toBeVisible();
  await expect(dialog).toContainText('Coming soon');
  await expect(dialog).toContainText('No invented papers');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('example mentor roadmap tabs change the displayed plan', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Example career path' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Explore software engineering');
  await page.getByRole('tab', { name: 'Example semester goals' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Build a campus study planner');
});

test('footer policies and FAQs communicate actual privacy boundaries', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Can my university read my AI conversations?', { exact: true }).click();
  await expect(page.locator('#faq details[open]')).toContainText('not automatically accessible');
  await page.getByRole('button', { name: 'Terms of Service', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Public service terms are in preparation');
});

test('responsive landing retains content without horizontal overflow or missing anchors', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  const missing = await page
    .locator('a[href^="#"]')
    .evaluateAll((anchors) =>
      anchors
        .map((anchor) => anchor.getAttribute('href'))
        .filter((href) => href && !document.getElementById(href.slice(1))),
    );
  expect(missing).toEqual([]);
  await expect(page).toHaveTitle(/Your Academic Journey/);
});
