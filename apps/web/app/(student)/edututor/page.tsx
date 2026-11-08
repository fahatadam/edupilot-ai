import { Conversation } from '@/features/ai/components/conversation';
import { ChatWorkspace } from '@/features/ai/components/chat-workspace';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? (
    <ChatWorkspace agent="edututor" />
  ) : (
    <Conversation key="edututor" agent="edututor" />
  );
}
