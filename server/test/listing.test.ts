import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('listing CRUD, validation, lifecycle and expiration', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mandi-listing-model-'));
  process.env.DB_PATH = path.join(directory, 'listings.db');
  process.env.NODE_ENV = 'development';
  const { db } = await import('../dist/config/db.js');
  const { createListing, getAllListings, getListingById, getListingsByUser, updateListing, deleteListing, expireListings } = await import('../dist/models/listing.js');

  try {
    const user = Number(db.prepare('INSERT INTO users (email) VALUES (?)').run('seller@example.test').lastInsertRowid);
    const otherUser = Number(db.prepare('INSERT INTO users (email) VALUES (?)').run('buyer@example.test').lastInsertRowid);
    const input = { title: ' Fresh tomatoes ', category: 'vegetables', listing_type: 'sell', village_name: 'Demo Village', quantity: '20', unit: 'kg', price: 30, price_unit: 'kg', price_negotiable: false, images: ['/uploads/one.jpg', '/uploads/two.jpg'], latitude: 0, longitude: 0 };
    const listing = createListing(user, input);
    assert.equal(listing.title, 'Fresh tomatoes');
    assert.equal(listing.user_id, user);
    assert.equal(listing.status, 'active');
    assert.equal(listing.is_deleted, false);
    assert.equal(listing.views, 0);
    assert.equal(listing.price_negotiable, false);
    assert.deepEqual(listing.images, input.images);
    assert.equal(Date.parse(listing.expires_at) - Date.parse(listing.created_at), 30 * 86400000);
    assert.deepEqual(getListingById(listing.id), listing);
    const wanted = createListing(otherUser, { title: 'Seed wanted', category: 'seeds', listing_type: 'buy', village_name: 'Demo Village' });
    assert.equal(wanted.price, null);
    assert.equal(wanted.price_negotiable, true);
    assert.deepEqual(getAllListings().map((row) => row.id), [wanted.id, listing.id]);
    assert.deepEqual(getListingsByUser(user), [listing]);

    for (const invalid of [{ title: ' ' }, { category: 'unknown' }, { listing_type: 'rent' }, { price: -1 }, { price: Infinity }, { latitude: 91 }, { longitude: -181 }, { images: Array(6).fill('/uploads/image.jpg') }, { status: 'sold' }, { user_id: otherUser }]) {
      assert.throws(() => createListing(user, { ...input, ...invalid }), { name: 'ZodError' });
    }
    for (const invalid of [{}, { price: 0 }, { images: [] }, { user_id: otherUser }, { views: 100 }, { expires_at: '2099-01-01' }, { is_deleted: true }]) {
      assert.throws(() => updateListing(listing.id, invalid), { name: 'ZodError' });
    }
    const edited = updateListing(listing.id, { price: 35, description: 'Available today', price_negotiable: true })!;
    assert.equal(edited.price, 35);
    assert.equal(edited.price_negotiable, true);
    assert.deepEqual(edited.images, listing.images);
    assert.equal(edited.expires_at, listing.expires_at);
    assert.equal(updateListing(listing.id, { description: null })?.description, null);
    assert.equal(updateListing(listing.id, { status: 'inactive' })?.status, 'inactive');
    assert.deepEqual(getAllListings().map((row) => row.id), [wanted.id]);
    assert.equal(getListingsByUser(user)[0].status, 'inactive');
    assert.equal(updateListing(listing.id, { status: 'active' })?.expires_at, listing.expires_at);
    assert.throws(() => updateListing(listing.id, { status: 'expired' }), /Cannot change listing status/);
    assert.equal(updateListing(listing.id, { status: 'sold' })?.status, 'sold');
    assert.throws(() => updateListing(listing.id, { status: 'active' }), /Cannot change listing status/);

    // Existing records, including paused listings, expire at the original deadline.
    const old = createListing(user, input);
    updateListing(old.id, { status: 'inactive' });
    db.prepare('UPDATE listings SET expires_at = ? WHERE id IN (?, ?, ?)').run('2000-01-01 00:00:00', listing.id, wanted.id, old.id);
    assert.equal(expireListings(), 2);
    assert.equal(expireListings(), 0);
    const notices = db.prepare("SELECT user_id, related_id FROM notifications WHERE type = 'listing_expired'").all();
    assert.equal(notices.length, 2);
    for (const expired of [old, wanted]) {
      assert.ok(notices.some(row => row.user_id === expired.user_id && row.related_id === expired.id));
    }
    assert.equal(getListingById(listing.id)?.status, 'sold');
    assert.equal(getListingById(old.id)?.status, 'expired');
    assert.equal(getListingById(wanted.id)?.status, 'expired');
    assert.deepEqual(getAllListings(), []);
    const repost = updateListing(old.id, { status: 'active' })!;
    assert.equal(repost.status, 'active');
    assert.equal(Date.parse(repost.expires_at) - Date.parse(repost.updated_at), 30 * 86400000);
    assert.equal(repost.created_at, old.created_at);
    db.prepare('UPDATE listings SET expires_at = ? WHERE id = ?').run('2000-01-01T00:00:00.000Z', old.id);
    assert.deepEqual(getAllListings(), []);
    assert.equal(getListingById(old.id)?.status, 'expired');

    db.prepare('INSERT INTO comments (listing_id, user_id, content) VALUES (?, ?, ?)').run(listing.id, otherUser, 'Still available?');
    assert.equal(deleteListing(listing.id), true);
    assert.equal(deleteListing(listing.id), false);
    assert.equal(getListingById(listing.id), undefined);
    assert.equal(updateListing(listing.id, { title: 'Deleted listing' }), undefined);
    assert.equal(getListingsByUser(user).some((row) => row.id === listing.id), false);
    assert.equal(db.prepare('SELECT is_deleted FROM listings WHERE id = ?').get(listing.id)?.is_deleted, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM comments WHERE listing_id = ?').get(listing.id)?.count, 1);
    assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
  } finally {
    db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
