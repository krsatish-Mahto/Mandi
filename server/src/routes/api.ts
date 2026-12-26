import { Router } from 'express';
import notifications from './notifications.js';
import conversations from './conversations.js';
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
import { optionalUserId, requireAuth } from '../middleware/auth.js';
import { resourceId, pagination } from '../middleware/parameters.js';
import { createComment, deleteComment, getCommentsByListing, getCommentReplies } from '../models/comment.js';
import { getInterest, setInterest } from '../models/interest.js';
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

router.use('/conversations', conversations);
router.use('/notifications', notifications);

router.get('/listings', listListings);
router.get('/listings/search', listListings);
router.get('/listings/:id', getListing);
router.get('/listings/:id/comments', (req, res) => {
  ok(res, getCommentsByListing(resourceId(req, 'listing'), pagination(req)));
});
router.post('/listings/:id/comments', requireAuth, (req, res) => {
  const comment = createComment(req.user!.id, resourceId(req, 'listing'), req.body);
  ok(res, { comment }, 'Comment posted', 201);
});
router.get('/comments/:id/replies', (req, res) => {
  ok(res, getCommentReplies(resourceId(req, 'comment'), pagination(req)));
});
router.post('/comments/:id/replies', requireAuth, (req, res) => {
  const comment = createComment(req.user!.id, resourceId(req, 'comment'), req.body, true);
  ok(res, { comment }, 'Reply posted', 201);
});
router.delete('/comments/:id', requireAuth, (req, res) => {
  deleteComment(resourceId(req, 'comment'), req.user!.id);
  ok(res, null, 'Comment deleted');
});
router.get('/listings/:id/interested', (req, res) => {
  ok(res, getInterest(resourceId(req, 'listing'), optionalUserId(req)));
});
router.post('/listings/:id/interested', requireAuth, (req, res) => {
  ok(res, setInterest(resourceId(req, 'listing'), req.user!.id, true));
});
router.delete('/listings/:id/interested', requireAuth, (req, res) => {
  ok(res, setInterest(resourceId(req, 'listing'), req.user!.id, false));
});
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
