import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { LoginBrand } from './login-brand';
import { AuthBrandPanel } from './auth-brand-panel';
import { AuthEntrance } from './auth-entrance';
import s from './login.module.css';

export function LoginPageLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" className={s.page}>
      <AuthBrandPanel />
      <section className={s.formPanel} aria-label="Sign in to EduPilot AI">
        <header className={s.formTop}>
          <div className={s.mobileBrand}>
            <LoginBrand />
          </div>
          <Link href="/" className={s.backLink}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </header>
        <AuthEntrance className={s.formCenter}>{children}</AuthEntrance>
        <footer className={s.formFooter}>
          <ShieldCheck size={15} aria-hidden="true" />
          <span>
            Your learning journey stays yours.
            <br />
            <span>Private AI consultations aren’t shared with your university.</span>
          </span>
        </footer>
      </section>
    </main>
  );
}
