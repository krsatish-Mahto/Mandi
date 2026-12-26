import { Router } from 'express';
import env from '../config/env.js';
import {
  login,
  logout,
  me,
  refreshToken,
  register,
} from '../controllers/auth.controller.js';
import { getUserListings, getUserProfile, requireProfileOwner, updateUserProfile, uploadProfilePicture } from '../controllers/users.controller.js';
import { getListing, listListings, postListing, putListing, removeListing } from '../controllers/listings.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { listingUpload, upload } from '../middleware/upload.js';
import { asyncHandler, ok } from '../middleware/error.js';
import { MAX_IMAGE_COUNT, storeImages } from '../services/images.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, message: 'OK', data: { status: 'up', env: env.NODE_ENV, time: new Date().toISOString() } });
});

router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/me', requireAuth, me);
router.post('/auth/refresh', requireAuth, refreshToken);
router.post('/auth/logout', requireAuth, logout);

router.get('/listings', listListings);
router.get('/listings/search', listListings);
router.get('/listings/:id', getListing);
router.post('/listings', requireAuth, listingUpload, postListing);
router.put('/listings/:id', requireAuth, putListing);
router.delete('/listings/:id', requireAuth, removeListing);

router.post('/uploads', requireAuth, upload.array('images', MAX_IMAGE_COUNT), asyncHandler(async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const images = await storeImages(files);
  ok(res, images.map((image) => image.url), 'Uploaded', 201);
}));

router.get('/users/:id/listings', getUserListings);
router.get('/users/:id', getUserProfile);
router.put('/users/:id', requireAuth, requireProfileOwner, updateUserProfile);
router.post('/users/:id/profile-picture', requireAuth, requireProfileOwner, upload.single('image'), uploadProfilePicture);

router.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found', data: null, error: null });
});

export default router;
