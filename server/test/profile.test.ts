import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import sharp from 'sharp';

test('profile endpoints, ownership, profile picture and user listings', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-profile-'));
  const dbPath = path.join(directory, 'profile.db');
  const uploadDir = path.join(directory, 'uploads');
  const portReservation = createServer().listen(0);
  await once(portReservation, 'listening');
  const address = portReservation.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise<void>((resolve, reject) => portReservation.close((error) => error ? reject(error) : resolve()));
  const baseUrl = `http://127.0.0.1:${address.port}`;
  let server: ChildProcess | undefined;

  async function request(route: string, method = 'GET', body?: object | FormData, token?: string) {
    const isMultipart = body instanceof FormData;
    const response = await fetch(`${baseUrl}/api${route}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !isMultipart ? { 'Content-Type': 'application/json' } : {}),
      },
      body: isMultipart ? body : body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json() };
  }

  const png = await sharp({ create: { width: 2, height: 3, channels: 3, background: '#426b35' } }).png().toBuffer();
  function picture(name = 'avatar.png', field = 'image', bytes = png, type = 'image/png') {
    const form = new FormData();
    form.append(field, new Blob([new Uint8Array(bytes)], { type }), name);
    return form;
  }

  try {
    server = spawn(process.execPath, ['dist/index.js'], {
      env: { ...process.env, PORT: String(address.port), DB_PATH: dbPath, UPLOAD_DIR: uploadDir, JWT_SECRET: 'profile-integration-test-secret', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    server.stdout?.on('data', (chunk) => { output += chunk; });
    server.stderr?.on('data', (chunk) => { output += chunk; });
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null) break;
      try {
        if ((await request('/health')).status === 200) { ready = true; break; }
      } catch {
        // Wait for database initialization and the HTTP listener.
      }
      await delay(50);
    }
    assert.ok(ready, `Server did not start: ${output}`);

    const signup = await request('/auth/register', 'POST', { email: 'owner@example.test', password: 'test1234' });
    const secondSignup = await request('/auth/register', 'POST', { email: 'other@example.test', password: 'test5678' });
    assert.equal(signup.status, 201);
    assert.equal(secondSignup.status, 201);
    const owner = signup.body.data;
    const other = secondSignup.body.data;
    const route = `/users/${owner.user.id}`;
    const pictureRoute = `${route}/profile-picture`;

    const initial = await request(route);
    assert.equal(initial.status, 200);
    assert.equal(initial.body.data.profile_complete, false);
    for (const field of ['email', 'phone_number', 'password_hash', 'latitude', 'longitude', 'last_login', 'is_active']) {
      assert.equal(field in initial.body.data, false);
    }
    assert.equal((await request('/users/abc')).status, 400);
    assert.equal((await request('/users/1e0')).status, 400);
    assert.equal((await request('/users/999999')).status, 404);
    assert.equal((await request('/users/999999/listings')).status, 404);

    const profile = { full_name: '  Mandi Seller  ', village_name: 'Demo Village', bio: 'Vegetables from my garden.', latitude: 23.3, longitude: 85.3 };
    assert.equal((await request(route, 'PUT', profile)).status, 401);
    assert.equal((await request(route, 'PUT', profile, other.token)).status, 403);
    assert.equal((await request(route, 'PUT', { full_name: ' ' }, owner.token)).status, 400);
    assert.equal((await request(route, 'PUT', { password_hash: 'replace' }, owner.token)).status, 400);
    assert.equal((await request(route, 'PUT', { profile_picture_url: '/uploads/fake.png' }, owner.token)).status, 400);
    assert.equal((await request(route, 'PUT', { profile_complete: true }, owner.token)).status, 400);

    const changed = await request(route, 'PUT', profile, owner.token);
    assert.equal(changed.status, 200);
    assert.equal(changed.body.data.full_name, 'Mandi Seller');
    assert.equal(changed.body.data.email, owner.user.email);
    assert.equal(changed.body.data.latitude, 23.3);
    assert.equal(changed.body.data.profile_complete, false);
    assert.equal('password_hash' in changed.body.data, false);
    const publicProfile = (await request(route)).body.data;
    assert.equal(publicProfile.full_name, 'Mandi Seller');
    assert.equal(publicProfile.bio, profile.bio);
    assert.equal('latitude' in publicProfile, false);
    assert.equal((await request(`/users/${other.user.id}`)).body.data.full_name, '');

    assert.equal((await request(pictureRoute, 'POST', picture())).status, 401);
    assert.equal((await request(pictureRoute, 'POST', picture(), other.token)).status, 403);
    assert.equal((await request(pictureRoute, 'POST', new FormData(), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('avatar.txt'), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('empty.png', 'image', Buffer.alloc(0)), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('fake.png', 'image', Buffer.from('not an image')), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('truncated.png', 'image', png.subarray(0, 24)), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('avatar.png', 'wrongField'), owner.token)).status, 400);
    assert.equal((await request(pictureRoute, 'POST', picture('large.png', 'image', Buffer.alloc(5 * 1024 * 1024 + 1)), owner.token)).status, 413);
    assert.deepEqual(await readdir(uploadDir), []);

    const uploaded = await request(pictureRoute, 'POST', picture(), owner.token);
    assert.equal(uploaded.status, 201);
    const url = uploaded.body.data.profile_picture_url;
    assert.match(url, /^\/uploads\/[\w-]+\.png$/);
    assert.equal(uploaded.body.data.profile_complete, true);
    const imageResponse = await fetch(baseUrl + url);
    assert.equal(imageResponse.status, 200);
    assert.match(imageResponse.headers.get('content-type') ?? '', /^image\/png/);
    const uploadedPixels = await sharp(Buffer.from(await imageResponse.arrayBuffer())).raw().toBuffer();
    assert.deepEqual(uploadedPixels, await sharp(png).raw().toBuffer());
    assert.equal((await request(route)).body.data.profile_picture_url, url);
    assert.equal((await request('/auth/me', 'GET', undefined, owner.token)).body.data.profile_complete, true);

    const edited = await request(route, 'PUT', { bio: 'Updated bio' }, owner.token);
    assert.equal(edited.status, 200);
    assert.equal(edited.body.data.profile_picture_url, url);
    assert.equal(edited.body.data.profile_complete, true);
    const replacement = await request(pictureRoute, 'POST', picture(), owner.token);
    assert.equal(replacement.status, 201);
    assert.notEqual(replacement.body.data.profile_picture_url, url);

    assert.deepEqual((await request(`${route}/listings`)).body.data, []);
    const database = new DatabaseSync(dbPath);
    try {
      // A failed database write must not leave an unreferenced new upload.
      database.exec(`CREATE TRIGGER fail_profile_picture BEFORE UPDATE OF profile_picture_url ON users BEGIN SELECT RAISE(ABORT, 'test upload failure'); END;`);
      const existingFiles = (await readdir(uploadDir)).sort();
      assert.equal((await request(pictureRoute, 'POST', picture(), owner.token)).status, 500);
      assert.deepEqual((await readdir(uploadDir)).sort(), existingFiles);
      assert.equal((await request(route)).body.data.profile_picture_url, replacement.body.data.profile_picture_url);
      database.exec('DROP TRIGGER fail_profile_picture');
      const insert = database.prepare('INSERT INTO listings (user_id, title, category, listing_type, village_name, is_deleted) VALUES (?, ?, ?, ?, ?, ?)');
      insert.run(owner.user.id, 'Owner vegetables', 'vegetables', 'sell', 'Demo Village', 0);
      insert.run(owner.user.id, 'Deleted vegetables', 'vegetables', 'sell', 'Demo Village', 1);
      insert.run(other.user.id, 'Other vegetables', 'vegetables', 'sell', 'Demo Village', 0);
    } finally {
      database.close();
    }
    const listings = await request(`${route}/listings`);
    assert.equal(listings.status, 200);
    assert.equal(listings.body.data.length, 1);
    assert.equal(listings.body.data[0].title, 'Owner vegetables');
    assert.equal(listings.body.data[0].seller.id, owner.user.id);
    assert.equal(listings.body.data[0].seller.profile_picture_url, replacement.body.data.profile_picture_url);
    assert.equal('password_hash' in listings.body.data[0].seller, false);

    const jpeg = await sharp(png).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const webp = await sharp(png).webp().toBuffer();
    const framePixels = Buffer.concat([Buffer.alloc(12, 30), Buffer.alloc(12, 200)]);
    const gif = await sharp(framePixels, { raw: { width: 2, height: 4, channels: 3, pageHeight: 2 } }).gif({ delay: [100, 200] }).toBuffer();
    const beforeBatch = (await readdir(uploadDir)).sort();
    assert.equal((await request('/uploads', 'POST', new FormData(), owner.token)).status, 400);
    const badBatch = picture('valid.png', 'images');
    badBatch.append('images', new Blob([new Uint8Array(jpeg)], { type: 'image/png' }), 'wrong-format.png');
    assert.equal((await request('/uploads', 'POST', badBatch, owner.token)).status, 400);
    assert.deepEqual((await readdir(uploadDir)).sort(), beforeBatch);
    const tooMany = new FormData();
    for (let i = 0; i < 6; i++) tooMany.append('images', new Blob([new Uint8Array(png)]), `${i}.png`);
    assert.equal((await request('/uploads', 'POST', tooMany, owner.token)).status, 400);
    assert.deepEqual((await readdir(uploadDir)).sort(), beforeBatch);

    const largeDimensions = await sharp({ create: { width: 5001, height: 5000, channels: 3, background: '#fff' } }).png().toBuffer();
    assert.ok(largeDimensions.length < 5 * 1024 * 1024);
    assert.equal((await request('/uploads', 'POST', picture('large-dimensions.png', 'images', largeDimensions), owner.token)).status, 400);
    assert.deepEqual((await readdir(uploadDir)).sort(), beforeBatch);

    const batch = new FormData();
    const examples = [
      { name: 'photo.jpeg', data: jpeg, format: 'jpeg', extension: 'jpg' },
      { name: 'photo.PNG', data: png, format: 'png', extension: 'png' },
      { name: 'photo.webp', data: webp, format: 'webp', extension: 'webp' },
      { name: 'photo.gif', data: gif, format: 'gif', extension: 'gif' },
    ];
    for (const example of examples) batch.append('images', new Blob([new Uint8Array(example.data)]), example.name);
    const multi = await request('/uploads', 'POST', batch, owner.token);
    assert.equal(multi.status, 201);
    assert.equal(multi.body.data.length, examples.length);
    for (const [index, example] of examples.entries()) {
      const imageUrl = multi.body.data[index] as string;
      assert.ok(imageUrl.endsWith(`.${example.extension}`));
      const response = await fetch(baseUrl + imageUrl);
      assert.equal(response.status, 200);
      const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      assert.equal(metadata.format, example.format);
      assert.equal(metadata.exif, undefined);
      if (example.format === 'jpeg') {
        assert.equal(metadata.width, 3);
        assert.equal(metadata.height, 2);
        assert.equal(metadata.orientation, undefined);
      }
      if (example.format === 'gif') assert.equal(metadata.pages, 2);
    }

    // A valid JPEG can contain trailing bytes. An input at the exact size
    // limit is accepted and rebuilt without those trailing bytes.
    const exactSize = Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024 - jpeg.length)]);
    const exact = await request('/uploads', 'POST', picture('exact.jpg', 'images', exactSize, 'image/jpeg'), owner.token);
    assert.equal(exact.status, 201);
    const exactResult = await fetch(baseUrl + exact.body.data[0]);
    assert.equal(exactResult.status, 200);
    assert.ok((await exactResult.arrayBuffer()).byteLength < exactSize.length);
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
  }
});
