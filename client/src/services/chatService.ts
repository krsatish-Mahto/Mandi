import type { Socket } from 'socket.io-client';
import type { ApiResponse, Conversation, Message } from '../types';
import api from './api';

export interface History {
  messages: Message[];
  has_more: boolean;
}

export interface Receipt {
  conversation_id: number;
  message_ids: number[];
  seen_at: string;
}

interface Acknowledgement<T> {
  success: boolean;
  data: T;
  message?: string;
}

async function send<T>(socket: Socket | null, event: string, payload: object, fallback: () => Promise<T>) {
  if (!socket?.connected) return fallback();
  let result: Acknowledgement<T>;
  try {
    result = await socket.timeout(5000).emitWithAck(event, payload);
  } catch {
    return fallback();
  }
  if (!result.success) throw new Error(result.message || 'Could not complete the chat request.');
  return result.data;
}

export const chatService = {
  async open(listingId: string) {
    const response = await api.post<ApiResponse<{ conversation: Conversation }>>('/conversations/listing/' + listingId);
    return response.data.data.conversation;
  },

  async list(signal: AbortSignal) {
    const conversations: Conversation[] = [];
    for (let page = 1; ; page++) {
      const response = await api.get<ApiResponse<{ conversations: Conversation[]; total: number }>>('/conversations', {
        params: { page, limit: 100 }, signal,
      });
      const data = response.data.data;
      conversations.push(...data.conversations);
      if (conversations.length >= data.total || !data.conversations.length) return conversations;
    }
  },

  async detail(id: number, signal: AbortSignal) {
    const response = await api.get<ApiResponse<History & { conversation: Conversation }>>('/conversations/' + id, {
      params: { limit: 30 }, signal,
    });
    return response.data.data;
  },

  async earlier(id: number, before: number, signal: AbortSignal) {
    const response = await api.get<ApiResponse<History>>('/conversations/' + id + '/messages', {
      params: { limit: 30, before }, signal,
    });
    return response.data.data;
  },

  async remove(id: number) {
    await api.delete('/conversations/' + id);
  },

  send(socket: Socket | null, id: number, content: string) {
    const body = { content, request_id: crypto.randomUUID() };
    return send<Message>(socket, 'send_message', { conversation_id: id, ...body }, async () => {
      const response = await api.post<ApiResponse<{ message: Message }>>('/conversations/' + id + '/send-message', body);
      return response.data.data.message;
    });
  },

  seen(socket: Socket | null, id: number, message_ids: number[]) {
    return send<Receipt>(socket, 'mark_as_seen', { conversation_id: id, message_ids }, async () => {
      const response = await api.post<ApiResponse<Receipt>>('/conversations/' + id + '/mark-seen', { message_ids });
      return response.data.data;
    });
  },
};
