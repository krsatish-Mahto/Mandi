import type { ReactNode } from 'react';
import ConversationsProvider from '../Chat/ConversationsProvider';
import ToastProvider from './Toast';
import Navbar from './Navbar';
import BottomNav from './BottomNav';
import Footer from './Footer';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <ConversationsProvider>
      <ToastProvider>
        <div className="min-h-screen flex flex-col bg-gray-50 text-dark">
          <Navbar />
          <main className="flex-1">
            {children}
          </main>
          <Footer />
          <BottomNav />
        </div>
      </ToastProvider>
    </ConversationsProvider>
  );
}
