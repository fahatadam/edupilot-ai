import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth/components/login-form';
import { LoginPageLayout } from '@/features/auth/components/login-page-layout';
import { authConfigured } from '@/lib/supabase/server';
export const metadata: Metadata = {
  title: 'Sign In',
  description:
    'Sign in to EduPilot AI to continue your academic learning, skills development and personal career journey.',
  robots: { index: false, follow: true },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  return (
    <LoginPageLayout>
      <LoginForm configured={authConfigured()} notice={notice} />
    </LoginPageLayout>
  );
}
