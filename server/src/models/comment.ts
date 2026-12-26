import { z } from 'zod';
import { db } from '../config/db.js';
import env from '../config/env.js';
import { ApiError } from '../middleware/error.js';
import { storeNotification } from '../services/notifications.js';
import { requireListing } from './listing.js';
import { getUser } from './user.js';

interface Comment {
  id: number;
  listing_id: number;
  user_id: number | null;
  author: string | null;
  content: string | null;
  parent_comment_id: number | null;
  created_at: string;
  reply_count: number;
}

interface Page {
  page: number;
  limit: number;
  offset: number;
}

const input = z.object({ content: z.string().trim().min(1).max(500) }).strict();

const fields = `
  SELECT c.id, c.listing_id, c.parent_comment_id, c.created_at,
    CASE WHEN c.is_deleted = 0 THEN c.user_id END AS user_id,
    CASE WHEN c.is_deleted = 0 THEN u.full_name END AS author,
    CASE WHEN c.is_deleted = 0 THEN c.content END AS content,
    (SELECT COUNT(*) FROM comments r WHERE r.parent_comment_id = c.id
      AND r.listing_id = c.listing_id AND r.is_deleted = 0) AS reply_count
  FROM comments c JOIN users u ON u.id = c.user_id
`;

function getComment(id: number) {
  const row = db.prepare(fields + ' WHERE c.id = ?').get(id) as Comment | undefined;
  if (!row || (!row.content && !row.reply_count)) throw new ApiError(404, 'Comment not found');
  return row;
}

function readPage(listingId: number, parentId: number | null, { page, limit, offset }: Page) {
  const where = parentId === null
    ? 'c.parent_comment_id IS NULL AND (c.is_deleted = 0 OR EXISTS (SELECT 1 FROM comments r WHERE r.parent_comment_id = c.id AND r.listing_id = c.listing_id AND r.is_deleted = 0))'
    : 'c.parent_comment_id = ? AND c.is_deleted = 0';
  const params = parentId === null ? [listingId] : [listingId, parentId];
  const condition = ' WHERE c.listing_id = ? AND ' + where;
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM comments c' + condition).get(...params) as { total: number };
  const order = parentId === null ? ' DESC' : ' ASC';
  const comments = db.prepare(fields + condition + ' ORDER BY c.id' + order + ' LIMIT ? OFFSET ?')
    .all(...params, limit, offset) as unknown as Comment[];
  return { comments, total, page, limit };
}

export function getCommentsByListing(id: number, page: Page) {
  requireListing(id);
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM comments WHERE listing_id = ? AND is_deleted = 0')
    .get(id) as { count: number };
  return { ...readPage(id, null, page), count };
}

export function getCommentReplies(id: number, page: Page) {
  const parent = getComment(id);
  requireListing(parent.listing_id);
  if (parent.parent_comment_id !== null) throw new ApiError(400, 'Replies have no nested threads');
  return readPage(parent.listing_id, id, page);
}

export function createComment(userId: number, targetId: number, body: unknown, reply = false) {
  const { content } = input.parse(body);
  const parent = reply ? getComment(targetId) : undefined;
  if (parent && (parent.parent_comment_id !== null || parent.user_id === null)) {
    throw new ApiError(400, 'Reply to an existing top-level comment');
  }
  const listing = requireListing(parent?.listing_id ?? targetId, true);
  db.exec('BEGIN IMMEDIATE');
  let publish: (() => void) | undefined;
  let comment: Comment;
  try {
    const result = db.prepare('INSERT INTO comments (listing_id, user_id, content, parent_comment_id) VALUES (?, ?, ?, ?)')
      .run(listing.id, userId, content, parent?.id ?? null);
    comment = getComment(Number(result.lastInsertRowid));
    const recipient = parent?.user_id ?? listing.user_id;
    if (recipient !== userId) {
      const name = getUser(userId)?.full_name || 'A member';
      const message = parent ? name + ' replied to your comment on ' + listing.title : name + ' commented on ' + listing.title;
      publish = storeNotification(recipient, parent ? 'comment_reply' : 'new_comment', listing.id, message);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  publish?.();
  return comment;
}

export function deleteComment(id: number, userId: number) {
  const comment = getComment(id);
  requireListing(comment.listing_id);
  if (comment.user_id === null) throw new ApiError(404, 'Comment not found');
  if (comment.user_id !== userId && !env.ADMIN_USER_IDS.has(userId)) {
    throw new ApiError(403, 'You can only delete your own comments');
  }
  const result = db.prepare('UPDATE comments SET is_deleted = 1 WHERE id = ? AND is_deleted = 0').run(id);
  if (!result.changes) throw new ApiError(404, 'Comment not found');
}
