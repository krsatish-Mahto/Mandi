import { useToast } from '../../hooks/useToast';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useComment, useComments } from '../../hooks/useComments';
import type { PublicComment } from '../../services/commentService';
import { getTimeAgo } from '../../utils/helpers';
import CommentInput from './CommentInput';

type Thread = ReturnType<typeof useComments>;

function Pagination({ thread }: { thread: Thread }) {
  const { data, page, pending, setPage } = thread;
  if (!data || data.total <= data.limit) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <button disabled={pending || page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page} of {Math.ceil(data.total / data.limit)}</span>
      <button disabled={pending || page * data.limit >= data.total} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}

function CommentRow({ row, thread, onReply, onDeleted }: { row: PublicComment; thread: Thread; onReply?: () => void; onDeleted?: () => void }) {
  const { user } = useAuth();
  const { remove } = useComment(thread);
  return (
    <div className="space-y-1 break-words">
      <div className="flex items-center flex-wrap gap-2 text-xs text-gray-500">
        {row.user_id && <Link className="font-semibold text-primary" to={'/profile/' + row.user_id}>{row.author || 'Member'}</Link>}
        <time dateTime={row.created_at}>{getTimeAgo(row.created_at)}</time>
      </div>
      <p className="text-sm whitespace-pre-wrap">{row.content ?? 'Comment deleted'}</p>
      {row.content && <div className="flex gap-3 text-xs font-medium">
        {onReply && <button className="text-primary" disabled={thread.pending} onClick={onReply}>Reply</button>}
        {String(row.user_id) === user?.id && <button className="text-error" disabled={thread.pending} onClick={async () => { if (await remove(row)) onDeleted?.(); }}>Delete comment</button>}
      </div>}
    </div>
  );
}

function Replies({ parent, parentThread, replying, close }: {
  parent: PublicComment; parentThread: Thread; replying: boolean; close: () => void;
}) {
  const thread = useComments('/comments/' + parent.id + '/replies', true);
  const { post } = useComment(thread);
  return (
    <div className="ml-3 sm:ml-6 border-l-2 border-green-200 pl-3 space-y-3">
      {thread.data?.comments.map(row => <CommentRow key={row.id} row={row} thread={thread} onDeleted={parentThread.refresh} />)}
      <Pagination thread={thread} />
      {thread.error && <p role="alert" className="form-error">{thread.error}</p>}
      {replying && thread.data && <CommentInput author={parent.author || 'Member'} pending={thread.pending} cancel={close}
        submit={async text => {
          if (!await post(text)) return false;
          close();
          parentThread.refresh();
          return true;
        }} />}
    </div>
  );
}

export default function CommentsSection({ thread, active }: { thread: Thread; active: boolean }) {
  const toast = useToast();
  const [replyId, setReplyId] = useState<number>();
  const { post } = useComment(thread);
  return (
    <section id="comments" className="scroll-mt-28 bg-white rounded-2xl border border-gray-200 p-5 sm:p-8 space-y-5">
      <h2 className="text-lg font-bold">Public comments ({thread.data?.count ?? 0})</h2>
      {thread.error && <p role="alert" className="form-error">{thread.error} <button onClick={thread.refresh}>Retry</button></p>}
      {!thread.data && !thread.error && <p role="status">Loading comments...</p>}
      {active && thread.data && <CommentInput pending={thread.pending} submit={async text => {
        const posted = await post(text);
        if (posted) toast('Comment posted');
        return posted;
      }} />}
      {thread.data?.comments.length === 0 && <p className="text-sm text-gray-500">No comments yet.</p>}
      {thread.data?.comments.map(row => (
        <article key={row.id} className="bg-gray-50 rounded-xl p-4 space-y-3">
          <CommentRow row={row} thread={thread} onReply={active && row.id > 0 ? () => setReplyId(row.id) : undefined} />
          {(row.reply_count > 0 || replyId === row.id) && <Replies parent={row} parentThread={thread}
            replying={replyId === row.id} close={() => setReplyId(undefined)} />}
        </article>
      ))}
      <Pagination thread={thread} />
    </section>
  );
}
