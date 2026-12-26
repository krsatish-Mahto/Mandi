import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { useConversations } from './useConversations';
import { chatService, type Receipt } from '../services/chatService';
import type { Conversation, Message } from '../types';

const historyCache = new Map<string, Message[]>();

function merge(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map(row => [row.id, row]));
  for (const row of incoming) {
    if (!byId.get(row.id)?.is_seen || row.is_seen) byId.set(row.id, row);
  }
  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

export function useConversation(id: number) {
  const { socket, connected, refresh } = useConversations();
  const { user } = useAuth();
  const key = user?.id + ':' + id;
  const [conversation, setConversation] = useState<Conversation>();
  const [messages, setMessages] = useState<Message[]>(() => historyCache.get(key) ?? []);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [visible, setVisible] = useState(!document.hidden);
  const historyRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      chatService.detail(id, controller.signal).then(data => {
        if (controller.signal.aborted) return;
        setConversation(data.conversation);
        setMessages(old => merge(old, data.messages));
        setHasMore(data.has_more);
        setError('');
      }).catch(() => {
        if (!controller.signal.aborted) setError('Could not load this conversation.');
      });
    };
    load();
    const timer = connected ? undefined : window.setInterval(load, 10000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [id, connected, revision]);

  useEffect(() => {
    if (!socket || !connected) return;
    const join = { conversation_id: id };
    const incoming = (message: Message) => {
      if (message.conversation_id === id) setMessages(old => merge(old, [message]));
    };
    const receipt = (data: Receipt) => {
      if (data.conversation_id !== id) return;
      setMessages(old => old.map(row => data.message_ids.includes(row.id)
        ? { ...row, is_seen: true, seen_at: data.seen_at } : row));
    };
    const presence = (event: { conversation_id: number; user_id: number; online: boolean }) => {
      if (event.conversation_id !== id || event.user_id === Number(user?.id)) return;
      setConversation(old => old && { ...old, online: event.online });
    };
    socket.on('new_message', incoming);
    socket.on('message_sent', incoming);
    socket.on('message_seen', receipt);
    socket.on('presence', presence);
    socket.emit('join_conversation', join);
    return () => {
      socket.off('new_message', incoming);
      socket.off('message_sent', incoming);
      socket.off('message_seen', receipt);
      socket.off('presence', presence);
      if (socket.connected) socket.emit('leave_conversation', join);
    };
  }, [socket, connected, id, user?.id]);

  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  useEffect(() => {
    if (!visible || !conversation) return;
    const ids = messages.filter(row => !row.is_seen && row.receiver_id === Number(user?.id)).map(row => row.id);
    if (!ids.length) return;
    let cancelled = false;
    chatService.seen(socket, id, ids.slice(0, 100)).then(result => {
      if (cancelled) return;
      if (!result.message_ids.length) {
        setRevision(value => value + 1);
        return;
      }
      setMessages(old => old.map(row => result.message_ids.includes(row.id)
        ? { ...row, is_seen: true, seen_at: result.seen_at } : row));
      refresh();
    }).catch(() => {
      if (!cancelled) setError('Could not update read receipts.');
    });
    return () => { cancelled = true; };
  }, [visible, conversation, messages, socket, id, user?.id, refresh]);

  useEffect(() => {
    if (messages.length) historyCache.set(key, messages.slice(-30));
    if (historyCache.size > 20) historyCache.delete(historyCache.keys().next().value!);
  }, [key, messages]);

  useEffect(() => () => historyRequest.current?.abort(), []);

  async function loadEarlier() {
    if (loading || !messages.length) return;
    setLoading(true);
    const controller = new AbortController();
    historyRequest.current = controller;
    try {
      const result = await chatService.earlier(id, messages[0].id, controller.signal);
      setMessages(old => merge(old, result.messages));
      setHasMore(result.has_more);
    } catch {
      if (!controller.signal.aborted) setError('Could not load earlier messages.');
    } finally {
      setLoading(false);
    }
  }

  return { conversation, messages, setMessages, hasMore, loadEarlier, loading, error, retry: () => setRevision(n => n + 1) };
}

export function useChat(id: number) {
  const thread = useConversation(id);
  const { socket, refresh } = useConversations();
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  async function send(content: string) {
    if (sending) return false;
    setSending(true);
    setSendError('');
    try {
      const message = await chatService.send(socket, id, content);
      thread.setMessages(old => merge(old, [message]));
      refresh();
      return true;
    } catch {
      setSendError('Message could not be sent. Please try again.');
      return false;
    } finally {
      setSending(false);
    }
  }
  return { ...thread, send, sending, sendError };
}
