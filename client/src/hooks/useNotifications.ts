import { useCallback, useEffect, useState } from 'react';
import { useConversations } from './useConversations';
import { useAuth } from './useAuth';
import { notificationService, type NotificationPage } from '../services/notificationService';

function useRefresh() {
  const { socket, connected } = useConversations();
  const userId = useAuth().user?.id;
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (!userId) return;
    const events = ['new_notification', 'notification_read', 'notification_count_update'];
    for (const event of events) socket?.on(event, refresh);
    const timer = window.setInterval(refresh, connected ? 60000 : 10000);
    window.addEventListener('focus', refresh);
    return () => {
      for (const event of events) socket?.off(event, refresh);
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [socket, userId, connected, refresh]);
  return { userId, revision, connected, refresh };
}

export function useNotificationCount() {
  const { userId, revision, connected } = useRefresh();
  const [count, setCount] = useState<number>();
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    notificationService.count(controller.signal).then(value => {
      if (!controller.signal.aborted) setCount(value);
    }).catch(() => {
      if (!controller.signal.aborted) setCount(undefined);
    });
    return () => controller.abort();
  }, [userId, revision, connected]);
  return count;
}

export function useNotifications(limit: number, type?: string) {
  const { userId, revision, connected, refresh } = useRefresh();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NotificationPage>();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    notificationService.list(page, limit, controller.signal, type).then(result => {
      if (controller.signal.aborted) return;
      if (page > 1 && !result.notifications.length) {
        setPage(Math.max(1, Math.ceil(result.total / limit)));
        return;
      }
      setData(result);
      setError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [page, userId, revision, connected, limit, type]);
  return { data, page, setPage, error, refresh };
}
