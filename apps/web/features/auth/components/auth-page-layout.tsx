import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { AuthBrandPanel } from './auth-brand-panel';
import { LoginBrand } from './login-brand';
import { AuthEntrance } from './auth-entrance';
import s from './auth.module.css';

export function AuthPageLayout({
  children,
  variant = 'register',
}: {
  children: ReactNode;
  variant?: 'register' | 'recovery';
}) {
  return (
    <main id="main" className={s.page}>
      <AuthBrandPanel variant={variant} />
      <section
        className={s.formPanel}
        aria-label={
          variant === 'register'
            ? 'Create your EduPilot AI account'
            : 'Recover your EduPilot AI account'
        }
      >
        <header className={s.formTop}>
          <div className={s.mobileBrand}>
            <LoginBrand />
          </div>
          <Link href="/" className={s.backLink}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to home
          </Link>
        </header>
        <AuthEntrance
          className={[s.formCenter, variant === 'recovery' ? s.recoveryCenter : ''].join(' ')}
        >
          {children}
        </AuthEntrance>
        <footer className={s.formFooter}>
          <ShieldCheck size={16} aria-hidden="true" />
          <span>
            Your learning journey stays yours.
            <br />
            <span>Private records. Secure sessions. A future you control.</span>
          </span>
        </footer>
      </section>
    </main>
  );
}
