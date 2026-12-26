import { z } from 'zod';
import { storeNotification } from '../services/notifications.js';
import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';

const category = z.enum(['produce', 'vegetables', 'fruits', 'dairy', 'livestock', 'seeds', 'equipment', 'services', 'other']);
const listingType = z.enum(['sell', 'buy']);
const status = z.enum(['active', 'inactive', 'sold', 'expired']);

export interface Listing {
  distance?: number | null;
  comments_count?: number;
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  category: z.infer<typeof category>;
  listing_type: z.infer<typeof listingType>;
  quantity: string | null;
  unit: string | null;
  price: number | null;
  price_unit: string | null;
  price_negotiable: boolean;
  images: string[];
  village_name: string;
  latitude: number | null;
  longitude: number | null;
  status: z.infer<typeof status>;
  is_deleted: boolean;
  views: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

type ListingRow = Omit<Listing, 'images' | 'price_negotiable' | 'is_deleted'> & {
  images: string;
  price_negotiable: number;
  is_deleted: number;
};

export const listingCreateSchema = z.object({
  title: z.string().trim().min(1).max(255),
  description: z.string().trim().nullable().optional(),
  category,
  listing_type: listingType,
  quantity: z.string().trim().min(1).max(100).nullable().optional(),
  unit: z.string().trim().min(1).max(50).nullable().optional(),
  price: z.number().finite().positive().nullable().optional(),
  price_unit: z.string().trim().min(1).max(50).nullable().optional(),
  price_negotiable: z.boolean().default(true),
  images: z.array(z.string().trim().min(1).max(2048)).max(5).default([]),
  village_name: z.string().trim().min(1).max(255),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
}).strict();

export const listingUpdateSchema = listingCreateSchema.omit({ images: true }).partial().extend({
  status: status.optional(),
}).refine((data) => Object.values(data).some((value) => value !== undefined), 'Provide at least one listing field');

const transitions: Record<Listing['status'], readonly Listing['status'][]> = {
  active: ['inactive', 'sold'],
  inactive: ['active'],
  sold: [],
  expired: ['active'],
};

function decodeListing(row: ListingRow): Listing {
  return {
    ...row,
    images: JSON.parse(row.images) as string[],
    price_negotiable: Boolean(row.price_negotiable),
    is_deleted: Boolean(row.is_deleted),
  };
}

function readListing(id: number): Listing | undefined {
  const row = db.prepare('SELECT * FROM listings WHERE id = ? AND is_deleted = 0').get(id) as ListingRow | undefined;
  return row && decodeListing(row);
}

export function expireListings(now = new Date()): number {
  const timestamp = now.toISOString();
  const publish: Array<() => void> = [];
  db.exec('BEGIN IMMEDIATE');
  try {
    const expired = db.prepare(`
      UPDATE listings SET status = 'expired', updated_at = ?
      WHERE is_deleted = 0 AND status IN ('active', 'inactive')
        AND julianday(expires_at) <= julianday(?)
      RETURNING id, user_id, title
    `).all(timestamp, timestamp) as unknown as Pick<Listing, 'id' | 'user_id' | 'title'>[];
    for (const listing of expired) {
      publish.push(storeNotification(listing.user_id, 'listing_expired', listing.id, listing.title + ' has expired'));
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  for (const send of publish) send();
  return publish.length;
}

export function getAllListings(limit = -1, offset = 0): Listing[] {
  expireListings();
  const rows = db.prepare(`
    SELECT * FROM listings WHERE is_deleted = 0 AND status = 'active'
    ORDER BY created_at DESC, id DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset) as unknown as ListingRow[];
  return rows.map(decodeListing);
}

export interface ListingFilters {
  categories?: string[];
  type?: string;
  price_min?: number;
  price_max?: number;
  q?: string;
  distance?: number;
  origin?: { latitude: number; longitude: number };
  sort?: 'recent' | 'nearest' | 'price_asc' | 'price_desc';
}

const earthRadius = 6371;
const radians = Math.PI / 180;

db.function('distance_km', { deterministic: true }, (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const latitude = Number(lat1) * radians;
  const otherLatitude = Number(lat2) * radians;
  const a = Math.sin((otherLatitude - latitude) / 2) ** 2 +
    Math.cos(latitude) * Math.cos(otherLatitude) * Math.sin((Number(lon2) - Number(lon1)) * radians / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(Math.min(1, a)));
});

const ordering = {
  recent: 'created_at DESC, id DESC',
  nearest: 'distance ASC NULLS LAST, created_at DESC, id DESC',
  price_asc: 'price ASC NULLS LAST, created_at DESC, id DESC',
  price_desc: 'price DESC NULLS LAST, created_at DESC, id DESC',
};

export function getListingPage(page: number, limit: number, filters: ListingFilters = {}) {
  const conditions = ["status = 'active'", 'is_deleted = 0'];
  const params: (number | string)[] = [];
  const { origin, distance, categories, type, price_min, price_max, q } = filters;
  if (categories?.length) {
    conditions.push('category IN (' + categories.map(() => '?').join(', ') + ')');
    params.push(...categories);
  }
  if (type) {
    conditions.push('listing_type = ?');
    params.push(type);
  }
  if (price_min !== undefined) {
    conditions.push('price >= ?');
    params.push(price_min);
  }
  if (price_max !== undefined) {
    conditions.push('price <= ?');
    params.push(price_max);
  }
  if (q) {
    conditions.push("instr(lower(title), ?) > 0 OR instr(lower(description), ?) > 0 OR instr(lower(village_name), ?) > 0");
    params.push(q.toLowerCase(), q.toLowerCase(), q.toLowerCase());
  }
  if (distance !== undefined && origin) {
    // Latitude bounds reduce the number of exact calculations, including near the date line.
    const span = distance / earthRadius / radians;
    conditions.push('longitude IS NOT NULL', 'latitude BETWEEN ? AND ?');
    params.push(origin.latitude - span, origin.latitude + span);
  }
  const metric = origin ? 'distance_km(?, ?, latitude, longitude)' : 'NULL';
  if (origin) params.unshift(origin.latitude, origin.longitude);
  const where = conditions.map(condition => '(' + condition + ')').join(' AND ');
  const query = 'SELECT *, ' + metric + ' AS distance FROM listings WHERE ' + where +
    (distance !== undefined ? ' AND distance <= ?' : '');
  if (distance !== undefined) params.push(distance);
  const sort = ordering[filters.sort ?? 'recent'];
  expireListings();
  db.exec('BEGIN IMMEDIATE');
  try {
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM (' + query + ')').get(...params) as { total: number };
    const rows = db.prepare('SELECT results.*, (SELECT COUNT(*) FROM comments WHERE listing_id = results.id AND is_deleted = 0) AS comments_count FROM (' +
      query + ') AS results ORDER BY ' + sort + ' LIMIT ? OFFSET ?')
      .all(...params, limit, (page - 1) * limit) as unknown as ListingRow[];
    db.exec('COMMIT');
    return { listings: rows.map(decodeListing), total, page, limit };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function getListingById(id: number): Listing | undefined {
  expireListings();
  return readListing(id);
}

export function requireListing(id: number, writing = false) {
  const listing = getListingById(id);
  if (!listing) throw new ApiError(404, 'Listing not found');
  if (writing && listing.status !== 'active') throw new ApiError(400, 'This listing is closed to new activity');
  return listing;
}

export function getListingsByUser(userId: number): Listing[] {
  expireListings();
  const rows = db.prepare(`
    SELECT * FROM listings WHERE user_id = ? AND is_deleted = 0
    ORDER BY created_at DESC, id DESC
  `).all(userId) as unknown as ListingRow[];
  return rows.map(decodeListing);
}

export function createListing(userId: number, input: unknown): Listing {
  const data = listingCreateSchema.parse(input);
  const row = db.prepare(`
    INSERT INTO listings (user_id, title, description, category, listing_type, quantity, unit,
      price, price_unit, price_negotiable, images, village_name, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *
  `).get(userId, data.title, data.description ?? null, data.category, data.listing_type,
    data.quantity ?? null, data.unit ?? null, data.price ?? null, data.price_unit ?? null,
    Number(data.price_negotiable), JSON.stringify(data.images), data.village_name,
    data.latitude ?? null, data.longitude ?? null) as ListingRow;
  return decodeListing(row);
}

export function updateListing(id: number, input: unknown): Listing | undefined {
  const changes = listingUpdateSchema.parse(input);
  const now = new Date();
  expireListings(now);
  db.exec('BEGIN IMMEDIATE');
  try {
    const current = readListing(id);
    if (!current) {
      db.exec('COMMIT');
      return undefined;
    }
    const next = { ...current };
    const definedChanges = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
    Object.assign(next, definedChanges);
    if (next.status !== current.status && !transitions[current.status].includes(next.status)) {
      throw new ApiError(400, `Cannot change listing status from ${current.status} to ${next.status}`);
    }
    if (current.status === 'sold') {
      throw new ApiError(400, 'Sold listings cannot be edited');
    }
    if (current.status === 'expired' && (next.status !== 'active' || Object.keys(definedChanges).length !== 1)) {
      throw new ApiError(400, 'Repost the expired listing before editing it');
    }
    const expiresAt = current.status === 'expired' && next.status === 'active'
      ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
      : current.expires_at;
    const row = db.prepare(`
      UPDATE listings SET title = ?, description = ?, category = ?, listing_type = ?, quantity = ?,
        unit = ?, price = ?, price_unit = ?, price_negotiable = ?, village_name = ?, latitude = ?,
        longitude = ?, status = ?, expires_at = ?, updated_at = ? WHERE id = ? RETURNING *
    `).get(next.title, next.description, next.category, next.listing_type, next.quantity,
      next.unit, next.price, next.price_unit, Number(next.price_negotiable), next.village_name,
      next.latitude, next.longitude, next.status, expiresAt, now.toISOString(), id) as ListingRow;
    db.exec('COMMIT');
    return decodeListing(row);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function deleteListing(id: number): boolean {
  const result = db.prepare(`
    UPDATE listings SET is_deleted = 1, updated_at = ? WHERE id = ? AND is_deleted = 0
  `).run(new Date().toISOString(), id);
  return result.changes > 0;
}
