import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { io } from 'socket.io-client';

test('production signing secret must be explicitly configured', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-production-'));
  const env = { ...process.env, NODE_ENV: 'production', PORT: '0', DB_PATH: path.join(directory, 'test.db'), UPLOAD_DIR: directory };
  try {
    for (const secret of ['', '   ', 'dev_secret_change_me', 'your_super_secret_jwt_key_change_this_in_production', 'too-short']) {
      const result = spawnSync(process.execPath, ['dist/index.js'], {
        env: { ...env, JWT_SECRET: secret },
        encoding: 'utf8',
        timeout: 5000,
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Production JWT_SECRET must be/);
    }
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', 'await import("./dist/config/env.js")'], {
      env: { ...env, JWT_SECRET: randomBytes(32).toString('hex') },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('password registration, login, refresh, logout and database upgrade', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-auth-'));
  const dbPath = path.join(directory, 'test.db');
  const secret = 'isolated-auth-test-secret';
  let child: ChildProcess | undefined;
  let baseUrl = '';

  async function request(route: string, method = 'GET', body?: object, token?: string) {
    const response = await fetch(`${baseUrl}/api${route}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json() };
  }

  async function start() {
    const reservation = createServer().listen(0);
    await once(reservation, 'listening');
    const address = reservation.address();
    assert.ok(address && typeof address !== 'string');
    await new Promise<void>((resolve, reject) => reservation.close((error) => error ? reject(error) : resolve()));
    baseUrl = `http://127.0.0.1:${address.port}`;
    child = spawn(process.execPath, ['dist/index.js'], {
      env: { ...process.env, PORT: String(address.port), DB_PATH: dbPath, UPLOAD_DIR: directory, JWT_SECRET: secret, JWT_EXPIRY: '', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout?.on('data', (chunk) => { output += chunk; });
    child.stderr?.on('data', (chunk) => { output += chunk; });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) break;
      try {
        if ((await request('/health')).status === 200) return;
      } catch {
        // The server may still be initializing the database.
      }
      await delay(50);
    }
    assert.fail(`Server did not start: ${output}`);
  }

  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    child = undefined;
  }

  try {
    await start();
    const password = 'test1234';
    const email = 'person@example.test';
    for (const route of ['/auth/otp/request/phone', '/auth/otp/request/email', '/auth/otp/verify']) {
      assert.equal((await request(route, 'POST', { email, phone_number: '9876543210', code: '123456' })).status, 404);
    }
    const shortPassword = await request('/auth/register', 'POST', { email, password: 'test123' });
    assert.equal(shortPassword.status, 400);
    assert.equal(shortPassword.body.message, 'Password must be at least 8 characters');
    assert.equal((await request('/auth/register', 'POST', { email, password: ' '.repeat(8) })).status, 400);
    assert.equal((await request('/auth/register', 'POST', { email, password: 'é'.repeat(37) })).status, 400);
    assert.equal((await request('/auth/register', 'POST', { email: 'invalid', password })).status, 400);
    const registrations = await Promise.all([
      request('/auth/register', 'POST', { email, password, full_name: 'Ignored', village_name: 'Ignored' }),
      request('/auth/register', 'POST', { email: email.toUpperCase(), password, full_name: 'Ignored', village_name: 'Ignored' }),
    ]);
    assert.deepEqual(registrations.map((result) => result.status).sort(), [201, 409]);
    const account = registrations.find((result) => result.status === 201)!.body.data;
    assert.equal(account.user.email, email);
    assert.equal(account.user.profile_complete, false);
    assert.equal(account.user.email_verified, false);
    assert.equal(account.user.full_name, '');
    assert.equal(account.user.village_name, '');
    assert.equal('password_hash' in account.user, false);
    const claims = jwt.decode(account.token);
    assert.ok(claims && typeof claims !== 'string');
    assert.equal(claims.exp! - claims.iat!, 24 * 60 * 60);
    assert.equal((await request('/auth/me')).status, 401);
    assert.equal((await request('/uploads', 'POST')).status, 401);
    assert.equal((await request('/auth/logout', 'POST')).status, 401);
    const invalidTokens = [
      'malformed.jwt',
      jwt.sign({ sub: account.user.id }, 'wrong-secret', { expiresIn: '24h' }),
      jwt.sign({ sub: account.user.id }, secret, { algorithm: 'HS384', expiresIn: '24h' }),
      jwt.sign({ sub: account.user.id }, secret),
      jwt.sign({ sub: account.user.id }, secret, { expiresIn: -1 }),
      jwt.sign({ sub: true }, secret, { expiresIn: '24h' }),
      jwt.sign({ sub: 999999 }, secret, { expiresIn: '24h' }),
    ];
    for (const token of invalidTokens) {
      assert.equal((await request('/auth/me', 'GET', undefined, token)).status, 401);
      assert.equal((await request('/auth/refresh', 'POST', undefined, token)).status, 401);
      assert.equal((await request('/uploads', 'POST', undefined, token)).status, 401);
    }
    const shortlyExpiringToken = jwt.sign({ sub: account.user.id }, secret, { expiresIn: 3 });
    const expiringSocket = io(baseUrl, { auth: { token: shortlyExpiringToken }, reconnection: false, timeout: 2000 });
    try {
      await once(expiringSocket, 'connect', { signal: AbortSignal.timeout(2500) });
      await once(expiringSocket, 'disconnect', { signal: AbortSignal.timeout(5000) });
      assert.equal((await request('/auth/me', 'GET', undefined, shortlyExpiringToken)).status, 401);
    } finally {
      expiringSocket.disconnect();
    }
    assert.equal((await request('/auth/login', 'POST', { email, password: 'wrong' })).status, 401);
    const login = await request('/auth/login', 'POST', { email: email.toUpperCase(), password });
    assert.equal(login.status, 200);
    assert.notEqual(login.body.data.token, account.token);
    assert.equal((await request('/auth/me', 'GET', undefined, login.body.data.token)).status, 200);

    const socket = io(baseUrl, { auth: { token: login.body.data.token }, reconnection: false, timeout: 2000 });
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve);
        socket.once('connect_error', reject);
      });
      const disconnected = once(socket, 'disconnect', { signal: AbortSignal.timeout(3000) });
      const refresh = await request('/auth/refresh', 'POST', undefined, login.body.data.token);
      assert.equal(refresh.status, 200);
      await disconnected;
      assert.notEqual(refresh.body.data.token, login.body.data.token);
      assert.equal((await request('/auth/refresh', 'POST', undefined, login.body.data.token)).status, 401);
      assert.equal((await request('/auth/logout', 'POST', undefined, refresh.body.data.token)).status, 200);
      assert.equal((await request('/auth/me', 'GET', undefined, refresh.body.data.token)).status, 401);
      assert.equal((await request('/auth/me', 'GET', undefined, account.token)).status, 200);
      const rejectedSocket = io(baseUrl, { auth: { token: refresh.body.data.token }, reconnection: false, timeout: 2000 });
      try {
        const rejected = await once(rejectedSocket, 'connect_error', { signal: AbortSignal.timeout(3000) });
        assert.match(rejected[0].message, /Invalid or expired token/);
      } finally {
        rejectedSocket.disconnect();
      }
      await stop();
      await start();
      assert.equal((await request('/auth/me', 'GET', undefined, refresh.body.data.token)).status, 401);
      assert.equal((await request('/auth/refresh', 'POST', undefined, login.body.data.token)).status, 401);
    } finally {
      socket.disconnect();
    }

    // Rehearse the additive migration from a version-0 database with existing data.
    await stop();
    const db = new DatabaseSync(dbPath);
    let legacyId: number;
    try {
      const stored = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(account.user.id) as { password_hash: string };
      assert.notEqual(stored.password_hash, password);
      assert.ok(await bcrypt.compare(password, stored.password_hash));
      db.exec('DROP TABLE revoked_tokens; PRAGMA user_version = 0;');
      db.prepare('UPDATE users SET profile_complete = 1 WHERE id = ?').run(account.user.id);
      legacyId = Number(db.prepare('INSERT INTO users (email, password_hash, full_name, village_name, bio, profile_picture_url, profile_complete) VALUES (?, ?, ?, ?, ?, ?, 1)')
        .run('legacy@example.test', await bcrypt.hash('old123', 10), 'Legacy User', 'Demo Village', 'Legacy bio', '/uploads/legacy.jpg').lastInsertRowid);
      db.prepare('INSERT INTO listings (user_id, title, category, listing_type, village_name) VALUES (?, ?, ?, ?, ?)')
        .run(legacyId, 'Local tomatoes', 'vegetables', 'sell', 'Demo Village');
      db.prepare('INSERT INTO users (email, email_verified) VALUES (?, 1)').run('otp-only@example.test');
    } finally {
      db.close();
    }
    await start();
    const incompleteLogin = await request('/auth/login', 'POST', { email, password });
    assert.equal(incompleteLogin.status, 200);
    assert.equal(incompleteLogin.body.data.user.profile_complete, false);
    const legacyLogin = await request('/auth/login', 'POST', { email: 'legacy@example.test', password: 'old123' });
    assert.equal(legacyLogin.status, 200);
    assert.equal(legacyLogin.body.data.user.profile_complete, true);
    const listings = await request(`/users/${legacyId}/listings`);
    assert.equal(listings.status, 200);
    assert.equal(listings.body.data[0].seller.id, legacyId);
    assert.equal(listings.body.data[0].seller.full_name, 'Legacy User');
    assert.equal('password_hash' in listings.body.data[0].seller, false);
    const legacyToken = jwt.sign({ sub: legacyId }, secret, { expiresIn: '1h' });
    const expiredToken = jwt.sign({ sub: legacyId }, secret, { expiresIn: -1 });
    assert.equal((await request('/auth/refresh', 'POST', undefined, expiredToken)).status, 401);
    assert.equal((await request('/auth/me', 'GET', undefined, legacyToken)).status, 200);
    assert.equal((await request('/auth/logout', 'POST', undefined, legacyToken)).status, 200);
    assert.equal((await request('/auth/me', 'GET', undefined, legacyToken)).status, 401);
    const upgraded = new DatabaseSync(dbPath);
    try {
      assert.equal(upgraded.prepare('PRAGMA user_version').get()?.user_version, 1);
      assert.equal(upgraded.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
      assert.deepEqual(upgraded.prepare('PRAGMA foreign_key_check').all(), []);
      const otpUser = upgraded.prepare('SELECT id FROM users WHERE email = ?').get('otp-only@example.test');
      assert.equal((await request('/auth/me', 'GET', undefined, jwt.sign({ sub: otpUser?.id }, secret, { expiresIn: '1h' }))).status, 401);
      upgraded.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(legacyId);
    } finally {
      upgraded.close();
    }
    assert.equal((await request('/auth/me', 'GET', undefined, legacyLogin.body.data.token)).status, 401);
    assert.equal((await request('/auth/refresh', 'POST', undefined, legacyLogin.body.data.token)).status, 401);
  } finally {
    await stop();
    await rm(directory, { recursive: true, force: true });
  }
});
