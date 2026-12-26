import type { Request, Response } from 'express';
import { z } from 'zod';
import { verifyToken } from '../services/jwt.js';
import { ApiError, asyncHandler, ok } from '../middleware/error.js';
import { createListing, deleteListing, getListingById, getListingPage, listingCreateSchema, updateListing, type Listing } from '../models/listing.js';
import { isListingImage, removeListingImages, removeStoredImage, storeImages } from '../services/images.js';
import { getUser, hasCompleteProfile, type User } from '../models/user.js';

export function serializeListing(row: Listing, seller?: User) {
  const owner = seller ?? getUser(row.user_id);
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
    price_negotiable: row.price_negotiable,
    images: row.images,
    village_name: row.village_name,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    views: row.views,
    distance: row.distance,
    comments_count: row.comments_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
    expires_at: row.expires_at,
    seller: owner ? {
      id: owner.id,
      full_name: owner.full_name,
      village_name: owner.village_name,
      profile_picture_url: owner.profile_picture_url,
      phone_number: owner.phone_number,
      bio: owner.bio,
    } : null,
  };
}

function listingId(req: Request): number {
  const id = Number(req.params.id);
  if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
    throw new ApiError(400, 'Invalid listing ID');
  }
  return id;
}

function findListing(req: Request): Listing {
  const listing = getListingById(listingId(req));
  if (!listing) throw new ApiError(404, 'Listing not found');
  return listing;
}

function findOwnedListing(req: Request): Listing {
  const listing = findListing(req);
  if (listing.user_id !== req.user!.id) throw new ApiError(403, 'You can only manage your own listings');
  return listing;
}

function positiveInteger(value: unknown, name: string, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new ApiError(400, `Invalid ${name}`);
  }
  return Number(value);
}

const numeric = z.string().regex(/^\d+(?:\.\d+)?$/).transform(Number).pipe(z.number().finite());
const filterSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  q: z.string().trim().min(1).max(100).optional(),
  type: listingCreateSchema.shape.listing_type.optional(),
  category: z.string().transform(value => value.split(',')).pipe(z.array(listingCreateSchema.shape.category).max(9)).optional(),
  price_min: numeric.optional(),
  price_max: numeric.optional(),
  distance: numeric.pipe(z.number().positive().max(20016)).optional(),
  sort: z.enum(['recent', 'nearest', 'price_asc', 'price_desc']).optional(),
}).strict();

function searchOrigin(req: Request) {
  const header = req.headers.authorization;
  if (!header) return undefined;
  let id: number;
  try {
    id = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : '').id;
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
  const user = getUser(id);
  if (user?.latitude == null || user.longitude == null) return undefined;
  return { latitude: user.latitude, longitude: user.longitude };
}

export const listListings = asyncHandler((req: Request, res: Response) => {
  const { category, q, distance, sort, price_min, price_max, type } = filterSchema.parse(req.query);
  if (req.path === '/listings/search' && !q) throw new ApiError(400, 'Enter a search term');
  if (price_min !== undefined && price_max !== undefined && price_min > price_max) {
    throw new ApiError(400, 'Minimum price cannot exceed maximum price');
  }
  const origin = searchOrigin(req);
  if (!origin && (distance !== undefined || sort === 'nearest')) {
    throw new ApiError(400, 'Set a location in your profile to search by distance');
  }
  const page = positiveInteger(req.query.page, 'page', 1);
  const limit = positiveInteger(req.query.limit, 'limit', 20);
  if (limit > 100) throw new ApiError(400, 'Limit must be at most 100');
  if (!Number.isSafeInteger((page - 1) * limit)) throw new ApiError(400, 'Page is too large');
  const result = getListingPage(page, limit, {
    categories: category, q, distance, sort, price_min, price_max, type, origin,
  });
  ok(res, { ...result, listings: result.listings.map((listing) => serializeListing(listing)) });
});

export const getListing = asyncHandler((req: Request, res: Response) => {
  ok(res, { listing: serializeListing(findListing(req)) });
});

export const postListing = asyncHandler(async (req: Request, res: Response) => {
  const user = getUser(req.user!.id);
  if (!user || !user.is_active) throw new ApiError(401, 'Authentication required');
  if (!hasCompleteProfile(user)) throw new ApiError(403, 'Complete your profile before posting a listing');
  const files = req.files as Express.Multer.File[] | undefined;
  if (files) {
    if ('images' in req.body) throw new ApiError(400, 'Use file uploads for multipart images');
    for (const field of ['price', 'latitude', 'longitude']) {
      const value = req.body[field];
      if (typeof value === 'string' && value.trim()) req.body[field] = Number(value);
    }
    if (req.body.price_negotiable === 'true') req.body.price_negotiable = true;
    if (req.body.price_negotiable === 'false') req.body.price_negotiable = false;
  }
  const data = listingCreateSchema.parse(req.body);
  if (data.images.some(isListingImage)) throw new ApiError(400, 'Upload new photos for each listing');
  const stored = files?.length ? await storeImages(files, 'listing') : [];
  if (stored.length) data.images = stored.map(image => image.url);
  let listing: Listing;
  try {
    listing = createListing(user.id, data);
  } catch (error) {
    await Promise.all(stored.map(removeStoredImage));
    throw error;
  }
  ok(res, { listing: serializeListing(listing, user) }, 'Listing created', 201);
});

export const putListing = asyncHandler((req: Request, res: Response) => {
  const current = findOwnedListing(req);
  const listing = updateListing(current.id, req.body);
  if (!listing) throw new ApiError(404, 'Listing not found');
  ok(res, { listing: serializeListing(listing) }, 'Listing updated');
});

export const removeListing = asyncHandler(async (req: Request, res: Response) => {
  const listing = findOwnedListing(req);
  if (!deleteListing(listing.id)) throw new ApiError(404, 'Listing not found');
  await removeListingImages(listing.images);
  ok(res, null, 'Listing deleted');
});
