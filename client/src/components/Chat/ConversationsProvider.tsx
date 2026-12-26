import type { ReactNode } from 'react';
import { Inbox, useInbox } from '../../hooks/useConversations';
import { useAuth } from '../../hooks/useAuth';

function SessionInbox({ children }: { children: ReactNode }) {
  const state = useInbox();
  return <Inbox.Provider value={state}>{children}</Inbox.Provider>;
}

export default function ConversationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <SessionInbox key={user?.id}>{children}</SessionInbox>;
}
