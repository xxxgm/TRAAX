import type { Metadata } from 'next';
import { ChatView } from '@/components/views/Chat';

export const metadata: Metadata = { title: 'Chats · TRAAX' };

export default function Page() {
  return <ChatView />;
}
