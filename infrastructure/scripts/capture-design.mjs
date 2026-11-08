import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:net';

const root = path.resolve(import.meta.dirname, '../..');
const webRoot = path.join(root, 'apps/web');
const require = createRequire(path.join(webRoot, 'package.json'));
const next = require.resolve('next/dist/bin/next');
const output = path.join(root, 'docs/design/screenshots');
const dashboardOnly = process.argv.includes('--dashboard-only');
const routes = dashboardOnly
  ? [
      ['dashboard', '/dashboard'],
      ['edututor', '/dashboard/edututor'],
      ['mentor', '/dashboard/mentor'],
      ['academy', '/dashboard/academy'],
      ['lesson', '/dashboard/academy/courses/python-foundations/lessons/python-foundations-1'],
      ['portfolio', '/dashboard/portfolio/preview'],
      ['profile', '/dashboard/profile'],
      ['settings', '/dashboard/settings'],
      ['coming-soon', '/dashboard/coming-soon/researchmate'],
    ]
  : process.argv.includes('--landing-only')
    ? [['landing', '/']]
    : process.argv.includes('--login-only')
      ? [['login', '/login']]
      : process.argv.includes('--auth-only')
        ? [
            ['register', '/register'],
            ['verify-email', '/verify-email'],
            ['forgot-password', '/forgot-password'],
            ['reset-password', '/reset-password'],
          ]
        : [
            ['landing', '/'],
            ['login', '/login'],
            ['register', '/register'],
            ['verify-email', '/verify-email'],
            ['forgot-password', '/forgot-password'],
            ['reset-password', '/reset-password'],
          ];
const reservation = createServer();
await new Promise((resolve, reject) => {
  reservation.once('error', reject);
  reservation.listen(0, '127.0.0.1', resolve);
});
const address = reservation.address();
if (!address || typeof address === 'string')
  throw new Error('A capture port could not be allocated.');
const port = address.port;
await new Promise((resolve, reject) =>
  reservation.close((error) => (error ? reject(error) : resolve())),
);
// Production start runs in one process, so temporary capture servers shut down cleanly.
const server = spawn(
  process.execPath,
  [next, 'start', '--port', String(port), '--hostname', '127.0.0.1'],
  {
    cwd: webRoot,
    windowsHide: true,
    stdio: 'ignore',
    // Public design references contain no account or private student records.
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '' },
  },
);
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) throw new Error('The design capture server could not start.');
    try {
      ready = (await fetch(`http://127.0.0.1:${port}`)).ok;
    } catch {
      /* Wait for Next.js startup. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('The design capture server did not become ready.');
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  for (const [device, viewport] of [
    ['desktop', { width: 1440, height: 1000 }],
    ['mobile', { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    for (const [name, route] of routes) {
      await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle' });
      if (dashboardOnly) await page.getByRole('note', { name: 'Frontend preview' }).waitFor();
      if (dashboardOnly && name === 'dashboard') {
        await page.locator('.d-today time[datetime]').waitFor({ state: 'attached' });
        await page.locator('.d-chart .recharts-surface').waitFor();
      }
      await page.screenshot({ path: path.join(output, `${name}-${device}.png`), fullPage: true });
      if (name === 'landing') {
        await page.screenshot({ path: path.join(output, `landing-hero-${device}.png`) });
      }
      console.log(`Captured ${name} at ${viewport.width}px.`);
      if (dashboardOnly && name === 'settings') {
        await page.getByRole('tab', { name: 'Appearance' }).click();
        await page.getByRole('radio', { name: 'Dark theme' }).check();
        for (const button of await page.getByRole('button', { name: 'Dismiss notification' }).all())
          await button.click();
        await page.screenshot({
          path: path.join(output, `settings-dark-${device}.png`),
          fullPage: true,
        });
        console.log(`Captured dark settings at ${viewport.width}px.`);
      }
    }
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
