import { useToast } from '../../hooks/useToast';
import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useChat } from '../../hooks/useChat';
import { useAuth } from '../../hooks/useAuth';
import { useConversations } from '../../hooks/useConversations';
import MessageInput from './MessageInput';

export default function ChatDetailPage({ id }: { id: number }) {
  const toast = useToast();
  const { user } = useAuth();
  const { connected } = useConversations();
  const chat = useChat(id);
  const { conversation, messages } = chat;
  const scroller = useRef<HTMLDivElement>(null);
  const previousHeight = useRef(0);
  const last = messages.at(-1)?.id;
  const first = messages[0]?.id;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (previousHeight.current) {
      element.scrollTop += element.scrollHeight - previousHeight.current;
      previousHeight.current = 0;
    } else {
      element.scrollTop = element.scrollHeight;
    }
  }, [last, first, conversation?.id]);

  if (!conversation) return (
    <div className="p-6">
      <Link to="/chat">Back to messages</Link>
      {chat.error ? <p role="alert">{chat.error} <button onClick={chat.retry}>Retry</button></p> : <p role="status">Loading conversation...</p>}
    </div>
  );

  return (
    <section className="flex flex-col min-h-0 min-w-0 bg-gray-50">
      <header className="px-4 py-3 flex items-center gap-3 border-b border-gray-200 bg-white">
        <Link to="/chat" className="md:hidden text-primary text-sm">Back</Link>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold truncate">{conversation.participant_name || 'Member'}</h2>
          <p className="text-xs text-gray-500">{!connected ? 'Connecting...' : conversation.online ? 'Online' : 'Offline'}</p>
        </div>
        {conversation.archived ? <span className="text-sm truncate max-w-[40%]">{conversation.listing_title}</span>
          : <Link className="text-sm text-primary truncate max-w-[40%]" to={'/listings/' + conversation.listing_id}>{conversation.listing_title}</Link>}
      </header>
      <div ref={scroller} role="log" aria-label="Conversation history" className="min-h-0 flex-1 overflow-y-auto space-y-3 p-4">
        {chat.hasMore && <button className="block mx-auto text-sm text-primary" disabled={chat.loading} onClick={() => {
          previousHeight.current = scroller.current?.scrollHeight ?? 0;
          void chat.loadEarlier();
        }}>{chat.loading ? 'Loading...' : 'Load older messages'}</button>}
        {chat.error && <p role="alert">{chat.error} <button onClick={chat.retry}>Retry</button></p>}
        {messages.map(row => {
          const mine = String(row.sender_id) === user?.id;
          return (
            <div key={row.id} className={'flex flex-col ' + (mine ? 'items-end' : 'items-start')}>
              <p className={'max-w-[85%] rounded-2xl px-4 py-2 text-sm break-words whitespace-pre-wrap ' +
                (mine ? 'bg-primary text-white rounded-br-none' : 'bg-white border border-gray-200 rounded-bl-none')}>{row.content}</p>
              <div className="text-xs mt-1 text-gray-500">
                <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</time>
                {mine && <span className="ml-2" aria-label={row.is_seen ? 'Seen' : 'Sent'}>{row.is_seen ? '✓✓' : '✓'}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {conversation.archived ? <p className="p-4 text-gray-600">This conversation is read-only.</p> :
        <MessageInput send={async text => {
          const sent = await chat.send(text);
          if (sent) toast('Message sent');
          return sent;
        }} sending={chat.sending} error={chat.sendError} />}
    </section>
  );
}
