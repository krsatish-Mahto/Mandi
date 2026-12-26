import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, type Browser, type Page } from 'playwright-core';
import type { ApiUser } from '../src/types/index.ts';

const root = path.resolve(import.meta.dirname, '../..');
const apiEntry = path.join(root, 'server', 'dist', 'index.js');
const clientRequire = createRequire(path.join(root, 'client', 'package.json'));
const serverRequire = createRequire(path.join(root, 'server', 'package.json'));
const sharp = serverRequire('sharp') as typeof import('sharp');
const viteEntry = path.join(path.dirname(clientRequire.resolve('vite/package.json')), 'bin', 'vite.js');

interface RunningService {
  child: ChildProcess;
  output: string;
}

async function reservePort(): Promise<number> {
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise<void>((resolve, reject) => reservation.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

function launch(entry: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): RunningService {
  const child = spawn(process.execPath, [entry, ...args], {
    cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const service = { child, output: '' };
  child.stdout?.on('data', (chunk) => { service.output = (service.output + chunk).slice(-4000); });
  child.stderr?.on('data', (chunk) => { service.output = (service.output + chunk).slice(-4000); });
  child.on('error', (error) => { service.output += error.message; });
  return service;
}

async function waitForService(url: string, service: RunningService): Promise<void> {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (service.child.exitCode !== null || !service.child.pid) break;
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return;
    } catch {
      // The listener may still be starting.
    }
    await delay(100);
  }
  assert.fail(`Service unavailable at ${url}: ${service.output}`);
}

async function stop(service: RunningService | undefined): Promise<void> {
  if (service?.child.pid && service.child.exitCode === null && service.child.signalCode === null) {
    const exited = once(service.child, 'exit');
    service.child.kill();
    await exited;
  }
}

async function fillCredentials(page: Page, email: string, password: string): Promise<void> {
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
}

async function currentUser(page: Page, apiUrl: string): Promise<ApiUser> {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  assert.ok(token, 'An authenticated session should be present');
  const response = await page.request.get(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status(), 200);
  return (await response.json()).data as ApiUser;
}

async function assertAvatar(page: Page, expectedUrl: string): Promise<void> {
  await page.waitForFunction((url) => [...document.querySelectorAll<HTMLImageElement>('main img')]
    .some((image) => image.src === url && image.complete && image.naturalWidth > 0), expectedUrl);
}

test('complete profile workflow and persistence in a real browser', { timeout: 180_000 }, async (t) => {
  const temp = await mkdtemp(path.join(tmpdir(), 'mandi-profile-e2e-'));
  const apiPort = await reservePort();
  let webPort = await reservePort();
  while (webPort === apiPort) webPort = await reservePort();
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;
  const apiEnv = {
    ...process.env, NODE_ENV: 'development', PORT: String(apiPort),
    DB_PATH: path.join(temp, 'test.db'), UPLOAD_DIR: path.join(temp, 'uploads'),
    JWT_SECRET: 'isolated-mandi-profile-e2e-secret', JWT_EXPIRY: '24h', CORS_ORIGIN: webUrl,
  };
  let api: RunningService | undefined;
  let web: RunningService | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;
  const browserErrors: string[] = [];

  try {
    api = launch(apiEntry, [], path.join(root, 'server'), apiEnv);
    web = launch(viteEntry, ['--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], path.join(root, 'client'), {
      ...process.env, NODE_ENV: 'development', VITE_API_URL: apiUrl, VITE_SOCKET_URL: apiUrl,
    });
    await Promise.all([waitForService(`${apiUrl}/api/health`, api), waitForService(webUrl, web)]);
    browser = await chromium.launch({
      headless: true, chromiumSandbox: true,
      ...(process.env.MANDI_CHROME_PATH ? { executablePath: process.env.MANDI_CHROME_PATH } : { channel: 'chrome' }),
    });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    context.setDefaultTimeout(15_000);
    // Keep this integration test independent of external prototype images.
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === webUrl || url.origin === apiUrl || !['http:', 'https:'].includes(url.protocol)) await route.continue();
      else await route.abort();
    });
    page = await context.newPage();
    page.on('pageerror', (error) => browserErrors.push(error.message));
    page.on('requestfailed', (request) => {
      if (request.url().startsWith(apiUrl)) browserErrors.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`);
    });
    const email = 'profile-flow@example.test';
    const password = 'test1234';
    const firstPhoto = await sharp({ create: { width: 48, height: 48, channels: 3, background: '#557a45' } }).png().toBuffer();
    const secondPhoto = await sharp({ create: { width: 48, height: 48, channels: 3, background: '#bf903f' } }).png().toBuffer();

    await page.goto(`${webUrl}/create-listing`);
    await page.waitForURL(`${webUrl}/auth`);
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    // Both tabs use the same email and password selectors. Wait for the
    // registration form to mount before filling those shared fields.
    await page.locator('#auth-confirm-password').waitFor();
    await fillCredentials(page, email, password);
    await page.locator('#auth-confirm-password').fill(password);
    await page.getByRole('button', { name: /Create Account/ }).click();
    await page.waitForURL(`${webUrl}/profile/setup`);
    assert.equal(await page.locator('#full-name').inputValue(), '');
    assert.equal((await currentUser(page, apiUrl)).profile_complete, false);

    // Every private marketplace route must require a completed profile.
    for (const route of ['/feed', '/create-listing', '/chat', '/notifications', '/profile', '/profile/edit', '/listings/example']) {
      await page.goto(webUrl + route);
      await page.waitForURL(`${webUrl}/profile/setup`);
      await page.getByRole('heading', { name: 'Complete your profile' }).waitFor();
    }
    t.diagnostic('Registration and incomplete-profile route guards passed.');

    await page.locator('#full-name').fill('Integration Member');
    await page.locator('#village-name').fill('Rampur');
    await page.locator('#profile-bio').fill('Fresh vegetables from the village.');
    await page.getByRole('button', { name: /Complete Profile/ }).click();
    await page.getByRole('alert').filter({ hasText: 'Choose a profile picture' }).waitFor();
    await page.locator('#profile-picture').setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('invalid image') });
    await page.getByRole('button', { name: /Complete Profile/ }).click();
    await page.getByRole('alert').filter({ hasText: 'Profile details saved' }).waitFor();
    const partial = await currentUser(page, apiUrl);
    assert.equal(partial.full_name, 'Integration Member');
    assert.equal(partial.profile_picture_url, null);
    assert.equal(partial.profile_complete, false);
    await page.getByRole('button', { name: /Sign out/ }).click();
    await page.waitForURL(`${webUrl}/auth`);
    await fillCredentials(page, email, password);
    await page.getByRole('button', { name: /Sign In.*लॉग इन करें/ }).click();
    await page.waitForURL(`${webUrl}/profile/setup`);
    assert.equal(await page.locator('#full-name').inputValue(), 'Integration Member');

    await page.locator('#profile-picture').setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: firstPhoto });
    await page.waitForFunction(() => {
      const image = document.querySelector<HTMLImageElement>('img[alt="Profile picture preview"]');
      return image?.src.startsWith('blob:') && image.complete && image.naturalWidth > 0;
    });
    await page.getByRole('button', { name: /Complete Profile/ }).click();
    await page.waitForURL(`${webUrl}/feed`);
    const completed = await currentUser(page, apiUrl);
    assert.equal(completed.profile_complete, true);
    assert.ok(completed.profile_picture_url?.startsWith('/uploads/'));
    t.diagnostic('Required fields, invalid image handling, partial save, returning login and successful retry passed.');

    // A completed profile can publish a listing and view it after a reload.
    await page.goto(webUrl + '/feed');
    await page.getByRole('link', { name: /Post Free Listing/ }).first().click();
    await page.locator('input[name="title"]').fill('Profile integration vegetables');
    await page.locator('input[name="price"]').fill('25');
    await page.locator('input[type=file]').setInputFiles([
      { name: 'first.png', mimeType: 'image/png', buffer: secondPhoto },
      { name: 'second.png', mimeType: 'image/png', buffer: secondPhoto },
    ]);
    await page.getByAltText('first.png').waitFor();
    await page.getByAltText('second.png').waitFor();
    await page.getByRole('button', { name: /Create Listing/ }).click();
    await page.waitForURL(/\/listings\/\d+$/);
    await page.getByText('Listing published successfully.').waitFor();
    const detailUrl = page.url();
    await page.getByRole('button', { name: 'Show photo 2' }).click();
    await page.locator('button[aria-pressed="true"][aria-label="Show photo 2"]').waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Profile integration vegetables' }).waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector<HTMLImageElement>('img[alt="Profile integration vegetables"]');
      return image && image.naturalWidth > 0;
    });
    await page.goto(`${webUrl}/profile`);
    await page.getByRole('heading', { name: 'Integration Member' }).waitFor();
    await page.getByText('Profile integration vegetables', { exact: true }).waitFor();
    await assertAvatar(page, apiUrl + completed.profile_picture_url);

    await page.getByRole('link', { name: 'Edit Profile' }).click();
    await page.waitForURL(`${webUrl}/profile/edit`);
    assert.equal(await page.locator('#full-name').inputValue(), 'Integration Member');
    assert.equal(await page.locator('#village-name').inputValue(), 'Rampur');
    await page.locator('#full-name').fill('Edited Integration Member');
    await page.locator('#village-name').fill('Sonpur');
    await context.grantPermissions(['geolocation'], { origin: webUrl });
    await context.setGeolocation({ latitude: 22.125, longitude: 83.25 });
    await page.getByRole('button', { name: 'Use device location' }).click();
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>('input[min="-90"]')?.value === '22.125');
    await page.getByRole('button', { name: 'Clear location' }).click();
    assert.equal(await page.getByLabel('Latitude').inputValue(), '');
    await page.getByLabel('Latitude').fill('23.5');
    await page.getByLabel('Longitude').fill('85.25');
    await page.locator('#profile-bio').fill('Updated farm profile.');
    await page.locator('#profile-picture').setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: secondPhoto });
    await page.getByRole('button', { name: /Save Changes/ }).click();
    await page.waitForURL(`${webUrl}/profile`);
    await page.getByRole('status').filter({ hasText: 'Profile updated successfully' }).waitFor();
    const updated = await currentUser(page, apiUrl);
    assert.equal(updated.full_name, 'Edited Integration Member');
    assert.equal(updated.village_name, 'Sonpur');
    assert.equal(updated.bio, 'Updated farm profile.');
    assert.notEqual(updated.profile_picture_url, completed.profile_picture_url);
    assert.ok(updated.profile_picture_url);
    await assertAvatar(page, apiUrl + updated.profile_picture_url);
    await page.getByText('Profile integration vegetables', { exact: true }).waitFor();
    t.diagnostic('Completed-account posting, profile viewing and editing passed.');

    // Restart the API and reload the browser to verify real SQLite and file
    // persistence independently of the frontend's in-memory profile cache.
    await stop(api);
    api = launch(apiEntry, [], path.join(root, 'server'), apiEnv);
    await waitForService(`${apiUrl}/api/health`, api);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Edited Integration Member' }).waitFor();
    await page.getByText('Updated farm profile.', { exact: true }).waitFor();
    await assertAvatar(page, apiUrl + updated.profile_picture_url);
    const persisted = await currentUser(page, apiUrl);
    assert.equal(persisted.profile_complete, true);
    assert.equal(persisted.profile_picture_url, updated.profile_picture_url);
    assert.equal(persisted.village_name, 'Sonpur');
    assert.equal(persisted.latitude, 23.5);
    assert.equal(persisted.longitude, 85.25);

    const previousToken = await page.evaluate(() => localStorage.getItem('token'));
    assert.ok(previousToken);
    await page.getByRole('button', { name: 'Logout', exact: true }).click();
    await page.waitForURL(`${webUrl}/auth`);
    assert.equal((await page.request.get(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${previousToken}` } })).status(), 401);
    await page.goto(`${webUrl}/auth`);
    await fillCredentials(page, email, password);
    await page.getByRole('button', { name: /Sign In.*लॉग इन करें/ }).click();
    // A completed account may return to the protected page it left on logout.
    // Either destination proves that mandatory onboarding is skipped.
    await page.waitForURL((url) => url.origin === webUrl && ['/feed', '/profile'].includes(url.pathname));
    await page.goto(`${webUrl}/profile/setup`);
    await page.waitForURL(`${webUrl}/feed`);
    const ownerToken = await page.evaluate(() => localStorage.getItem('token'));
    const headers = { Authorization: 'Bearer ' + ownerToken };
    const buyer = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const registration = await buyer.request.post(apiUrl + '/api/auth/register', {
      data: { email: 'buyer@example.test', password },
    });
    const account = (await registration.json()).data;
    const buyerHeaders = { Authorization: 'Bearer ' + account.token };
    const profileUrl = apiUrl + '/api/users/' + account.user.id;
    await buyer.request.put(profileUrl, {
      headers: buyerHeaders, data: { full_name: 'Buyer', village_name: 'Rampur', bio: 'Buying vegetables', latitude: 0, longitude: 0 },
    });
    await buyer.request.post(profileUrl + '/profile-picture', {
      headers: buyerHeaders, multipart: { image: { name: 'buyer.png', mimeType: 'image/png', buffer: firstPhoto } },
    });
    await buyer.goto(webUrl);
    await buyer.evaluate(token => localStorage.setItem('token', token), account.token);
    await buyer.goto(webUrl + '/feed');
    await buyer.getByRole('link', { name: 'Profile integration vegetables' }).first().click();
    await buyer.waitForURL(detailUrl);
    await buyer.getByRole('heading', { name: 'Profile integration vegetables' }).waitFor();
    assert.equal(await buyer.getByText('Manage Listings', { exact: true }).count(), 0);
    const listingUrl = apiUrl + '/api' + new URL(detailUrl).pathname;
    assert.equal((await buyer.request.put(listingUrl, { headers: buyerHeaders, data: { status: 'sold' } })).status(), 403);
    assert.equal((await buyer.request.delete(listingUrl, { headers: buyerHeaders })).status(), 403);

    const interest = buyer.getByRole('button', { name: /Interested/ });
    await buyer.setViewportSize({ width: 390, height: 844 });
    await interest.waitFor();
    assert.ok(await interest.evaluate(button => button.getBoundingClientRect().right <= window.innerWidth));
    await buyer.getByRole('button', { name: /Like/ }).click();
    await buyer.locator('button[aria-pressed="true"]').filter({ hasText: 'Like' }).waitFor();
    await buyer.setViewportSize({ width: 1280, height: 860 });
    const liveBell = page.getByRole('button', { name: /Notifications, 0 unread/ });
    await liveBell.click();
    const livePanel = page.getByRole('region', { name: 'Recent notifications' });
    await livePanel.getByText('No notifications yet.').waitFor();
    await interest.click();
    await livePanel.getByText(/is interested in/).waitFor();
    await page.getByRole('status').filter({ hasText: 'is interested in' }).waitFor();
    await page.getByRole('button', { name: /Notifications, 1 unread/ }).waitFor();
    await page.keyboard.press('Escape');
    await livePanel.waitFor({ state: 'detached' });
    await buyer.locator('button[aria-pressed="true"]').filter({ hasText: 'Interested' }).waitFor();
    const field = buyer.getByLabel('Public comment');
    await buyer.route('**/api/listings/*/comments', route => route.request().method() === 'POST'
      ? route.fulfill({ status: 400, json: { message: 'Test rejection' } })
      : route.continue(), { times: 1 });
    await field.fill('Rejected comment');
    await buyer.getByRole('button', { name: 'Post comment' }).click();
    await buyer.getByText('Test rejection').waitFor();
    assert.equal(await field.inputValue(), 'Rejected comment');
    assert.equal(await buyer.getByRole('article').filter({ hasText: 'Rejected comment' }).count(), 0);
    await field.fill('Can you deliver?');
    await buyer.getByText('16/500', { exact: true }).waitFor();
    await buyer.getByRole('button', { name: 'Post comment' }).click();
    await buyer.getByRole('article').getByText('Can you deliver?', { exact: true }).waitFor();
    await buyer.getByText('0/500', { exact: true }).waitFor();
    await buyer.reload();
    await buyer.getByText('Can you deliver?', { exact: true }).waitFor();
    await buyer.locator('button[aria-pressed="true"]').filter({ hasText: 'Interested' }).waitFor();
    await page.goto(detailUrl);
    await page.getByText('Can you deliver?', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Delete comment' }).count(), 0);
    await page.getByRole('button', { name: 'Reply', exact: true }).click();
    const reply = page.getByLabel('Reply', { exact: true });
    await reply.waitFor();
    assert.equal(await reply.inputValue(), '@Buyer ');
    await reply.fill('@Buyer Yes, tomorrow.');
    await page.getByRole('button', { name: 'Post reply' }).click();
    await page.getByText('Public comments (2)').waitFor();
    await buyer.reload();
    await buyer.getByText('@Buyer Yes, tomorrow.').waitFor();
    await buyer.getByRole('button', { name: 'Delete comment' }).click();
    await buyer.getByText('Comment deleted', { exact: true }).waitFor();
    await buyer.getByText('@Buyer Yes, tomorrow.').waitFor();
    const unmarked = buyer.waitForResponse(response => response.url().endsWith('/interested') && response.request().method() === 'DELETE');
    await interest.click();
    assert.equal((await unmarked).status(), 200);
    await buyer.locator('button[aria-pressed="false"]').filter({ hasText: 'Interested' }).waitFor();
    await buyer.reload();
    await buyer.locator('button[aria-pressed="false"]').filter({ hasText: 'Interested' }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Delete comment' }).click();
    await page.getByText('No comments yet.').waitFor();
    t.diagnostic('Two-account comments, replies, deletion and interest persistence passed.');

    await buyer.getByRole('button', { name: /Direct Chat/ }).click();
    await buyer.waitForURL(/\/chat\/\d+$/);
    const chatUrl = buyer.url();
    const message = buyer.getByLabel('Message', { exact: true });
    await message.fill('Can I collect this tomorrow?');
    await buyer.getByRole('button', { name: 'Send', exact: true }).click();
    await buyer.locator('[aria-label="Sent"]').waitFor();
    const bell = page.getByRole('button', { name: /Notifications, 3 unread/ });
    await bell.click();
    const recent = page.getByRole('region', { name: 'Recent notifications' });
    await recent.getByText(/New message from Buyer/).waitFor();
    await recent.getByText(/commented on/).waitFor();
    await recent.getByText(/is interested in/).waitFor();
    await recent.getByRole('link', { name: 'View all' }).click();
    await page.getByLabel('Notification type').selectOption('new_message');
    await page.getByRole('article').filter({ hasText: 'is interested in' }).waitFor({ state: 'detached' });
    const alert = page.getByRole('article').filter({ hasText: 'New message from Buyer' });
    await alert.getByRole('button', { name: 'Mark read' }).click();
    await page.getByRole('button', { name: /Notifications, 2 unread/ }).waitFor();
    await page.reload();
    await alert.getByRole('button', { name: 'Mark unread' }).click();
    await bell.waitFor();
    await alert.getByRole('button', { name: 'Delete notification' }).click();
    await alert.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /Notifications, 2 unread/ }).waitFor();
    t.diagnostic('Notification previews, read state, unread counts and deletion passed.');
    await page.goto(webUrl + '/chat');
    await page.getByText('Can I collect this tomorrow?', { exact: true }).waitFor();
    await page.getByRole('link', { name: /Can I collect this tomorrow/ }).click();
    await page.waitForURL(chatUrl);
    await page.getByRole('log').getByText('Can I collect this tomorrow?').waitFor();
    await buyer.locator('[aria-label="Seen"]').waitFor();
    await page.getByLabel('Message', { exact: true }).fill('Yes, after 10 am.');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await buyer.getByRole('log').getByText('Yes, after 10 am.').waitFor();
    await page.locator('[aria-label="Seen"]').waitFor();
    await buyer.reload();
    await buyer.getByRole('log').getByText('Yes, after 10 am.').waitFor();
    await buyer.getByRole('log').getByText('Can I collect this tomorrow?').waitFor();
    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText(/No conversations yet/).waitFor();
    await buyer.reload();
    await buyer.getByRole('log').getByText('Yes, after 10 am.').waitFor();
    t.diagnostic('Two-account chat, seen receipts, history and per-user deletion passed.');

    await page.goto(webUrl + '/my-listings');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const modal = page.getByRole('dialog');
    assert.equal(await modal.locator('[name=title]').inputValue(), 'Profile integration vegetables');
    assert.equal(await modal.locator('img').count(), 2);
    await modal.locator('[name=title]').fill('Edited vegetables');
    await modal.locator('[name=price]').fill('40');
    await modal.locator('[name=quantity]').fill('12');
    await modal.locator('[name=status]').selectOption('inactive');
    await modal.getByRole('button', { name: 'Update' }).click();
    await page.getByText('Listing updated.').waitFor();
    await page.getByText('inactive', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await modal.locator('[name=status]').selectOption('active');
    await modal.getByRole('button', { name: 'Update' }).click();
    await page.getByText('active', { exact: true }).waitFor();
    await buyer.goto(detailUrl);
    await buyer.getByRole('heading', { name: 'Edited vegetables' }).waitFor();

    for (let i = 0; i < 12; i++) {
      const created = await page.request.post(apiUrl + '/api/listings', {
        headers, data: {
          title: 'Seeds ' + i, category: 'seeds', listing_type: 'buy', village_name: 'Sonpur',
          price: 10 + i, latitude: 0, longitude: (i + 1) / 111.195,
          description: i === 0 ? 'Organic millet' : 'Fresh seeds',
        },
      });
      assert.equal(created.status(), 201);
    }
    await buyer.goto(webUrl + '/feed');
    await buyer.getByRole('link', { name: 'Next', exact: true }).click();
    await buyer.getByText('Page 2 of 2').waitFor();
    await buyer.getByRole('heading', { name: 'Edited vegetables' }).waitFor();
    await buyer.getByRole('link', { name: 'Previous', exact: true }).click();
    await buyer.getByRole('heading', { name: 'Seeds 11' }).waitFor();
    const filters = buyer.getByRole('region', { name: 'Listing filters' });
    const radius = filters.getByLabel('Distance');
    const query = filters.getByLabel('Search listings');
    const cards = buyer.locator('a').filter({ hasText: 'See Details' });
    for (const km of [2, 5, 10]) {
      await radius.selectOption(String(km));
      await buyer.getByRole('heading', { name: 'Listings (' + km + ')' }).waitFor();
      assert.equal(await cards.count(), km);
    }
    await filters.getByLabel('Category').selectOption('seeds');
    await filters.getByRole('button', { name: 'Buying' }).click();
    await filters.getByLabel('Minimum price').fill('11');
    await filters.getByLabel('Maximum price').fill('13');
    await buyer.getByRole('heading', { name: 'Listings (3)' }).waitFor();
    await filters.getByLabel('Sort listings').selectOption('nearest');
    await buyer.waitForFunction(() => Array.from(document.querySelectorAll('h3'))
      .find(heading => heading.textContent?.startsWith('Seeds '))?.textContent === 'Seeds 1');
    assert.equal(await buyer.locator('h3').filter({ hasText: /^Seeds / }).first().textContent(), 'Seeds 1');
    await filters.getByRole('button', { name: 'Reset filters' }).click();
    await query.fill('Organic millet');
    await buyer.getByRole('heading', { name: 'Seeds 0', exact: true }).waitFor();
    await query.fill('Edited vegetables');
    await buyer.getByRole('heading', { name: 'Edited vegetables' }).waitFor();
    await query.fill('missing product');
    await buyer.getByText('No listings found', { exact: true }).waitFor();
    await filters.getByRole('button', { name: 'Reset filters' }).click();
    await buyer.getByRole('heading', { name: 'Listings (13)' }).waitFor();
    await query.fill('Seeds');
    await buyer.getByRole('heading', { name: 'Listings (12)' }).waitFor();
    await buyer.setViewportSize({ width: 390, height: 844 });
    assert.equal(await buyer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await buyer.getByRole('link', { name: 'See Details' }).first().click();
    await buyer.getByRole('heading', { name: 'Seeds 11' }).waitFor();
    t.diagnostic('Search, distance, price, type, category, sorting and empty state passed.');
    await buyer.close();

    await page.reload();
    const vegetables = page.locator('article').filter({ hasText: 'Edited vegetables' });
    page.once('dialog', dialog => dialog.accept());
    await vegetables.getByRole('button', { name: 'Mark as Sold' }).click();
    await vegetables.getByText('sold', { exact: true }).waitFor();
    assert.equal(await vegetables.getByRole('button', { name: 'Edit' }).count(), 0);
    page.once('dialog', dialog => dialog.accept());
    await vegetables.getByRole('button', { name: 'Delete' }).click();
    await page.getByText('Listing deleted.').waitFor();
    assert.equal((await page.request.get(listingUrl)).status(), 404);
    t.diagnostic('Two-account listing ownership, editing, pagination, sale and deletion passed.');
    t.diagnostic('API restart, browser reload, photo persistence, logout revocation and returning completed login passed.');
  } catch (error) {
    if (page && !page.isClosed()) {
      t.diagnostic(`Browser path: ${new URL(page.url()).pathname}`);
      t.diagnostic(`Headings: ${(await page.getByRole('heading').allTextContents()).join(', ')}`);
      t.diagnostic(`Alerts: ${(await page.getByRole('alert').allTextContents()).join(', ')}`);
    }
    if (browserErrors.length) t.diagnostic(browserErrors.join('\n'));
    if (api?.output) t.diagnostic(api.output);
    throw error;
  } finally {
    try {
      await browser?.close();
    } finally {
      await Promise.all([stop(web), stop(api)]);
      await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    }
  }
});
