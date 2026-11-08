import { Dashboard } from '@/features/dashboard/components/dashboard';
import { StudentDashboard } from '@/features/dashboard/components/student-dashboard';
import { frontendPreview } from '@/lib/app-mode';
export const metadata = { title: 'Student Dashboard' };
export default function Page() {
  return frontendPreview() ? <StudentDashboard /> : <Dashboard />;
}
