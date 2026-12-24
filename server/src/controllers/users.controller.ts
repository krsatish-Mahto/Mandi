import type { Request, Response, NextFunction } from 'express';
import { ApiError, asyncHandler, ok } from '../middleware/error.js';
import { getListingsByUser } from '../models/listing.js';
import { getUser, hasCompleteProfile, profileEditSchema, serializeOwnUser, updateUser, type User } from '../models/user.js';
import { removeStoredImage, storeImages } from '../services/images.js';
import { serializeListing } from './listings.controller.js';

function profileId(req: Request): number {
  const id = Number(req.params.id);
  if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
    throw new ApiError(400, 'Invalid user ID');
  }
  return id;
}

function getActiveUser(id: number): User {
  const user = getUser(id);
  if (!user || !user.is_active) throw new ApiError(404, 'User not found');
  return user;
}

export function requireProfileOwner(req: Request, _res: Response, next: NextFunction): void {
  const id = profileId(req);
  if (!req.user) throw new ApiError(401, 'Authentication required');
  if (req.user.id !== id) throw new ApiError(403, 'You can only edit your own profile');
  next();
}

export const getUserProfile = asyncHandler((req: Request, res: Response) => {
  const user = getActiveUser(profileId(req));
  ok(res, {
    id: user.id,
    full_name: user.full_name,
    village_name: user.village_name,
    bio: user.bio,
    profile_picture_url: user.profile_picture_url,
    email_verified: !!user.email_verified,
    profile_complete: hasCompleteProfile(user),
    created_at: user.created_at,
  });
});

export const updateUserProfile = asyncHandler((req: Request, res: Response) => {
  const changes = profileEditSchema.parse(req.body);
  const user = updateUser(req.user!.id, changes);
  if (!user) throw new ApiError(404, 'User not found');
  ok(res, serializeOwnUser(user), 'Profile updated');
});

export const uploadProfilePicture = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) throw new ApiError(400, 'Upload a profile picture in the image field');

  const [image] = await storeImages([file]);
  let user: User | undefined;
  try {
    user = updateUser(req.user!.id, { profile_picture_url: image.url });
    if (!user) throw new ApiError(404, 'User not found');
  } catch (error) {
    // Only delete the new upload if its database update failed.
    await removeStoredImage(image);
    throw error;
  }
  ok(res, serializeOwnUser(user), 'Profile picture uploaded', 201);
});

export const getUserListings = asyncHandler(async (req: Request, res: Response) => {
  const userId = profileId(req);
  const owner = getActiveUser(userId);
  const rows = getListingsByUser(userId);
  ok(res, rows.map((r) => serializeListing(r, owner)));
});
