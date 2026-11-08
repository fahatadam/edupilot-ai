import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { accountFlowsConfigured, readAuthFlow } from '@/lib/auth-flow';
import { AuthPageLayout } from '@/features/auth/components/auth-page-layout';
import { frontendPreview } from '@/lib/app-mode';
export const metadata: Metadata = {
  title: 'Forgot Password',
  description: 'Recover your EduPilot AI account securely.',
  robots: { index: false, follow: true },
};
export default async function Page() {
  const preview = frontendPreview();
  const pending = preview ? null : await readAuthFlow('recovery-request');
  return (
    <AuthPageLayout variant="recovery">
      <ForgotPasswordForm
        configured={accountFlowsConfigured()}
        preview={preview}
        pendingEmail={pending?.kind === 'recovery-request' ? pending.email : undefined}
        cooldown={
          pending?.kind === 'recovery-request'
            ? Math.max(0, Math.ceil((pending.availableAt - Date.now()) / 1000))
            : 0
        }
      />
    </AuthPageLayout>
  );
}
