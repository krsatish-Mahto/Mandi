import { useEffect, useState, type ReactNode } from 'react';
import { useConversations } from '../../hooks/useConversations';
import type { NotificationItem } from '../../types';
import { ToastContext, type Notice } from '../../hooks/useToast';

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice>();
  const { socket } = useConversations();
  useEffect(() => {
    if (!socket) return;
    function notify(item: NotificationItem) {
      setNotice({ message: item.message, kind: 'info' });
    }
    socket.on('new_notification', notify);
    return () => { socket.off('new_notification', notify); };
  }, [socket]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <ToastContext.Provider value={(message, kind = 'success') => setNotice({ message, kind })}>
      {children}
      {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'}
        className={'fixed max-w-[90vw] break-words bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 rounded-xl px-4 py-3 shadow-lg text-white ' +
          (notice.kind === 'error' ? 'bg-red-700' : notice.kind === 'info' ? 'bg-gray-800' : 'bg-green-800')}>
        {notice.message}
        <button aria-label="Close toast" onClick={() => setNotice(undefined)}>?</button>
      </div>}
    </ToastContext.Provider>
  );
}
