import { Conversation } from '@/features/ai/components/conversation';
import { MentorWorkspace } from '@/features/ai/components/mentor-workspace';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? <MentorWorkspace /> : <Conversation key="mentor" agent="mentor" />;
}
