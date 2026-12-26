import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../hooks/useNotifications';
import { notificationService } from '../services/notificationService';
import { useToast } from '../hooks/useToast';
import type { NotificationItem } from '../types';

const icons = { new_comment: '??', comment_reply: '??', new_interest: '??', new_message: '??', listing_expired: '?' };

export function NotificationLink({ item }: { item: NotificationItem }) {
  const toast = useToast();
  const path = item.type === 'new_message' ? '/chat/' : '/listings/';
  const target = item.related_id ? path + item.related_id : '/notifications';
  return (
    <Link to={target} onClick={() => {
      if (!item.is_read) notificationService.setRead(item.id, true).catch(() => toast('Could not mark as read', 'error'));
    }} className={'flex gap-3 p-4 flex-1 min-w-0 hover:bg-gray-50 ' + (item.is_read ? '' : 'bg-green-50 font-semibold')}>
      <span aria-hidden="true">{icons[item.type]}</span>
      <span className="text-sm break-words min-w-0">
        {item.message}
        <time dateTime={item.created_at} className="block text-xs font-normal text-gray-500 mt-1">
          {new Date(item.created_at).toLocaleString()}
        </time>
      </span>
    </Link>
  );
}

function NotificationRow({ item, refresh }: { item: NotificationItem; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function update(remove: boolean) {
    setBusy(true);
    try {
      if (remove) await notificationService.remove(item.id);
      else await notificationService.setRead(item.id, !item.is_read);
      refresh();
    } catch {
      toast('Could not update notification', 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="flex flex-col sm:flex-row sm:items-center">
      <NotificationLink item={item} />
      <div className="flex gap-4 p-4 text-sm font-medium">
        <button disabled={busy} className="text-primary" onClick={() => update(false)}>
          {item.is_read ? 'Mark unread' : 'Mark read'}
        </button>
        <button disabled={busy} className="text-error" onClick={() => update(true)}>Delete notification</button>
      </div>
    </article>
  );
}

export default function NotificationsPage() {
  const [type, setType] = useState('');
  const { page, setPage, data, error, refresh } = useNotifications(20, type || undefined);
  return (
    <div className="container-primary py-6 pb-24">
      <h1 className="text-2xl font-bold mb-4">Notifications</h1>
      <select aria-label="Notification type" className="input-field mb-4 max-w-64" value={type}
        onChange={event => {
          setPage(1);
          setType(event.target.value);
        }}>
        <option value="">All notifications</option>
        <option value="new_message">Messages</option>
        <option value="new_comment">Comments</option>
        <option value="comment_reply">Replies</option>
        <option value="new_interest">Interest</option>
        <option value="listing_expired">Expired listings</option>
      </select>
      {error && <button className="text-error" onClick={refresh}>Unable to load. Retry</button>}
      {!data && !error && <p>Loading?</p>}
      {data?.total === 0 && <p>No notifications yet.</p>}
      <div className="bg-white rounded-xl overflow-hidden divide-y divide-gray-100">
        {data?.notifications.map(item => <NotificationRow key={item.id} item={item} refresh={refresh} />)}
      </div>
      {data && data.total > data.limit && <nav className="flex gap-4 justify-center mt-4">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {Math.ceil(data.total / data.limit)}</span>
        <button disabled={page * data.limit >= data.total} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </div>
  );
}
