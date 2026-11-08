import { AuthPreviewProvider } from '@/features/auth/components/auth-preview-provider';
import { frontendPreview } from '@/lib/app-mode';
export default function Layout({ children }: { children: React.ReactNode }) {
  return frontendPreview() ? <AuthPreviewProvider>{children}</AuthPreviewProvider> : children;
}
