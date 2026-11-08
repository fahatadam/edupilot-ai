import { redirect } from 'next/navigation';
import { serverAuth, authConfigured } from '@/lib/supabase/server';
import { Providers } from '@/components/providers';
import { AppShell } from '@/components/app-shell';
import { frontendPreview } from '@/lib/app-mode';
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (frontendPreview())
    return (
      <Providers key="frontend-preview">
        <AppShell name="Amina">{children}</AppShell>
      </Providers>
    );
  if (!authConfigured()) redirect('/login?notice=setup');
  const auth = await serverAuth();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) redirect('/login');
  if (!user.email_confirmed_at) redirect('/verify-email');
  const name =
    typeof user.user_metadata.full_name === 'string'
      ? user.user_metadata.full_name.split(' ')[0]
      : 'Student';
  return (
    <Providers key={user.id}>
      <AppShell name={name ?? 'Student'}>{children}</AppShell>
    </Providers>
  );
}
