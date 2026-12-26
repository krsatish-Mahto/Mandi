import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useConversations } from '../../hooks/useConversations';
import { chatService } from '../../services/chatService';
import { resolveImageUrl } from '../../services/api';
import { getTimeAgo } from '../../utils/helpers';

export default function ChatListPage({ current }: { current?: number }) {
  const { items, refresh, error } = useConversations();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<number>();
  const [failure, setFailure] = useState(false);

  async function remove(id: number) {
    if (deleting || !window.confirm('Delete this conversation from your inbox? The other participant keeps their copy.')) return;
    setDeleting(id);
    setFailure(false);
    try {
      await chatService.remove(id);
      refresh();
      if (id === current) navigate('/chat', { replace: true });
    } catch {
      setFailure(true);
    } finally {
      setDeleting(undefined);
    }
  }

  return (
    <section className={'min-w-0 overflow-y-auto bg-white md:border-r border-gray-200 ' + (current ? 'hidden md:block' : '')}>
      <h1 className="px-4 py-5 font-bold text-xl border-b border-gray-200">Messages</h1>
      {error && <button onClick={refresh} className="p-4 text-error">Unable to load chats. Retry</button>}
      {failure && <p role="alert" className="p-4 text-error">Could not delete conversation.</p>}
      {!items && !error && <p role="status" className="p-4">Loading conversations...</p>}
      {items?.length === 0 && <p className="p-4 text-gray-600">No conversations yet. Open a listing to start a chat.</p>}
      {items?.map(item => (
        <article key={item.id} className={'flex items-center gap-2 p-4 border-b border-gray-100 ' + (item.id === current ? 'bg-green-50' : 'hover:bg-gray-50')}>
          <Link to={'/chat/' + item.id} className="flex flex-1 min-w-0 gap-3 items-center" aria-current={current === item.id ? 'page' : undefined}>
            {item.participant_avatar && <img className="rounded-full w-10 h-10 shrink-0 object-cover" src={resolveImageUrl(item.participant_avatar)} alt="" />}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-bold truncate">{item.participant_name || 'Member'}</p>
              <p className="text-sm text-primary truncate">{item.listing_title}</p>
              <p className="text-xs text-gray-600 truncate">{item.last_message_content || 'Start a conversation'}</p>
              {item.last_message_at && <time className="text-xs text-gray-500" dateTime={item.last_message_at}>{getTimeAgo(item.last_message_at)}</time>}
            </div>
            {item.unread > 0 && <span className="bg-primary text-white text-xs px-2 py-1 rounded-full">{item.unread}</span>}
          </Link>
          <button disabled={!!deleting} className="text-xs text-error" onClick={() => remove(item.id)}>Delete</button>
        </article>
      ))}
    </section>
  );
}
