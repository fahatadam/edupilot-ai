import { ProfileForm } from '@/features/profile/components/profile-form';
import { StudentProfile } from '@/features/profile/components/student-profile';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? <StudentProfile /> : <ProfileForm onboarding />;
}
