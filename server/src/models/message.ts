import { z } from 'zod';
import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';
import { getConversation, type Conversation, type Page } from './conversation.js';
import { storeNotification } from '../services/notifications.js';
import { getUser } from './user.js';

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  is_seen: boolean;
  seen_at: string | null;
  created_at: string;
}

const messageInput = z.object({
  content: z.string().trim().min(1).max(2000),
  request_id: z.string().uuid().optional(),
}).strict();

function decode(row: unknown): Message {
  const message = row as Message;
  return { ...message, is_seen: Boolean(message.is_seen) };
}

export function getConversationMessages(conversation: Conversation, { page, limit, offset }: Page, before?: number) {
  const where = ' WHERE conversation_id = ? AND id > ?' + (before ? ' AND id < ?' : '');
  const params = [conversation.id, conversation.hidden_through];
  if (before) params.push(before);
  const messages = db.prepare('SELECT * FROM messages' + where + ' ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(...params, limit, offset).map(decode);
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM messages' + where).get(...params) as { total: number };
  return { messages, total, page, limit, has_more: offset + messages.length < total };
}

export function createMessage(id: number, senderId: number, body: unknown) {
  const { content, request_id } = messageInput.parse(body);
  db.exec('BEGIN IMMEDIATE');
  let message: Message;
  let publish: () => void;
  try {
    const conversation = getConversation(id, senderId);
    if (request_id) {
      const previous = db.prepare(`
        SELECT m.* FROM message_requests r JOIN messages m ON m.id = r.message_id
        WHERE r.sender_id = ? AND r.request_id = ?
      `).get(senderId, request_id);
      if (previous) {
        const existing = decode(previous);
        if (existing.conversation_id !== id || existing.content !== content) throw new ApiError(409, 'Request ID already used');
        db.exec('COMMIT');
        return { message: existing, created: false };
      }
    }
    if (conversation.archived) throw new ApiError(400, 'This conversation is read-only');
    const receiver = conversation.participant_id;
    message = decode(db.prepare(`
      INSERT INTO messages (conversation_id, sender_id, receiver_id, content)
      VALUES (?, ?, ?, ?) RETURNING *
    `).get(id, senderId, receiver, content));
    if (request_id) {
      db.prepare('INSERT INTO message_requests (sender_id, request_id, message_id) VALUES (?, ?, ?)')
        .run(senderId, request_id, message.id);
    }
    db.prepare('UPDATE conversations SET last_message_at = ?, updated_at = ?, last_message_content = ? WHERE id = ?')
      .run(message.created_at, message.created_at, content, id);
    const name = getUser(senderId)?.full_name || 'A member';
    publish = storeNotification(receiver, 'new_message', id, 'New message from ' + name);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  publish();
  return { message, created: true };
}

export const messageIds = z.array(z.number().int().positive().safe()).min(1).max(100);

export function markMessageAsSeen(id: number, userId: number, ids?: number[]) {
  const conversation = getConversation(id, userId);
  const seen_at = new Date().toISOString();
  const filter = ids ? ' AND id IN (' + ids.map(() => '?').join(',') + ')' : '';
  const rows = db.prepare(`
    UPDATE messages SET is_seen = 1, seen_at = ?
    WHERE conversation_id = ? AND receiver_id = ? AND is_seen = 0 AND id > ?
  ` + filter + ' RETURNING id').all(seen_at, id, userId, conversation.hidden_through, ...(ids ?? []));
  return {
    conversation_id: id, sender_id: conversation.participant_id, receiver_id: userId,
    message_ids: rows.map(row => Number(row.id)), seen_at,
  };
}
