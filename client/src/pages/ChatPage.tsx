import { useParams } from 'react-router-dom';
import ChatListPage from '../components/Chat/ChatListPage';
import ChatDetailPage from '../components/Chat/ChatDetailPage';

export default function ChatPage() {
  const { id } = useParams();
  const current = id && /^\d+$/.test(id) ? Number(id) : undefined;
  return (
    <div className="container-primary py-4 sm:py-8 pb-24">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] h-[calc(100dvh-12rem)] min-h-80 max-h-[780px] overflow-hidden rounded-2xl bg-white border border-gray-200 shadow-sm">
        <ChatListPage current={current} />
        {current ? <ChatDetailPage id={current} key={current} /> :
          <p className="hidden md:grid place-items-center text-gray-500">Select a conversation</p>}
      </div>
    </div>
  );
}
