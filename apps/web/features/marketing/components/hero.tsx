import { ArrowDown, ShieldCheck } from 'lucide-react';
import { ActionLink } from './primitives';
import { DashboardPreview } from './dashboard-preview';
import { Reveal } from './reveal';
import s from './landing.module.css';
export function Hero() {
  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <div className={s.heroGrid} aria-hidden="true" />
      <div className={s.heroLight} aria-hidden="true" />
      <div className={s.heroInner}>
        <Reveal className={s.heroCopy}>
          <div className={s.heroEyebrow}>
            <span />
            THE INTELLIGENT STUDENT SUCCESS PLATFORM
          </div>
          <h1 id="hero-title">
            Your future starts
            <br />
            with what you
            <br />
            <em>learn today.</em>
          </h1>
          <p>
            From understanding the difficult to building the remarkable. Bring your learning, skills
            and professional future together in one intelligent platform.
          </p>
          <div className={s.heroActions}>
            <ActionLink href="/register">Get Started — It’s Free</ActionLink>
            <ActionLink href="#modules" secondary dark>
              Explore the Platform
            </ActionLink>
          </div>
          <div className={s.heroMicrocopy}>
            <ShieldCheck size={15} />
            Learn smarter. Build real skills. Create opportunities.
          </div>
        </Reveal>
        <Reveal className={s.heroVisual} delay={0.12}>
          <DashboardPreview />
        </Reveal>
      </div>
      <div className={s.heroBottom}>
        <span>BUILT FOR AMBITION. DESIGNED AROUND YOU.</span>
        <a href="#solutions">
          Discover what’s possible
          <ArrowDown size={14} />
        </a>
        <span className={s.heroEdition}>01 / THE NEXT CHAPTER</span>
      </div>
    </section>
  );
}
