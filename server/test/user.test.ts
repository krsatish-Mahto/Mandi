import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('user lookups, profile validation, partial updates and completion', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-user-model-'));
  process.env.DB_PATH = path.join(directory, 'users.db');
  process.env.NODE_ENV = 'development';
  const { db } = await import('../dist/config/db.js');
  const { getUser, getUserByEmail, getUserByPhone, isProfileComplete, updateUser } = await import('../dist/models/user.js');

  try {
    const id = Number(db.prepare(`
      INSERT INTO users (email, phone_number, password_hash, email_verified, updated_at)
      VALUES (?, ?, ?, 1, '2026-01-01T00:00:00.000Z')
    `).run('Person@example.test', '9876543210', 'stored-password-hash').lastInsertRowid);
    const original = getUser(id)!;
    assert.equal(original.email, 'Person@example.test');
    assert.equal(original.profile_complete, 0);
    assert.equal(getUserByEmail(' person@EXAMPLE.test ')?.id, id);
    assert.equal(getUserByPhone(' 9876543210 ')?.id, id);
    assert.equal(getUserByEmail('missing@example.test'), undefined);
    assert.equal(getUserByPhone('0000000000'), undefined);
    assert.equal(getUser(999999), undefined);
    assert.equal(isProfileComplete(999999), false);
    assert.equal(updateUser(999999, { full_name: 'Someone' }), undefined);
    assert.equal(isProfileComplete(id), false);

    // Older data may contain a stale completion flag without a photo or bio.
    db.prepare('UPDATE users SET profile_complete = 1 WHERE id = ?').run(id);
    assert.equal(isProfileComplete(id), false);
    const partial = updateUser(id, { full_name: '  Mandi Member  ', village_name: ' Demo Village ' })!;
    assert.equal(partial.full_name, 'Mandi Member');
    assert.equal(partial.village_name, 'Demo Village');
    assert.equal(partial.profile_complete, 0);
    assert.equal(isProfileComplete(id), false);
    assert.notEqual(partial.updated_at, original.updated_at);

    const bio = updateUser(id, { bio: ' Fresh produce each week. ', latitude: 0, longitude: 0 })!;
    assert.equal(bio.bio, 'Fresh produce each week.');
    assert.equal(bio.latitude, 0);
    assert.equal(bio.longitude, 0);
    assert.equal(bio.profile_complete, 0);
    const complete = updateUser(id, { profile_picture_url: '/uploads/profile.jpg' })!;
    assert.equal(complete.profile_complete, 1);
    assert.equal(isProfileComplete(id), true);
    assert.equal(complete.full_name, partial.full_name);
    assert.equal(complete.bio, bio.bio);
    assert.equal(complete.password_hash, original.password_hash);
    assert.equal(complete.phone_number, original.phone_number);
    assert.equal(complete.email, original.email);
    assert.equal(complete.email_verified, original.email_verified);
    assert.equal(complete.created_at, original.created_at);

    const invalidUpdates = [
      {}, { full_name: ' ' }, { village_name: 'x' }, { full_name: 'x'.repeat(256) },
      { village_name: 'x'.repeat(256) }, { bio: 'x'.repeat(501) }, { latitude: 91 },
      { longitude: -181 }, { profile_picture_url: ' ' }, { email: 'other@example.test' },
      { password_hash: 'changed' }, { email_verified: 0 }, { profile_complete: 1 },
      { bio: 'Should not persist', is_active: 0 },
    ];
    for (const input of invalidUpdates) {
      assert.throws(() => updateUser(id, input), { name: 'ZodError' });
      assert.deepEqual(getUser(id), complete);
    }

    assert.equal(updateUser(id, { profile_picture_url: null })?.profile_complete, 0);
    assert.equal(isProfileComplete(id), false);
    assert.equal(updateUser(id, { profile_picture_url: '/uploads/new.jpg' })?.profile_complete, 1);
    assert.equal(updateUser(id, { bio: '  ' })?.profile_complete, 0);
    assert.equal(updateUser(id, { bio: 'x'.repeat(500) })?.profile_complete, 1);
    assert.equal(updateUser(id, { latitude: null, longitude: null })?.latitude, null);
    assert.equal(isProfileComplete(id), true);
    assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
  } finally {
    db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
