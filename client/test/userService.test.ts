import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';

test('public user cache shares requests, expires, and invalidates after profile changes', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalApiUrl = process.env.VITE_API_URL;
  const originalNow = Date.now;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'http://localhost:5173' } } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  process.env.VITE_API_URL = 'http://localhost:15000';
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });

  try {
    const { userService } = await vite.ssrLoadModule('/src/services/userService.ts');
    const { default: api } = await vite.ssrLoadModule('/src/services/api.ts');
    let now = originalNow();
    Date.now = () => now;
    const calls: string[] = [];
    let profile = {
      id: 1, email: 'private@example.test', phone_number: '9876543210', full_name: 'Original User',
      village_name: 'Rampur', bio: 'Fresh vegetables', profile_picture_url: '/uploads/original.png',
      email_verified: false, profile_complete: true, created_at: '2026-12-22T00:00:00.000Z',
    };
    const listing = {
      id: 10, title: 'Tomatoes', listing_type: 'sell', price: 30, price_unit: 'kg',
      images: ['/uploads/tomatoes.png'], status: 'active', created_at: '2026-12-22T00:00:00.000Z',
    };
    let holdNextProfile = false;
    let releaseSlowProfile: (() => void) | undefined;
    let failNextProfile = false;

    api.defaults.adapter = async (config) => {
      const route = `${config.method} ${config.url}`;
      calls.push(route);
      let result: unknown;
      switch (route) {
        case 'get /users/1': {
          if (failNextProfile) { failNextProfile = false; throw new Error('Network unavailable'); }
          const previous = { ...profile };
          if (holdNextProfile) {
            holdNextProfile = false;
            await new Promise<void>((resolve) => { releaseSlowProfile = resolve; });
          }
          result = previous;
          break;
        }
        case 'get /users/1/listings': result = [listing]; break;
        case 'get /users/2': result = { ...profile, id: 2, full_name: 'Other User' }; break;
        case 'get /users/2/listings': result = []; break;
        case 'get /auth/me': result = { ...profile }; break;
        case 'put /users/1':
          profile = { ...profile, ...JSON.parse(config.data) };
          result = { ...profile };
          break;
        case 'post /users/1/profile-picture':
          assert.equal(config.data.get('image').name, 'replacement.png');
          profile = { ...profile, profile_picture_url: '/uploads/replacement.png' };
          result = { ...profile };
          break;
        default: throw new Error(`Unexpected request: ${route}`);
      }
      return { data: { success: true, message: 'OK', data: result }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const snapshots: string[] = [];
    const unsubscribe = userService.subscribe('1', () => { snapshots.push(userService.getSnapshot('1').status); });
    const ready = () => {
      const snapshot = userService.getSnapshot('1');
      assert.equal(snapshot.status, 'ready');
      return snapshot.data;
    };

    const first = userService.loadUser('1');
    assert.equal(userService.loadUser('1'), first);
    await first;
    assert.deepEqual(calls, ['get /users/1', 'get /users/1/listings']);
    assert.equal(ready().profile.name, 'Original User');
    assert.equal(ready().profile.email, undefined);
    assert.equal(ready().profile.phone, undefined);
    assert.equal(ready().listings[0].image, 'http://localhost:15000/uploads/tomatoes.png');
    await userService.loadUser('1');
    assert.equal(calls.length, 2);
    await userService.loadUser('2');
    assert.equal(userService.getSnapshot('2').data.profile.name, 'Other User');
    assert.equal(ready().profile.name, 'Original User');

    now += 60_001;
    await userService.loadUser('1');
    assert.equal(calls.filter((route) => route === 'get /users/1').length, 2);

    // Keep the old GET in flight while a later successful edit invalidates it.
    holdNextProfile = true;
    const oldLoad = userService.loadUser('1', true);
    for (let attempt = 0; !releaseSlowProfile && attempt < 100; attempt++) await delay(5);
    assert.ok(releaseSlowProfile);
    const edited = await userService.updateProfile('1', { full_name: 'Edited User', village_name: 'Sonpur', bio: 'Updated bio' });
    assert.equal(edited.email, 'private@example.test');
    await userService.loadUser('1');
    assert.equal(ready().profile.name, 'Edited User');
    releaseSlowProfile();
    await oldLoad;
    assert.equal(ready().profile.name, 'Edited User');
    assert.equal(ready().profile.email, undefined);

    // A current-account refresh detects changes made elsewhere, while keeping
    // the private owner projection separate from cached public data.
    profile = { ...profile, full_name: 'Server updated' };
    const current = await userService.getCurrentProfile();
    assert.equal(current.name, 'Server updated');
    assert.equal(current.email, 'private@example.test');
    await userService.loadUser('1');
    assert.equal(ready().profile.name, 'Server updated');
    assert.ok(!('email' in ready().profile));

    unsubscribe();
    const beforeUpload = calls.length;
    const uploaded = await userService.uploadProfilePicture('1', new File(['image'], 'replacement.png', { type: 'image/png' }));
    assert.equal(uploaded.avatar, 'http://localhost:15000/uploads/replacement.png');
    assert.equal(calls.length, beforeUpload + 1);
    assert.equal(userService.getSnapshot('1').status, 'loading');
    failNextProfile = true;
    await userService.loadUser('1');
    assert.equal(userService.getSnapshot('1').status, 'error');
    await userService.loadUser('1', true);
    assert.equal(ready().profile.avatar, 'http://localhost:15000/uploads/replacement.png');
    assert.ok(snapshots.includes('loading') && snapshots.includes('ready'));
  } finally {
    Date.now = originalNow;
    if (originalApiUrl === undefined) delete process.env.VITE_API_URL;
    else process.env.VITE_API_URL = originalApiUrl;
    await vite.close();
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
