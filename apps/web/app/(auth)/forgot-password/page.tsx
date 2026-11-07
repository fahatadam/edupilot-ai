import { AuthForm } from '@/features/auth/components/auth-form';
import { authConfigured } from '@/lib/supabase/server';
export default function Page() {
  return <AuthForm mode="forgot-password" configured={authConfigured()} />;
}
