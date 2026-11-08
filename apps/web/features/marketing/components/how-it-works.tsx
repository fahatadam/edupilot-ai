import { UserRound, Sparkles, FolderOpen, ArrowUpRight } from 'lucide-react';
import { SectionHeading, ActionLink } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
export function HowItWorks() {
  return (
    <section id="how-it-works" className={s.howSection}>
      <div className={s.container}>
        <Reveal>
          <SectionHeading
            eyebrow="A JOURNEY, NOT A JUMP"
            title={
              <>
                From student to
                <br />
                <em>future-ready professional.</em>
              </>
            }
            centered
          >
            Small, purposeful steps. A bigger picture that stays connected.
          </SectionHeading>
        </Reveal>
        <ol className={s.steps}>
          {[
            {
              icon: UserRound,
              title: 'Create your profile',
              text: 'Bring your academic background, interests and ambitions into one private space.',
              note: 'Start with who you are',
            },
            {
              icon: Sparkles,
              title: 'Learn and grow',
              text: 'Explore academic questions, discuss your direction and discover practical learning.',
              note: 'Build your foundations',
            },
            {
              icon: FolderOpen,
              title: 'Build your future',
              text: 'Put your skills to work, create projects and shape a portfolio you control.',
              note: 'Make your potential visible',
            },
            {
              icon: ArrowUpRight,
              title: 'Discover opportunities',
              text: 'Explore the scholarships, internships and professional connections planned for the ecosystem.',
              note: 'Opportunity tools coming soon',
            },
          ].map(({ icon: Icon, title, text, note }, i) => (
            <li key={title}>
              <span className={s.stepNumber}>0{i + 1}</span>
              <span className={s.stepIcon}>
                <Icon size={21} strokeWidth={1.5} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
              <small>{note}</small>
            </li>
          ))}
        </ol>
        <div className={s.howCta}>
          <ActionLink href="/register">Take Your First Step</ActionLink>
        </div>
      </div>
    </section>
  );
}
