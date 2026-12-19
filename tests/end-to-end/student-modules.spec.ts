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

test('tutoring supports authored replies, attachment previews, replay and deletion', async ({
  page,
}) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/edututor');
  await expect(page.getByRole('heading', { name: /Hello, Fahad/ })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Message EduTutor', exact: true })
    .fill('Explain a programming concept');
  await page.getByLabel('Choose attachment filenames for preview').setInputFiles({
    name: 'sample-notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Original sample notes for a UI test'),
  });
  await expect(page.locator('.d-attachment-previews')).toContainText('filename only');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.d-message-assistant')).toContainText('Prepared programming example');
  await expect(page.locator('.d-message-assistant')).toContainText('not a retrieved citation');
  await expect(page.locator('.d-message-user')).toHaveCount(1);
  await expect(page.locator('.d-message-user')).toContainText('sample-notes.txt');
  await page.getByRole('button', { name: 'Regenerate demonstration response' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Prepared example replayed' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New conversation', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Hello, Fahad/ })).toBeVisible();
  const history = page.getByRole('button', { name: 'Open conversation history' });
  if (await history.isVisible()) await history.click();
  await page.getByRole('button', { name: /Delete Explain a programming concept/ }).click();
  await page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Delete this conversation?' }) })
    .getByRole('button', { name: 'Delete conversation', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: /Delete Explain a programming concept/ }),
  ).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('Mentor advances a local roadmap and labels career examples', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/mentor');
  await expect(page.locator('.d-milestone-current')).toContainText('Develop Relevant Skills');
  await page.getByRole('button', { name: 'Mark demo milestone complete' }).click();
  await expect(page.locator('.d-milestone-current')).toContainText('Complete Practical Projects');
  await page.getByRole('tab', { name: 'Career Exploration' }).click();
  await expect(page.getByRole('heading', { name: 'Software Engineer', exact: true })).toBeVisible();
  await expect(page.getByText(/suitability has not been scientifically assessed/)).toBeVisible();
  await page.getByRole('tab', { name: 'Mentor Conversation' }).click();
  await page.getByRole('button', { name: 'Which skills should I develop?' }).click();
  await expect(page.getByRole('textbox', { name: 'Message EduPilot Mentor' })).toHaveValue(
    'Which skills should I develop?',
  );
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('.d-message-assistant')).toContainText(
    'static interface demonstration',
  );
  expect(requests).toEqual([]);
});

test('Academy shares local enrolment, lesson progress and notes', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/academy');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByRole('combobox', { name: 'Filter by course level' }).selectOption('Advanced');
  await expect(page.getByRole('heading', { name: 'Cloud Computing Essentials' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search courses' }).fill('no matching course');
  await expect(page.getByRole('heading', { name: 'No matching courses' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByRole('textbox', { name: 'Search courses' }).fill('Data Analysis & Storytelling');
  await page.getByRole('button', { name: 'Enrol · demo', exact: true }).click();
  await page.getByRole('link', { name: 'Continue Learning', exact: true }).click();
  await expect(page).toHaveURL(/data-storytelling\/lessons\/data-storytelling-1$/);
  await page.getByRole('button', { name: 'Mark as completed · demo' }).click();
  await expect(page.getByRole('button', { name: 'Mark as incomplete' })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Lesson notes' })
    .fill('A local note about checking data quality.');
  await page.getByRole('button', { name: 'Save notes' }).click();
  await page.getByRole('link', { name: 'Next lesson', exact: true }).click();
  await page.getByRole('button', { name: 'About the sample video placeholder' }).click();
  await expect(page.getByRole('dialog')).toContainText('No video or external media is loaded');
  await page.getByRole('button', { name: 'Continue with the written lesson' }).click();
  await page.getByRole('link', { name: 'Previous lesson', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Lesson notes' })).toHaveValue(
    'A local note about checking data quality.',
  );
  await workspaceLink(page, 'Learning Academy');
  await page.getByRole('tab', { name: 'My Learning (4)' }).click();
  await expect(
    page.locator('.d-course-card').filter({ hasText: 'Data Analysis & Storytelling' }),
  ).toContainText('25%');
  expect(requests).toEqual([]);
});

test('Portfolio validates edits, previews changes and confirms deletion', async ({ page }) => {
  const requests = serviceRequests(page);
  await page.goto('/dashboard/portfolio');
  await page.getByRole('button', { name: 'Edit introduction', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Professional headline')
    .fill('Frontend builder — demonstration');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.getByRole('tab', { name: 'Projects (2)' }).click();
  await page.getByRole('button', { name: 'Add project', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Enter a project name with at least 2 characters.')).toBeVisible();
  await page
    .getByRole('dialog')
    .getByLabel('Project name', { exact: true })
    .fill('My local project');
  await page
    .getByRole('dialog')
    .getByLabel('Project description', { exact: true })
    .fill('An original sample project for a frontend interaction test.');
  await page
    .getByRole('dialog')
    .getByLabel(/^Technologies/)
    .fill('React, TypeScript');
  await page
    .getByRole('dialog')
    .getByLabel(/^GitHub URL/)
    .fill('javascript:alert(1)');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('Enter a full http or https URL, or leave this field empty.'),
  ).toBeVisible();
  await page
    .getByRole('dialog')
    .getByLabel(/^GitHub URL/)
    .fill('');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'My local project' })).toBeVisible();
  await page.getByRole('switch', { name: 'Public portfolio preview' }).click();
  await page.getByRole('link', { name: 'Preview Portfolio', exact: true }).click();
  await expect(page.getByText('Frontend builder — demonstration', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My local project' })).toBeVisible();
  await expect(page.getByText(/This portfolio has not been published/)).toBeVisible();
  await page.getByRole('link', { name: 'Edit Portfolio', exact: true }).click();
  await page.getByRole('tab', { name: 'Projects (3)' }).click();
  await page.getByRole('button', { name: 'Delete My local project', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My local project' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete My local project', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove entry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My local project' })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('portfolio education, skills, certificates, experience and links stay local', async ({
  page,
}) => {
  test.setTimeout(90000);
  const requests = serviceRequests(page);
  await page.goto('/dashboard/portfolio');
  await page.getByRole('tab', { name: 'Skills', exact: true }).click();
  await page.getByRole('button', { name: 'Add skill', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog').getByLabel('Skill name')).toBeFocused();
  await page.getByRole('dialog').getByLabel('Skill name').fill('Design systems');
  await page.getByRole('dialog').getByLabel('Skill category').selectOption('Digital');
  await page.getByRole('dialog').getByLabel('Proficiency level').selectOption('Advanced');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await workspaceLink(page, 'My Profile');
  await expect(page.getByText('Design systems', { exact: true })).toBeVisible();
  await workspaceLink(page, 'My Portfolio');
  await page.getByRole('tab', { name: 'Education', exact: true }).click();
  await page.getByRole('button', { name: 'Add education', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Institution', { exact: true })
    .fill('Global Example University');
  await page.getByRole('dialog').getByLabel('Degree or programme').fill('Custom Programme');
  await page.getByRole('dialog').getByLabel('Graduation year').fill('2029');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Global Example University' })).toBeVisible();
  await page.getByRole('tab', { name: 'Certificates', exact: true }).click();
  await page.getByRole('button', { name: 'Add certificate', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Certificate title').fill('Frontend Foundations');
  await page.getByRole('dialog').getByLabel('Issuing organisation').fill('Demonstration Studio');
  await page.getByRole('dialog').getByLabel('Issue date').fill('2026-10-01');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Frontend Foundations' })).toBeVisible();
  await page.getByRole('tab', { name: 'Experience', exact: true }).click();
  await page.getByRole('button', { name: 'Add experience', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Position', { exact: true }).fill('Student designer');
  await page
    .getByRole('dialog')
    .getByLabel('Organisation', { exact: true })
    .fill('Example Society');
  await page
    .getByRole('dialog')
    .getByLabel('Experience description', { exact: true })
    .fill('Designed an original sample student project.');
  await page.getByRole('dialog').getByLabel('Start date', { exact: true }).fill('2026-06');
  await page
    .getByRole('dialog')
    .getByLabel(/^End date/)
    .fill('2026-05');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('End date must be on or after the start date.')).toBeVisible();
  await page
    .getByRole('dialog')
    .getByLabel(/^End date/)
    .fill('');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Student designer' })).toBeVisible();
  await expect(page.locator('.d-portfolio-entry')).toContainText('Present');
  await page.getByRole('tab', { name: 'Social Links', exact: true }).click();
  await page.getByRole('button', { name: 'Edit social links', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel(/^Personal website/)
    .fill('javascript:alert(1)');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('Enter a full http or https URL, or leave this field empty.'),
  ).toBeVisible();
  await page
    .getByRole('dialog')
    .getByLabel(/^Personal website/)
    .fill('https://example.test/portfolio');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByRole('link', { name: /https:\/\/example.test\/portfolio/ }),
  ).toHaveAttribute('href', 'https://example.test/portfolio');
  expect(requests).toEqual([]);
});

test('local image previews and clipboard controls never upload or publish', async ({
  page,
  context,
}) => {
  const requests = serviceRequests(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/dashboard/portfolio');
  await page.getByRole('button', { name: 'Copy demo link', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Demonstration link copied' }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'http://127.0.0.1:3100/dashboard/portfolio/preview',
  );
  await page.getByRole('button', { name: 'Edit introduction', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Choose profile picture', { exact: true })
    .setInputFiles({
      name: 'unsupported.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    });
  await expect(
    page.getByRole('alert').filter({ hasText: 'Choose a PNG, JPEG or WebP image under 2 MB' }),
  ).toBeVisible();
  await page
    .getByRole('dialog')
    .getByLabel('Choose profile picture', { exact: true })
    .setInputFiles({
      name: 'local.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZyQAAAAASUVORK5CYII=',
        'base64',
      ),
    });
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.d-portfolio-hero img')).toHaveAttribute('src', /^blob:/);
  await page.getByRole('link', { name: 'Preview Portfolio', exact: true }).click();
  await expect(page.getByRole('img', { name: /demonstration avatar/ }).last()).toHaveAttribute(
    'src',
    /^blob:/,
  );
  await page.getByRole('link', { name: 'Edit Portfolio', exact: true }).click();
  await page.getByRole('button', { name: 'Reset preview', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reset preview', exact: true })
    .click();
  await expect(page.locator('.d-portfolio-hero img')).toHaveAttribute(
    'src',
    '/illustrations/fahad.svg',
  );
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(requests).toEqual([]);
});

test('MVP routes work without services or horizontal overflow', async ({ page }) => {
  test.setTimeout(120000);
  const requests = serviceRequests(page),
    errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of [
    '/dashboard/edututor',
    '/dashboard/mentor',
    '/dashboard/academy',
    '/dashboard/academy/courses/python-foundations',
    '/dashboard/academy/courses/python-foundations/lessons/python-foundations-1',
    '/dashboard/portfolio',
    '/dashboard/portfolio/preview',
  ]) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${route} at ${width}px`,
      ).toBe(true);
    }
  }
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});
