import { z } from 'zod';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ok } from '../middleware/error.js';
import { pagination, resourceId } from '../middleware/parameters.js';
import { notificationType, deleteNotification, getUserNotifications, markAsRead, unreadCount } from '../models/notification.js';

import { publishRead, publishUnreadCount } from '../services/notifications.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const type = notificationType.optional().parse(req.query.type);
  ok(res, getUserNotifications(req.user!.id, pagination(req), type));
});

router.get('/count', (req, res) => {
  ok(res, { count: unreadCount(req.user!.id) });
});

router.post('/:id/read', (req, res) => {
  const id = resourceId(req, 'notification');
  const { read } = z.object({ read: z.boolean().default(true) }).parse(req.body ?? {});
  const notification = markAsRead(req.user!.id, id, read);
  publishRead(req.user!.id, id, read);
  ok(res, { notification });
});

router.delete('/:id', (req, res) => {
  deleteNotification(req.user!.id, resourceId(req, 'notification'));
  publishUnreadCount(req.user!.id);
  ok(res, null, 'Notification deleted');
});

export default router;
