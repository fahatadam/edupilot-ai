import { UserRound, Route, Target } from 'lucide-react';
import { SectionHeading, ActionLink } from './primitives';
import { Reveal } from './reveal';
import { MentorPreview } from './mentor-preview';
import s from './landing.module.css';
export function MentorShowcase() {
  return (
    <section id="mentor" className={s.mentorSection}>
      <div className={s.container}>
        <div className={s.mentorGrid}>
          <Reveal className={s.mentorVisual}>
            <div className={s.mentorBackdrop} aria-hidden="true">
              <span>
                YOUR
                <br />
                NEXT
                <br />
                CHAPTER.
              </span>
            </div>
            <MentorPreview />
          </Reveal>
          <Reveal className={s.mentorCopy}>
            <SectionHeading
              eyebrow="EDUPILOT MENTOR / GUIDANCE THAT KNOWS YOUR DIRECTION"
              title={
                <>
                  Your journey is different.
                  <br />
                  <em>Your guidance should be too.</em>
                </>
              }
            >
              Your academic background. Your interests. Your ambitions. Meaningful guidance starts
              with you.
            </SectionHeading>
            <div className={s.mentorBenefits}>
              {[
                {
                  icon: UserRound,
                  title: 'Built around who you are',
                  text: 'Connect your academic background and career goals to personal conversations.',
                },
                {
                  icon: Route,
                  title: 'A direction, with room to grow',
                  text: 'Explore skills, learning plans and project ideas as your ambitions develop.',
                },
                {
                  icon: Target,
                  title: 'Practical next steps',
                  text: 'Find a starting point you can act on, at your own pace.',
                },
              ].map(({ icon: Icon, title, text }) => (
                <div key={title}>
                  <Icon size={19} />
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
            <ActionLink href="/register">Discover Your Personal Roadmap</ActionLink>
            <p className={s.smallNote}>
              Start with private mentor conversations. Dedicated roadmap tools are coming soon. AI
              guidance supports your judgement; it does not guarantee academic or employment
              outcomes.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
