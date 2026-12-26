import { useEffect, useState } from 'react';
import { commentService, type CommentPage, type PublicComment } from '../services/commentService';
import { authErrorMessage } from '../services/authService';
import { useAuth } from './useAuth';

export function useComments(path: string, replies = false) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<CommentPage>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    commentService.page(path, page, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.page > 1 && !result.comments.length) {
        setPage(Math.max(1, Math.ceil(result.total / result.limit)));
        return;
      }
      setData(result);
      setError('');
    }).catch(error => {
      if (!controller.signal.aborted) setError(authErrorMessage(error, 'Could not load comments.'));
    });
    return () => controller.abort();
  }, [path, page, revision]);

  const refresh = () => setRevision(value => value + 1);
  const current = data?.page === page ? data : undefined;
  return { path, replies, page, setPage, data: current, setData, error, setError, pending, setPending, refresh };
}

export function useComment(thread: ReturnType<typeof useComments>) {
  const { user } = useAuth();
  const { data, path, replies, pending, setPending, setData, setError, refresh, setPage } = thread;

  async function change(content: string, removing?: PublicComment) {
    if (!user || !data || pending) return false;
    setPending(true);
    setError('');
    const optimistic: PublicComment = {
      id: -1, author: user.name, user_id: Number(user.id), content, created_at: new Date().toISOString(), reply_count: 0,
    };
    const comments = removing
      ? data.comments.filter(row => row.id !== removing.id)
      : replies ? [...data.comments, optimistic] : [optimistic, ...data.comments];
    const count = data.count === undefined ? undefined : data.count + (removing ? -1 : 1);
    setData({ ...data, comments, count });
    try {
      if (removing) {
        await commentService.remove(removing.id);
      } else {
        const saved = await commentService.post(path, content);
        setData({ ...data, count, comments: comments.map(row => row.id === -1 ? saved : row) });
        setPage(replies ? Math.ceil((data.total + 1) / data.limit) : 1);
      }
      refresh();
      return true;
    } catch (error) {
      setData(data);
      setError(authErrorMessage(error, 'Could not update this comment. Please retry.'));
      return false;
    } finally {
      setPending(false);
    }
  }

  return { post: (text: string) => change(text), remove: (row: PublicComment) => change('', row) };
}
