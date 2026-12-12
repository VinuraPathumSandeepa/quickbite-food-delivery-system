import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('../docs/account-qa');
fs.mkdirSync(root, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const user = { id: 42, fullName: 'Avery Customer', email: 'avery@example.test', role: 'CUSTOMER', phone: '0771234567', address: 'Demo Street' };
const appearance = { avatarId: null, hasPhoto: false, imageVersion: 0 };
const hits = [];
let failCustomization = false;
const cors = { 'access-control-allow-origin': 'http://127.0.0.1:5176', 'access-control-allow-headers': 'Content-Type, Authorization, Accept', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'content-type': 'application/json' };
const setup = async (page, account = user) => {
  page.on('console', (message) => { if (message.type() === 'error' && !(failCustomization && message.text().includes('500'))) errors.push(`console: ${message.text()}`); });
  await page.route('http://localhost:8080/api/**', async (route) => {
    const request = route.request(); const url = new URL(request.url()); const endpoint = url.pathname;
    hits.push(`${request.method()} ${endpoint}`);
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let data = {};
    if (endpoint === '/api/auth/me') data = account;
    else if (endpoint === '/api/auth/register') data = { ...user, id: 84 };
    else if (endpoint === '/api/auth/login') data = { ...user, id: 84, accessToken: 'mock-token', expiresAt: new Date(Date.now() + 3600000).toISOString() };
    else if (endpoint === '/api/users/42') data = user;
    else if (endpoint === '/api/users/42/profile' && request.method() === 'PUT') { Object.assign(user, JSON.parse(request.postData())); data = user; }
    else if (endpoint.endsWith('/appearance') && request.method() === 'GET') data = appearance;
    else if (endpoint.endsWith('/avatar') && request.method() === 'PUT') { if (failCustomization) return route.fulfill({ status: 500, headers: cors, body: '{}' }); appearance.avatarId = JSON.parse(request.postData()).avatarId; appearance.hasPhoto = false; appearance.imageVersion++; data = appearance; }
    else if (endpoint.endsWith('/appearance') && request.method() === 'DELETE') { appearance.avatarId = null; appearance.hasPhoto = false; appearance.imageVersion++; data = appearance; }
    else if (endpoint.includes('/photo') && request.method() === 'PUT') { appearance.avatarId = null; appearance.hasPhoto = true; appearance.imageVersion++; data = appearance; }
    else if (endpoint.includes('/photo') && request.method() === 'GET') return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'image/png' }, body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9bV5sAAAAASUVORK5CYII=', 'base64') });
    else if (endpoint.startsWith('/api/cart/')) data = [];
    else if (endpoint.includes('/notifications/')) data = endpoint.endsWith('unread-count') ? { unreadCount: 0 } : [];
    else if (endpoint === '/api/orders' || endpoint.startsWith('/api/delivery/orders/')) data = [];
    else if (endpoint === '/api/foods/available' || endpoint === '/api/categories' || endpoint === '/api/collections') data = [];
    await route.fulfill({ status: 200, headers: cors, body: JSON.stringify(data) });
  });
};
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const errors = [];
const checks = [];
try {
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 812 : 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(`${width}: ${error.message}`));
    await setup(page);
    await page.goto('http://127.0.0.1:5176/register', { waitUntil: 'domcontentloaded' });
    await page.locator('.register-glass-card').waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `register overflow ${width}`);
    await page.screenshot({ path: path.join(root, `register-${width}.png`), fullPage: true });
    await context.close();
    checks.push(`register-${width}`);
  }
  for (const choice of ['none', 'avatar', 'photo', 'failed-avatar']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage(); await setup(page);
    failCustomization = choice === 'failed-avatar';
    const start = hits.length;
    await page.goto('http://127.0.0.1:5176/register', { waitUntil: 'domcontentloaded' });
    await page.locator('#register-fullName').fill('Demo Customer');
    await page.locator('#register-phone').fill('0771234567');
    await page.locator('#register-email').fill(`${choice}@example.test`);
    await page.locator('#register-address').fill('Demo Street');
    await page.locator('#register-password').fill('demo-password-123');
    await page.locator('#register-confirmPassword').fill('demo-password-123');
    if (choice !== 'none') {
      await page.getByRole('button', { name: 'Customize profile' }).click();
      if (choice.includes('avatar')) await page.getByRole('button', { name: 'Select illustrated avatar 3' }).click();
      if (choice === 'photo') await page.locator('.profile-photo-upload input').setInputFiles('public/quickbite-commercial-poster.jpg');
      await page.getByRole('button', { name: 'Use this look' }).click();
    }
    await page.getByRole('button', { name: 'Create Account', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Account created' }).waitFor();
    const flow = hits.slice(start);
    assert(flow.filter((hit) => hit === 'POST /api/auth/register').length === 1, `${choice}: duplicate registration`);
    assert(flow.includes('PUT /api/users/84/avatar') === choice.includes('avatar'), `${choice}: avatar request`);
    assert(flow.includes('PUT /api/users/84/photo') === (choice === 'photo'), `${choice}: photo request`);
    if (choice === 'failed-avatar') assert((await page.getByRole('status').textContent()).includes('retry from My Profile'), 'missing personalization retry message');
    checks.push(`registration-${choice}`);
    await context.close();
  }
  failCustomization = false;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript((account) => sessionStorage.setItem('quickbiteSession', JSON.stringify({ user: account, accessToken: 'mock-token', expiresAt: new Date(Date.now() + 3600000).toISOString() })), user);
  const page = await context.newPage(); page.on('pageerror', (error) => errors.push(`customer: ${error.message}`));
  await setup(page);
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    await page.goto('http://127.0.0.1:5176/profile', { waitUntil: 'domcontentloaded' });
    await page.locator('.profile-appearance-card').waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `profile overflow ${width}`);
    await page.screenshot({ path: path.join(root, `profile-${width}.png`), fullPage: true });
    checks.push(`profile-${width}`);
    const menu = page.getByRole('button', { name: 'Open account menu' });
    await menu.click();
    await page.getByRole('dialog', { name: 'Account menu' }).waitFor();
    await page.locator('.account-drawer').evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    await page.locator('.account-drawer-close').focus();
    await page.keyboard.press('Shift+Tab');
    assert(await page.locator('.account-drawer-logout').evaluate((element) => element === document.activeElement), `focus trap failed ${width}`);
    await page.screenshot({ path: path.join(root, `drawer-${width}.png`) });
    assert(await page.evaluate(() => document.body.style.overflow === 'hidden'), `body not locked ${width}`);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /Appearance/ }).click();
    await page.getByRole('button', { name: 'Dark Mode' }).click();
    assert(await page.evaluate(() => document.documentElement.dataset.theme === 'dark'), `theme not dark ${width}`);
    await page.screenshot({ path: path.join(root, `appearance-${width}.png`) });
    await page.keyboard.press('Escape');
    assert(await page.getByRole('dialog', { name: 'Account menu' }).count() === 0, `escape failed ${width}`);
    assert(await menu.evaluate((element) => element === document.activeElement), `focus not restored ${width}`);
    assert(await page.evaluate(() => document.body.style.overflow !== 'hidden'), `body still locked ${width}`);
    checks.push(`drawer-theme-${width}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Select illustrated avatar 3' }).click();
  await page.getByRole('button', { name: 'Save image' }).click();
  await page.locator('.pro-profile-avatar img[src="/avatars/avatar-03.svg"]').waitFor();
  assert(hits.includes('PUT /api/users/42/avatar'), 'avatar save missing');
  await page.reload();
  await page.locator('.pro-profile-avatar img[src="/avatars/avatar-03.svg"]').waitFor();
  assert(await page.evaluate(() => document.documentElement.dataset.theme === 'dark'), 'theme preference lost after refresh');
  checks.push('avatar-persistence-theme-refresh');
  await page.getByRole('button', { name: 'Use initials' }).click();
  await page.getByRole('button', { name: 'Save image' }).click();
  assert(hits.includes('DELETE /api/users/42/appearance'), 'initials reset missing');
  await page.locator('.pro-profile-avatar img').waitFor({ state: 'detached' });
  checks.push('initials-reset');
  await page.locator('.profile-photo-upload input').setInputFiles('public/quickbite-commercial-poster.jpg');
  await page.getByRole('button', { name: 'Save image' }).click();
  await page.locator('.pro-profile-avatar img').waitFor();
  assert(hits.includes('PUT /api/users/42/photo'), 'profile photo upload missing');
  await page.reload();
  await page.locator('.pro-profile-avatar img').waitFor();
  const secondDevice = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await secondDevice.addInitScript((account) => sessionStorage.setItem('quickbiteSession', JSON.stringify({ user: account, accessToken: 'mock-token', expiresAt: new Date(Date.now() + 3600000).toISOString() })), user);
  const secondPage = await secondDevice.newPage(); await setup(secondPage);
  await secondPage.goto('http://127.0.0.1:5176/profile', { waitUntil: 'domcontentloaded' });
  await secondPage.locator('.pro-profile-avatar img').waitFor();
  await secondDevice.close();
  checks.push('photo-refresh-second-session');
  await page.getByRole('button', { name: 'Remove current photo' }).click();
  await page.getByText('Profile image updated.').last().waitFor();
  checks.push('photo-replace-remove');
  await page.locator('#profile-fullName').fill('Avery Updated');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await page.waitForFunction(() => document.querySelector('.user-profile-chip strong')?.textContent === 'Avery Updated');
  checks.push('navbar-name-synchronization');
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('region', { name: 'Notifications' }).waitFor();
  checks.push('drawer-notifications');
  await page.getByRole('button', { name: 'Close notifications' }).click();
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Appearance/ }).click();
  await page.getByRole('button', { name: 'Light Mode' }).click();
  assert(await page.evaluate(() => document.documentElement.dataset.theme === 'light'), 'light mode failed');
  await page.getByRole('button', { name: 'System Mode' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  checks.push('light-system-live-preference');
  await context.close();
  appearance.avatarId = 'avatar-02';
  appearance.hasPhoto = false;
  for (const role of ['ADMIN', 'DELIVERY']) {
    const roleContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const roleAccount = { ...user, role };
    await roleContext.addInitScript((account) => sessionStorage.setItem('quickbiteSession', JSON.stringify({ user: account, accessToken: 'mock-token', expiresAt: new Date(Date.now() + 3600000).toISOString() })), roleAccount);
    const rolePage = await roleContext.newPage(); rolePage.on('pageerror', (error) => errors.push(`${role}: ${error.message}`));
    await setup(rolePage, roleAccount);
    await rolePage.goto(`http://127.0.0.1:5176/${role === 'ADMIN' ? 'admin' : 'delivery'}/dashboard`, { waitUntil: 'domcontentloaded' });
    await rolePage.locator('.theme-trigger').waitFor();
    await rolePage.locator(`.${role === 'ADMIN' ? 'admin' : 'delivery'}-header-avatar img[src="/avatars/avatar-02.svg"]`).waitFor({ state: 'attached' });
    assert(await rolePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${role}: overflow`);
    checks.push(`${role.toLowerCase()}-theme-available`);
    await roleContext.close();
  }
  appearance.avatarId = null;
  const storyContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const story = await storyContext.newPage(); story.on('pageerror', (error) => errors.push(`story: ${error.message}`));
  await story.goto('http://127.0.0.1:5176/beyond-the-bite', { waitUntil: 'domcontentloaded' });
  await story.getByRole('button', { name: 'Go to the experience chapter' }).click();
  await story.getByRole('link', { name: /EXPLORE THE MENU/ }).click();
  assert(new URL(story.url()).pathname === '/menu', 'story CTA routing failed');
  checks.push('beyond-the-bite-menu-route');
  await storyContext.close();
  assert(errors.length === 0, `browser errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ checks, errors, screenshots: root, apiCalls: hits.filter((hit) => /register|login|avatar|appearance/.test(hit)).slice(-15) }));
} finally { await browser.close(); }
