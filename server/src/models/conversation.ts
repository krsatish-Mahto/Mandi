import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';
import { requireListing } from './listing.js';

export interface Conversation {
  id: number;
  listing_id: number;
  buyer_id: number;
  seller_id: number;
  participant_id: number;
  participant_name: string;
  participant_avatar: string | null;
  listing_title: string;
  archived: number;
  last_message_at: string | null;
  last_message_content: string | null;
  created_at: string;
  updated_at: string;
  unread: number;
  hidden_through: number;
}

export interface Page {
  page: number;
  limit: number;
  offset: number;
}

const fields = `
  SELECT c.*, u.id AS participant_id, u.full_name AS participant_name,
    u.profile_picture_url AS participant_avatar, l.title AS listing_title,
    (l.is_deleted OR l.status <> 'active') AS archived,
    COALESCE(v.hidden_through, 0) AS hidden_through,
    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id
      AND m.receiver_id = ? AND m.is_seen = 0 AND m.id > COALESCE(v.hidden_through, 0)) AS unread
  FROM conversations c
  JOIN listings l ON l.id = c.listing_id
  JOIN users u ON u.id = CASE WHEN c.buyer_id = ? THEN c.seller_id ELSE c.buyer_id END
  LEFT JOIN conversation_visibility v ON v.conversation_id = c.id AND v.user_id = ?
`;

export function getConversation(id: number, userId: number): Conversation {
  const row = db.prepare(fields + ' WHERE c.id = ? AND (c.buyer_id = ? OR c.seller_id = ?)')
    .get(userId, userId, userId, id, userId, userId) as Conversation | undefined;
  if (!row) throw new ApiError(404, 'Conversation not found');
  if (row.hidden_through && !db.prepare('SELECT 1 FROM messages WHERE conversation_id = ? AND id > ?')
    .get(id, row.hidden_through)) {
    row.last_message_content = null;
    row.last_message_at = null;
  }
  return row;
}

export function getConversations(userId: number, { page, limit, offset }: Page) {
  const where = `
    WHERE (c.buyer_id = ? OR c.seller_id = ?)
      AND (v.hidden_through IS NULL OR EXISTS (
        SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.id > v.hidden_through
      ))
  `;
  const params = [userId, userId, userId, userId, userId];
  const conversations = db.prepare(fields + where + ' ORDER BY c.updated_at DESC, c.id DESC LIMIT ? OFFSET ?')
    .all(...params, limit, offset) as unknown as Conversation[];
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM (' + fields + where + ')').get(...params) as { total: number };
  return { conversations, total, page, limit };
}

export function openConversation(listingId: number, buyerId: number) {
  const listing = requireListing(listingId, true);
  if (buyerId === listing.user_id) throw new ApiError(400, 'You cannot start a chat with yourself');
  const row = db.prepare(`
    INSERT INTO conversations (listing_id, buyer_id, seller_id) VALUES (?, ?, ?)
    ON CONFLICT(listing_id, buyer_id, seller_id) DO UPDATE SET listing_id = excluded.listing_id
    RETURNING id
  `).get(listingId, buyerId, listing.user_id) as { id: number };
  return getConversation(row.id, buyerId);
}

export function hideConversation(id: number, userId: number) {
  getConversation(id, userId);
  db.prepare(`
    INSERT INTO conversation_visibility (conversation_id, user_id, hidden_through)
    VALUES (?, ?, (SELECT COALESCE(MAX(id), 0) FROM messages WHERE conversation_id = ?))
    ON CONFLICT(conversation_id, user_id) DO UPDATE SET hidden_through = excluded.hidden_through
  `).run(id, userId, id);
}
