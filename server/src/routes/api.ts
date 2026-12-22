import { Router } from 'express';
import env from '../config/env.js';
import {
  emailRequestOtp,
  login,
  me,
  phoneRequestOtp,
  refreshToken,
  register,
  verifyOtpLogin,
} from '../controllers/auth.controller.js';
import { getUserListings } from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, message: 'OK', data: { status: 'up', env: env.NODE_ENV, time: new Date().toISOString() } });
});

router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/otp/request/phone', phoneRequestOtp);
router.post('/auth/otp/request/email', emailRequestOtp);
router.post('/auth/otp/verify', verifyOtpLogin);
router.get('/auth/me', requireAuth, me);
router.post('/auth/refresh', requireAuth, refreshToken);

router.post('/uploads', requireAuth, upload.array('images', 5), (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  res.status(201).json({
    success: true,
    message: 'Uploaded',
    data: files.map((f) => `/uploads/${f.filename}`),
  });
});

router.get('/users/:id/listings', getUserListings);

router.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found', data: null, error: null });
});

export default router;
