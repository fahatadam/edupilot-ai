import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { accountFlowsConfigured, passwordResetSession } from '@/lib/auth-flow';
import { AuthPageLayout } from '@/features/auth/components/auth-page-layout';
import { frontendPreview } from '@/lib/app-mode';
export const metadata: Metadata = {
  title: 'Reset Password',
  description: 'Choose a new password for your EduPilot AI account.',
  robots: { index: false, follow: true },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const preview = frontendPreview();
  let validLink = false,
    unavailable = false;
  try {
    validLink = notice !== 'invalid-link' && (preview || (await passwordResetSession()));
  } catch {
    unavailable = true;
  }
  return (
    <AuthPageLayout variant="recovery">
      <ResetPasswordForm
        configured={accountFlowsConfigured()}
        preview={preview}
        validLink={validLink}
        unavailable={unavailable}
      />
    </AuthPageLayout>
  );
}
