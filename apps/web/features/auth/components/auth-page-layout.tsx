import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { BookOpen, Compass, ShieldCheck } from 'lucide-react';

/** Retains the established registration and recovery presentation. */
export function AuthPageLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="auth-layout">
      <aside className="auth-aside">
        <Brand />
        <div>
          <span className="eyebrow">EDUCATION, WITH DIRECTION</span>
          <h2>
            Make more of
            <br />
            your potential.
          </h2>
          <p>One companion for your studies, skills and the future you’re building.</p>
          <div className="auth-benefit">
            <BookOpen />
            Understand your courses.
          </div>
          <div className="auth-benefit">
            <Compass />
            Find your next step.
          </div>
          <div className="auth-benefit">
            <ShieldCheck />
            Keep your journey private.
          </div>
        </div>
        <small>Learn Smarter. Research Better. Build Your Future.</small>
      </aside>
      <section className="auth-content">{children}</section>
    </main>
  );
}
