import { z } from 'zod';
import type { Server, Socket } from 'socket.io';
import { ApiError } from '../middleware/error.js';
import { getConversation } from '../models/conversation.js';
import { createMessage, markMessageAsSeen, messageIds } from '../models/message.js';

let io: Server | undefined;
const userRoom = (id: number) => 'user:' + id;
const room = (id: number) => 'conversation:' + id;

export function online(id: number) {
  return !!io?.sockets.adapter.rooms.get(userRoom(id))?.size;
}

export function sendMessage(id: number, userId: number, body: unknown) {
  const { message, created } = createMessage(id, userId, body);
  if (created) {
    io?.to(userRoom(message.sender_id)).emit('message_sent', message);
    io?.to(userRoom(message.receiver_id)).emit('new_message', message);
    io?.to(room(id)).emit('receive_message', message);
  }
  return message;
}

export function markSeen(id: number, userId: number, ids?: number[]) {
  const receipt = markMessageAsSeen(id, userId, ids);
  if (receipt.message_ids.length) {
    io?.to(userRoom(receipt.sender_id)).to(userRoom(userId)).emit('message_seen', receipt);
  }
  return receipt;
}

const positiveId = z.union([z.number(), z.string().regex(/^[1-9]\d*$/).transform(Number)]).pipe(z.number().int().positive().safe());
const target = z.object({ conversation_id: positiveId });

export function registerChatHandlers(server: Server, socket: Socket) {
  io = server;
  const userId = socket.data.userId as number;
  const joined = new Set<number>();
  function handle(event: string, operation: (payload: unknown) => unknown) {
    socket.on(event, (payload: unknown, ack?: (response: unknown) => void) => {
      try {
        const data = operation(payload);
        if (typeof ack === 'function') ack({ success: true, data });
      } catch (error) {
        const message = error instanceof ApiError ? error.message : error instanceof z.ZodError ? 'Invalid chat request' : 'Chat request failed';
        if (!(error instanceof ApiError || error instanceof z.ZodError)) console.error('[chat]', error);
        if (typeof ack === 'function') ack({ success: false, message });
        else socket.emit('chat_error', { message });
      }
    });
  }

  handle('join_conversation', payload => {
    const id = target.parse(payload).conversation_id;
    const conversation = getConversation(id, userId);
    socket.join(room(id));
    joined.add(id);
    const data = { conversation_id: id, online: online(conversation.participant_id) };
    socket.emit('joined_conversation', data);
    socket.to(room(id)).emit('presence', { conversation_id: id, user_id: userId, online: true });
    return data;
  });
  handle('leave_conversation', payload => {
    const id = target.parse(payload).conversation_id;
    joined.delete(id);
    socket.leave(room(id));
  });
  handle('send_message', payload => {
    const { conversation_id, ...body } = target.passthrough().parse(payload);
    return sendMessage(conversation_id, userId, body);
  });
  handle('mark_as_seen', payload => {
    const data = target.extend({ message_ids: messageIds.optional() }).parse(payload);
    return markSeen(data.conversation_id, userId, data.message_ids);
  });
  socket.on('disconnect', () => {
    if (!online(userId)) {
      for (const id of joined) server.to(room(id)).emit('presence', { conversation_id: id, user_id: userId, online: false });
    }
    joined.clear();
  });
}
