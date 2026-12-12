import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../config/db.js';
import { ApiError, asyncHandler, ok } from '../middleware/error.js';
import { publicUser } from './auth.controller.js';

function listingRow(id: number) {
  const row = db.prepare(`SELECT * FROM listings WHERE id = ? AND is_deleted = 0`).get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) throw new ApiError(404, 'Listing not found');
  return row;
}

function serializeListing(row: Record<string, unknown>, seller?: Record<string, unknown>) {
  const owner = seller ?? (db.prepare(`SELECT * FROM users WHERE id = ?`).get(Number(row.user_id)) as Record<string, unknown>);
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    listing_type: row.listing_type,
    quantity: row.quantity,
    unit: row.unit,
    price: row.price,
    price_unit: row.price_unit,
    price_negotiable: !!row.price_negotiable,
    images: JSON.parse(String(row.images || '[]')) as string[],
    village_name: row.village_name,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    views: row.views,
    created_at: row.created_at,
    updated_at: row.updated_at,
    expires_at: row.expires_at,
    seller: owner
      ? {
          id: owner.id,
          full_name: owner.full_name,
          village_name: owner.village_name,
          profile_picture_url: owner.profile_picture_url,
          phone_number: owner.phone_number,
          bio: owner.bio,
        }
      : null,
  };
}

export const getUserListings = asyncHandler(async (req: Request, res: Response) => {
  const userId = Number(req.params.id);
  const rows = db
    .prepare(`SELECT * FROM listings WHERE user_id = ? AND is_deleted = 0 ORDER BY created_at DESC`)
    .all(userId) as Record<string, unknown>[];
  ok(res, rows.map((r) => serializeListing(r)));
});

export { listingRow, serializeListing };
