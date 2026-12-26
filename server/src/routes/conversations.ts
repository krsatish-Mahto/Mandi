import { Router, type Request } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { ok } from '../middleware/error.js';
import { pagination, resourceId } from '../middleware/parameters.js';
import { getConversation, getConversations, hideConversation, openConversation, type Conversation } from '../models/conversation.js';
import { getConversationMessages, messageIds } from '../models/message.js';
import { markSeen, online, sendMessage } from '../socket/chatHandlers.js';

const router = Router();
router.use(requireAuth);
const id = (req: Request) => resourceId(req, 'conversation');

function serialize(row: Conversation) {
  const { hidden_through, ...data } = row;
  return { ...data, archived: Boolean(row.archived), online: online(row.participant_id) };
}

router.get('/', (req, res) => {
  const data = getConversations(req.user!.id, pagination(req));
  ok(res, { ...data, conversations: data.conversations.map(serialize) });
});
router.post('/listing/:id', (req, res) => {
  const conversation = openConversation(resourceId(req, 'listing'), req.user!.id);
  ok(res, { conversation: serialize(conversation) });
});
router.get('/:id', (req, res) => {
  const conversation = getConversation(id(req), req.user!.id);
  const history = getConversationMessages(conversation, pagination(req));
  ok(res, { conversation: serialize(conversation), ...history });
});
router.get('/:id/messages', (req, res) => {
  const conversation = getConversation(id(req), req.user!.id);
  const before = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().safe()).optional().parse(req.query.before);
  ok(res, getConversationMessages(conversation, pagination(req), before));
});
router.post('/:id/send-message', (req, res) => {
  const message = sendMessage(id(req), req.user!.id, req.body);
  ok(res, { message }, 'Message sent', 201);
});
router.post('/:id/mark-seen', (req, res) => {
  const body = z.object({ message_ids: messageIds.optional() }).strict().parse(req.body ?? {});
  ok(res, markSeen(id(req), req.user!.id, body.message_ids));
});
router.delete('/:id', (req, res) => {
  hideConversation(id(req), req.user!.id);
  ok(res, null, 'Conversation removed');
});

export default router;
