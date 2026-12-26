import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotificationCount, useNotifications } from '../../hooks/useNotifications';
import { NotificationLink } from '../../pages/NotificationsPage';

function RecentNotifications() {
  const { data, error, refresh } = useNotifications(5);
  return (
    <section aria-label="Recent notifications" className="absolute right-3 sm:right-0 top-full mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl bg-white text-dark shadow-xl border border-gray-200">
      <h2 className="font-bold px-4 py-3">Notifications</h2>
      <div className="max-h-[55vh] overflow-y-auto divide-y divide-gray-100">
        {error && <button className="p-4 text-error" onClick={refresh}>Unable to load. Retry</button>}
        {!data && !error && <p className="p-4">Loading?</p>}
        {data?.total === 0 && <p className="p-4 text-gray-500">No notifications yet.</p>}
        {data?.notifications.map(item => <NotificationLink key={item.id} item={item} />)}
      </div>
      <Link to="/notifications" className="block text-center text-primary font-semibold p-3 border-t border-gray-100">View all</Link>
    </section>
  );
}

export default function NotificationBell() {
  const count = useNotificationCount();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={panel} className="sm:relative">
      <button ref={button} aria-label={count === undefined ? 'Notifications' : 'Notifications, ' + count + ' unread'}
        aria-expanded={open} onClick={() => setOpen(!open)}
        className="relative p-2 rounded-full text-xl hover:bg-gray-800">
        <span aria-hidden="true">??</span>
        {!!count && <span className="absolute top-0 right-0 text-xs px-1 bg-red-600 rounded-full text-white">
          {count > 99 ? '99+' : count}
        </span>}
      </button>
      {open && <RecentNotifications />}
    </div>
  );
}
