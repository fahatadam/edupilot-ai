import type { Metadata } from 'next';
import { AuthPageLayout } from '@/features/auth/components/auth-page-layout';
import { VerificationCard } from '@/features/auth/components/verification-card';
import { accountFlowsConfigured, readAuthFlow } from '@/lib/auth-flow';
import { authConfigured, serverAuth } from '@/lib/supabase/server';
import { frontendPreview } from '@/lib/app-mode';
export const metadata: Metadata = {
  title: 'Verify Your Email',
  description: 'Verify your email address to activate your EduPilot AI account.',
  robots: { index: false, follow: true },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const preview = frontendPreview();
  const pending = preview ? null : await readAuthFlow('verification');
  let verifiedEmail: string | undefined;
  if (!preview && authConfigured()) {
    try {
      const auth = await serverAuth();
      const {
        data: { user },
        error,
      } = await auth.auth.getUser();
      if (!error && user?.email_confirmed_at) verifiedEmail = user.email;
    } catch {
      /* Provider failures never imply verification. */
    }
  }
  return (
    <AuthPageLayout>
      <VerificationCard
        configured={accountFlowsConfigured()}
        preview={preview}
        verified={!!verifiedEmail}
        email={verifiedEmail ?? (pending?.kind === 'verification' ? pending.email : undefined)}
        cooldown={
          pending?.kind === 'verification'
            ? Math.max(0, Math.ceil((pending.availableAt - Date.now()) / 1000))
            : 0
        }
        invalidLink={notice === 'invalid-link' && !verifiedEmail}
      />
    </AuthPageLayout>
  );
}
