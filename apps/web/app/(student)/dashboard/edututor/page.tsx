import { ChatWorkspace } from '@/features/ai/components/chat-workspace';
export const metadata = { title: 'EduTutor' };
export default function Page() {
  return <ChatWorkspace agent="edututor" />;
}
