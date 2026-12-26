import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import sharp from 'sharp';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

test('listing API pagination, profile requirement, ownership and lifecycle', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-listing-api-'));
  const dbPath = path.join(directory, 'listings.db');
  const reservation = createServer().listen(0);
  await once(reservation, 'listening');
  const address = reservation.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise<void>((resolve, reject) => reservation.close((error) => error ? reject(error) : resolve()));
  const base = `http://127.0.0.1:${address.port}/api`;
  let server: ChildProcess | undefined;

  async function request(route: string, method = 'GET', body?: object, token?: string) {
    const response = await fetch(base + route, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  try {
    server = spawn(process.execPath, ['dist/index.js'], {
      env: { ...process.env, PORT: String(address.port), DB_PATH: dbPath, UPLOAD_DIR: path.join(directory, 'uploads'), JWT_SECRET: 'listing-api-integration-test-secret', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    server.stdout?.on('data', (chunk) => { output += chunk; });
    server.stderr?.on('data', (chunk) => { output += chunk; });
    let ready = false;
    for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
      try {
        if ((await request('/health')).status === 200) { ready = true; break; }
      } catch {
        // Wait for server startup.
      }
      await delay(50);
    }
    assert.ok(ready, `Server did not start: ${output}`);

    const ownerSignup = await request('/auth/register', 'POST', { email: 'owner@example.test', password: 'test1234' });
    const otherSignup = await request('/auth/register', 'POST', { email: 'other@example.test', password: 'test5678' });
    assert.equal(ownerSignup.status, 201);
    assert.equal(otherSignup.status, 201);
    const owner = ownerSignup.body.data;
    const other = otherSignup.body.data;
    const input = { title: 'Fresh tomatoes', category: 'vegetables', listing_type: 'sell', village_name: 'Demo Village', price: 30, quantity: '20', unit: 'kg', price_unit: 'kg', images: ['/uploads/tomato.jpg'] };
    assert.deepEqual((await request('/listings')).body.data, { listings: [], total: 0, page: 1, limit: 20 });
    assert.equal((await request('/listings', 'POST', input)).status, 401);
    assert.equal((await request('/listings', 'POST', input, 'invalid')).status, 401);
    assert.equal((await request('/listings', 'POST', input, owner.token)).status, 403);

    const database = new DatabaseSync(dbPath);
    try {
      database.prepare('UPDATE users SET profile_complete = 1 WHERE id = ?').run(owner.user.id);
      assert.equal((await request('/listings', 'POST', input, owner.token)).status, 403);
      database.prepare("UPDATE users SET full_name = 'Mandi Member', village_name = 'Demo Village', bio = 'Local produce', profile_picture_url = '/uploads/profile.jpg', profile_complete = 0 WHERE id IN (?, ?)").run(owner.user.id, other.user.id);
      assert.equal((await request('/listings', 'POST', { ...input, user_id: other.user.id }, owner.token)).status, 400);
      assert.equal((await request('/listings', 'POST', { ...input, price: -1 }, owner.token)).status, 400);

      const photo = sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } });
      const png = new Blob([new Uint8Array(await photo.png().toBuffer())]);
      const jpeg = new Blob([new Uint8Array(await photo.jpeg().toBuffer())]);
      const form = new FormData();
      for (const [key, value] of Object.entries(input)) {
        if (key !== 'images') form.append(key, String(value));
      }
      form.append('price_negotiable', 'false');
      form.append('images', png, 'first.png');
      form.append('images', new Blob(['invalid']), 'invalid.png');
      assert.equal((await request('/listings', 'POST', form, owner.token)).status, 400);
      form.delete('images');
      form.append('images', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'large.png');
      assert.equal((await request('/listings', 'POST', form, owner.token)).status, 413);
      form.delete('images');
      for (let i = 0; i < 6; i++) form.append('images', png, 'extra.png');
      assert.equal((await request('/listings', 'POST', form, owner.token)).status, 400);
      const uploads = path.join(directory, 'uploads');
      assert.deepEqual(await readdir(uploads), []);
      assert.equal((await request('/listings')).body.data.total, 0);

      form.delete('images');
      form.append('images', jpeg, 'first.jpg');
      for (let i = 0; i < 4; i++) form.append('images', png, 'next.png');
      const result = await request('/listings', 'POST', form, owner.token);
      assert.equal(result.status, 201);
      const photographed = result.body.data.listing;
      assert.equal(photographed.price, 30);
      assert.equal(photographed.price_negotiable, false);
      const urls: string[] = photographed.images;
      assert.deepEqual(urls.map(url => path.extname(url)), ['.jpg', '.png', '.png', '.png', '.png']);
      assert.equal(new Set(urls).size, 5);
      const photoRoute = `/listings/${photographed.id}`;
      assert.deepEqual((await request(photoRoute)).body.data.listing.images, urls);
      assert.equal((await request('/listings', 'POST', { ...input, images: urls }, other.token)).status, 400);
      assert.equal((await request(photoRoute, 'DELETE', undefined, other.token)).status, 403);
      for (const url of urls) {
        const response = await fetch(new URL(url, base));
        assert.equal(response.status, 200);
        await response.arrayBuffer();
      }
      assert.equal((await request(photoRoute, 'DELETE', undefined, owner.token)).status, 200);
      assert.deepEqual(await readdir(uploads), []);

      const created = await request('/listings', 'POST', input, owner.token);
      assert.equal(created.status, 201);
      const listing = created.body.data.listing;
      assert.equal(listing.user_id, owner.user.id);
      assert.equal(listing.status, 'active');
      assert.deepEqual(listing.images, input.images);
      assert.equal(listing.seller.id, owner.user.id);
      assert.equal('password_hash' in listing.seller, false);
      assert.equal('email' in listing.seller, false);
      const wanted = await request('/listings', 'POST', { title: 'Seeds wanted', category: 'seeds', listing_type: 'buy', village_name: 'Demo Village' }, other.token);
      assert.equal(wanted.status, 201);
      const otherListing = wanted.body.data.listing;
      const route = `/listings/${listing.id}`;
      assert.deepEqual((await request(route)).body.data.listing, listing);

      const first = (await request('/listings?page=1&limit=1')).body.data;
      assert.equal(first.total, 2);
      assert.equal(first.page, 1);
      assert.equal(first.limit, 1);
      assert.deepEqual(first.listings.map((row: { id: number }) => row.id), [otherListing.id]);
      assert.deepEqual((await request('/listings?page=2&limit=1')).body.data.listings.map((row: { id: number }) => row.id), [listing.id]);
      assert.deepEqual((await request('/listings?page=3&limit=1')).body.data.listings, []);
      for (const query of ['page=0', 'page=1.5', 'page=1e2', 'page=1&page=2', 'limit=0', 'limit=101', 'limit=abc', 'page=9007199254740991&limit=100']) {
        assert.equal((await request(`/listings?${query}`)).status, 400);
      }
      for (const id of ['abc', '0', '1e0', '9007199254740992']) {
        assert.equal((await request(`/listings/${id}`)).status, 400);
        assert.equal((await request(`/listings/${id}`, 'PUT', { price: 45 }, owner.token)).status, 400);
      }
      assert.equal((await request('/listings/999999')).status, 404);
      assert.equal((await request('/listings/999999', 'DELETE', undefined, owner.token)).status, 404);
      assert.equal((await request(route, 'PUT', { price: 45 })).status, 401);
      assert.equal((await request(route, 'DELETE')).status, 401);
      assert.equal((await request(route, 'PUT', { price: 45 }, other.token)).status, 403);
      assert.equal((await request(route, 'DELETE', undefined, other.token)).status, 403);
      assert.equal((await request(route, 'PUT', { images: [] }, owner.token)).status, 400);
      assert.equal((await request(route, 'PUT', { user_id: other.user.id }, owner.token)).status, 400);
      const updated = await request(route, 'PUT', { price: 45, description: 'Fresh from the garden', status: 'inactive' }, owner.token);
      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.listing.price, 45);
      assert.deepEqual(updated.body.data.listing.images, input.images);
      assert.equal(updated.body.data.listing.status, 'inactive');
      assert.equal((await request('/listings')).body.data.total, 1);
      const userListings = await request(`/users/${owner.user.id}/listings`);
      assert.deepEqual(userListings.body.data, [updated.body.data.listing]);
      assert.equal((await request(route, 'PUT', { status: 'active' }, owner.token)).status, 200);
      assert.equal((await request(route, 'PUT', { status: 'sold' }, owner.token)).status, 200);
      assert.equal((await request(route, 'PUT', { status: 'active' }, owner.token)).status, 400);
      assert.equal((await request(route, 'PUT', { price: 50 }, owner.token)).status, 400);
      assert.equal((await request(route, 'PUT', { status: 'sold', title: 'New title' }, owner.token)).status, 400);
      assert.equal((await request(route)).body.data.listing.price, 45);

      database.prepare('UPDATE listings SET expires_at = ? WHERE id = ?').run('2000-01-01T00:00:00.000Z', otherListing.id);
      assert.equal((await request('/listings')).body.data.total, 0);
      assert.equal((await request(`/listings/${otherListing.id}`)).body.data.listing.status, 'expired');
      const expiredRoute = `/listings/${otherListing.id}`;
      assert.equal((await request(expiredRoute, 'PUT', { title: 'New title' }, other.token)).status, 400);
      assert.equal((await request(expiredRoute, 'PUT', { status: 'active', price: 20 }, other.token)).status, 400);
      assert.equal((await request(expiredRoute, 'PUT', { status: 'active' }, owner.token)).status, 403);
      const repost = await request(expiredRoute, 'PUT', { status: 'active' }, other.token);
      assert.equal(repost.status, 200);
      assert.equal(Date.parse(repost.body.data.listing.expires_at) - Date.parse(repost.body.data.listing.updated_at), 30 * 86400000);
      assert.equal((await request('/listings')).body.data.total, 1);
      assert.equal((await request(route, 'DELETE', undefined, owner.token)).status, 200);
      assert.equal((await request(route)).status, 404);
      assert.equal((await request(route, 'DELETE', undefined, owner.token)).status, 404);
      assert.deepEqual((await request(`/users/${owner.user.id}/listings`)).body.data, []);
      assert.equal(database.prepare('SELECT is_deleted FROM listings WHERE id = ?').get(listing.id)?.is_deleted, 1);

      const search = async (query: string) => {
        const response = await request('/listings?' + query, 'GET', undefined, owner.token);
        assert.equal(response.status, 200, JSON.stringify(response.body));
        return response.body.data;
      };
      for (const query of ['price_min=-1', 'price_max=abc', 'price_min=20&price_max=10', 'distance=0',
        'distance=5', 'category=produce,unknown', 'type=rent', 'q=%20', 'q=a&q=b', 'sort=bad', 'q=' + 'a'.repeat(101)]) {
        assert.equal((await request('/listings?' + query, 'GET', undefined, owner.token)).status, 400);
      }
      assert.equal((await request('/listings/search')).status, 400);
      database.prepare('UPDATE users SET latitude = 0, longitude = 179.99 WHERE id = ?').run(owner.user.id);
      for (const [index, longitude] of [-179.999, -179.98, -179.94].entries()) {
        const created = await request('/listings', 'POST', {
          ...input, title: 'Tomato ' + index, description: 'Red fruit', latitude: 0, longitude,
          price: 10 + 10 * index, category: index === 2 ? 'produce' : 'vegetables',
        }, owner.token);
        assert.equal(created.status, 201);
      }
      for (const [radius, count] of [[2, 1], [5, 2], [10, 3]]) {
        assert.equal((await search('distance=' + radius)).total, count);
      }
      const nearest = await search('sort=nearest');
      assert.ok(Math.abs(nearest.listings[0].distance - 1.22314) < 0.001);
      assert.equal(nearest.listings[3].distance, null);
      const combined = await search('distance=10&price_min=20&price_max=30&category=vegetables,produce&type=sell&q=FRUIT&sort=price_desc&limit=1&page=2');
      assert.equal(combined.total, 2);
      assert.equal(combined.listings[0].price, 20);
      assert.equal((await search('q=demo%20village')).total, 4);
      assert.equal((await search('q=%25')).total, 0);
      assert.equal((await request('/listings/search?q=tomato&limit=1')).body.data.total, 3);
    } finally {
      database.close();
    }
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
  }
});
