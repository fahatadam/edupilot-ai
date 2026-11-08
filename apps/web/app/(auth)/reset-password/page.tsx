import { AuthForm } from '@/features/auth/components/auth-form';
import { authConfigured } from '@/lib/supabase/server';
import { AuthPageLayout } from '@/features/auth/components/auth-page-layout';
export default function Page() {
  return (
    <AuthPageLayout>
      <AuthForm mode="reset-password" configured={authConfigured()} />
    </AuthPageLayout>
  );
}
