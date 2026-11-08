import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth/components/register-form';
import { accountFlowsConfigured, readAuthFlow } from '@/lib/auth-flow';
import { AuthPageLayout } from '@/features/auth/components/auth-page-layout';
import { frontendPreview } from '@/lib/app-mode';
export const metadata: Metadata = {
  title: 'Create Your Account',
  description: 'Start your EduPilot AI journey with a personalised student account.',
  robots: { index: false, follow: true },
};
export default async function Page() {
  const preview = frontendPreview();
  const pending = preview ? null : await readAuthFlow('verification');
  return (
    <AuthPageLayout>
      <RegisterForm
        configured={accountFlowsConfigured()}
        preview={preview}
        pendingEmail={pending?.kind === 'verification' ? pending.email : undefined}
        cooldown={
          pending?.kind === 'verification'
            ? Math.max(0, Math.ceil((pending.availableAt - Date.now()) / 1000))
            : 0
        }
      />
    </AuthPageLayout>
  );
}
