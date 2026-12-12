import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const output = path.resolve('../docs/auth-ui-qa');
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const assert = (value, message) => { if (!value) throw new Error(message); };
const problems = [];
const checks = [];
try {
  for (const mode of ['light', 'dark']) {
    for (const width of [320, 390, 768, 1366]) {
      const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, deviceScaleFactor: 1 });
      await context.addInitScript((selected) => localStorage.setItem('quickbite-theme', selected), mode);
      const page = await context.newPage();
      page.on('pageerror', (error) => problems.push(`${mode}/${width}: ${error.message}`));
      for (const route of ['login', 'register']) {
        await page.goto(`http://127.0.0.1:5176/${route}`, { waitUntil: 'domcontentloaded' });
        await page.locator('.login-glass-card').waitFor();
        const layout = await page.evaluate(() => {
          const card = document.querySelector('.login-glass-card');
          const outer = document.querySelector('.login-form-area');
          const cardRect = card.getBoundingClientRect();
          const visualRect = document.querySelector('.login-visual').getBoundingClientRect();
          return { width: document.documentElement.scrollWidth, viewport: innerWidth,
            theme: document.documentElement.dataset.theme,
            inner: getComputedStyle(card).backgroundColor,
            blur: getComputedStyle(outer).backdropFilter,
            mediaGap: Math.max(visualRect.left - cardRect.right, cardRect.left - visualRect.right) };
        });
        assert(layout.width <= layout.viewport, `${route} ${mode} ${width} overflows`);
        assert(layout.theme === mode, `${route} ${mode} ${width} theme mismatch`);
        const alpha = layout.inner.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/)?.[1];
        assert(alpha === undefined || Number(alpha) === 1, `${route} form is transparent`);
        assert(layout.blur !== 'none', `${route} glass blur missing`);
        if (width > 980) assert(layout.mediaGap >= 0, `${route} commercial overlaps the form`);
        await page.screenshot({ path: path.join(output, `${route}-${mode}-${width}.png`), fullPage: true });
        checks.push(`${route}-${mode}-${width}`);
        if (width === 320) {
          assert(await page.locator('.login-visual video').count() === 0, `${route} mobile downloaded video`);
          assert(await page.locator('.login-visual img').count() === 1, `${route} mobile poster missing`);
        }
        if (route === 'register' && width <= 768) {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          const visible = await page.evaluate(() => {
            const submit = document.querySelector('.register-submit').getBoundingClientRect();
            const nav = document.querySelector('.navbar .nav-links').getBoundingClientRect();
            return submit.bottom <= nav.top && submit.top >= 0;
          });
          assert(visible, `register submit is covered by mobile navigation at ${width}`);
        }
        if (route === 'login' && width === 390) {
          await page.getByRole('button', { name: 'Login', exact: true }).click();
          assert(await page.locator('.field-error').count() === 2, 'login validation missing');
          await page.screenshot({ path: path.join(output, `login-error-${mode}-390.png`) });
          await page.locator('#login-password').fill('demo-password');
          await page.getByRole('button', { name: 'Show password' }).click();
          assert(await page.locator('#login-password').getAttribute('type') === 'text', 'password visibility failed');
        }
      }
      if (width === 390) {
        await page.reload();
        assert(await page.evaluate((selected) => document.documentElement.dataset.theme === selected, mode), 'theme preference did not survive refresh');
        await page.getByRole('button', { name: 'Customize profile' }).click();
        const dialog = page.getByRole('dialog', { name: 'Customize profile' });
        await dialog.waitFor();
        await page.locator('.profile-dialog-close').focus();
        await page.keyboard.press('Shift+Tab');
        assert(await page.locator('.profile-dialog-apply').evaluate((node) => document.activeElement === node), 'dialog focus trap failed');
        await page.screenshot({ path: path.join(output, `customize-${mode}-390.png`) });
        await page.getByRole('button', { name: 'Select illustrated avatar 3' }).click();
        await page.getByRole('button', { name: 'Use this look' }).click();
        await page.locator('.register-profile-preview img[src="/avatars/avatar-03.svg"]').waitFor();
        await page.getByRole('button', { name: 'Customize profile' }).click();
        await page.getByRole('button', { name: 'Use initials' }).click();
        await page.getByRole('button', { name: 'Use this look' }).click();
        assert(await page.locator('.register-profile-preview img').count() === 0, 'initials reset failed');
        await page.getByRole('button', { name: 'Customize profile' }).click();
        await page.locator('.profile-photo-upload input').setInputFiles('public/quickbite-commercial-poster.jpg');
        await page.locator('.profile-crop-preview').waitFor();
        await page.locator('.profile-crop-controls input').first().focus();
        await page.keyboard.press('End');
        assert(await page.locator('.profile-crop-controls input').first().inputValue() === '100', 'crop control did not move');
        await page.getByRole('button', { name: 'Use this look' }).click();
        assert((await page.locator('.register-profile-preview img').getAttribute('src')).startsWith('blob:'), 'photo preview missing');
        checks.push(`dialog-avatar-crop-${mode}`);
        await page.getByRole('button', { name: 'Customize profile' }).click();
        await page.keyboard.press('Escape');
        assert(await dialog.count() === 0, 'dialog Escape failed');
        assert((await page.locator('.register-profile-preview img').getAttribute('src')).startsWith('blob:'), 'cancel discarded the selected photo');
        assert(await page.getByRole('button', { name: 'Customize profile' }).evaluate((node) => document.activeElement === node), 'focus not restored');
        assert(await page.evaluate(() => document.body.style.overflow !== 'hidden'), 'dialog scroll lock not restored');
        await page.getByRole('button', { name: 'Create Account', exact: true }).click();
        assert(await page.locator('.field-error').count() > 0, 'registration validation missing');
        await page.screenshot({ path: path.join(output, `register-error-${mode}-390.png`), fullPage: true });
      }
      if (width === 1366 && mode === 'light') {
        await page.goto('http://127.0.0.1:5176/login', { waitUntil: 'domcontentloaded' });
        const video = page.locator('.login-visual video');
        await video.waitFor();
        await page.waitForFunction(() => { const element = document.querySelector('.login-visual video'); return element && element.readyState >= 2 && !element.paused; }, { timeout: 10000 });
        const before = await video.evaluate((element) => element.currentTime);
        await page.waitForTimeout(600);
        assert(await video.evaluate((element) => element.currentTime) > before, 'commercial not playing');
        await page.getByRole('button', { name: 'Pause QuickBite commercial' }).click();
        assert(await video.evaluate((element) => element.paused), 'commercial did not pause');
        checks.push('desktop-commercial-play-pause');
      }
      await context.close();
    }
  }
  const reduced = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto('http://127.0.0.1:5176/login', { waitUntil: 'domcontentloaded' });
  await reducedPage.locator('.login-visual img').waitFor();
  assert(await reducedPage.locator('.login-visual video').count() === 0, 'reduced-motion video loaded');
  checks.push('reduced-motion-poster');
  await reduced.close();
  const authContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const authPage = await authContext.newPage();
  const account = { id: 84, fullName: 'Demo Customer', email: 'demo@example.test', role: 'CUSTOMER' };
  let rejectLogin = true;
  const cors = { 'access-control-allow-origin': 'http://127.0.0.1:5176', 'access-control-allow-headers': 'Content-Type, Authorization, Accept', 'access-control-allow-methods': 'GET, POST, PUT, OPTIONS', 'content-type': 'application/json' };
  await authPage.route('http://localhost:8080/api/**', async (route) => {
    const request = route.request(); const endpoint = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (endpoint === '/api/auth/login') {
      if (rejectLogin) return route.fulfill({ status: 401, headers: cors, body: JSON.stringify({ message: 'Incorrect email or password' }) });
      await new Promise((resolve) => setTimeout(resolve, 300));
      return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ...account, accessToken: 'mock-token', expiresAt: new Date(Date.now() + 3600000).toISOString() }) });
    }
    const data = endpoint === '/api/auth/me' ? account : endpoint.endsWith('/appearance') ? { avatarId: null, hasPhoto: false, imageVersion: 0 } : endpoint.endsWith('unread-count') ? { unreadCount: 0 } : [];
    return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(data) });
  });
  await authPage.goto('http://127.0.0.1:5176/login', { waitUntil: 'domcontentloaded' });
  await authPage.locator('#login-email').fill(account.email);
  await authPage.locator('#login-password').fill('fictional-password');
  await authPage.getByRole('button', { name: 'Login', exact: true }).click();
  await authPage.getByRole('alert').filter({ hasText: 'Incorrect email or password' }).waitFor();
  rejectLogin = false;
  await authPage.getByRole('button', { name: 'Login', exact: true }).click();
  await authPage.waitForURL('**/menu');
  await authPage.reload();
  await authPage.locator('.account-menu-trigger').waitFor();
  checks.push('mock-login-error-redirect-session-restore');
  await authContext.close();
  assert(problems.length === 0, problems.join('; '));
  console.log(JSON.stringify({ checks, problems, screenshots: output }));
} finally { await browser.close(); }
