import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useSocket } from './useSocket';
import { useAuth } from './useAuth';
import { chatService } from '../services/chatService';
import type { Conversation } from '../types';

export function useInbox() {
  const userId = useAuth().user?.id;
  const { socket, connected } = useSocket();
  const [items, setItems] = useState<Conversation[]>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    chatService.list(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setItems(data);
      setError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [userId, revision, connected]);

  useEffect(() => {
    if (!socket) return;
    const events = ['new_message', 'message_sent', 'message_seen'];
    for (const event of events) socket.on(event, refresh);
    const timer = window.setInterval(refresh, connected ? 60000 : 10000);
    return () => {
      window.clearInterval(timer);
      for (const event of events) socket.off(event, refresh);
    };
  }, [socket, connected, refresh]);
  const unread = items?.reduce((sum, item) => sum + item.unread, 0) ?? 0;
  return { items, error, unread, socket, connected, refresh };
}

export const Inbox = createContext<ReturnType<typeof useInbox> | null>(null);

export function useConversations() {
  const inbox = useContext(Inbox);
  if (!inbox) throw new Error('Missing conversations provider');
  return inbox;
}
