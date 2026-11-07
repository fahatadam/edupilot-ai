import { AuthForm } from '@/features/auth/components/auth-form';
import { authConfigured } from '@/lib/supabase/server';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  return <AuthForm mode="login" configured={authConfigured()} notice={notice} />;
}
