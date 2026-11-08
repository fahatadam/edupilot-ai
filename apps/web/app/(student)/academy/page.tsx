import { Academy } from '@/features/academy/components/academy';
import { AcademyWorkspace } from '@/features/academy/components/academy-workspace';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? <AcademyWorkspace /> : <Academy />;
}
