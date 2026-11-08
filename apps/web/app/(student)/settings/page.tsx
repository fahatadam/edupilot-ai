import { Settings } from '@/features/settings/components/settings';
import { StudentSettings } from '@/features/settings/components/student-settings';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? <StudentSettings /> : <Settings />;
}
