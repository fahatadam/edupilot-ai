import { ArrowUpRight } from 'lucide-react';
import { ActionLink, Mark } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
export function FinalCTA() {
  return (
    <section className={s.finalSection}>
      <div className={s.finalGrid} aria-hidden="true" />
      <div className={s.container}>
        <Reveal className={s.finalContent}>
          <div className={s.finalEmblem}>
            <Mark />
            <span>THE NEXT CHAPTER STARTS WITH YOU</span>
          </div>
          <h2>
            Your potential deserves
            <br />
            <em>a smarter platform.</em>
          </h2>
          <p>
            Start building the academic, practical and professional
            <br />
            future you want with EduPilot AI.
          </p>
          <div className={s.finalActions}>
            <ActionLink href="/register">Get Started for Free</ActionLink>
            <a href="#modules" className={s.finalExplore}>
              Explore EduPilot AI
              <ArrowUpRight size={17} />
            </a>
          </div>
          <span className={s.finalTagline}>Learn Smarter. Research Better. Build Your Future.</span>
        </Reveal>
      </div>
    </section>
  );
}
