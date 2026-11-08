import { ArrowUpRight } from 'lucide-react';
import { SectionHeading } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
const goals = [
  {
    number: '04',
    title: 'Quality education',
    text: 'Make academic support and practical learning more accessible.',
  },
  {
    number: '08',
    title: 'Decent work & growth',
    text: 'Connect skill development to professional preparation.',
  },
  {
    number: '09',
    title: 'Innovation',
    text: 'Encourage students to build, explore and solve useful problems.',
  },
  {
    number: '10',
    title: 'Reduced inequalities',
    text: 'Design with different backgrounds and starting points in mind.',
  },
  {
    number: '17',
    title: 'Partnerships',
    text: 'Build towards thoughtful educational collaboration.',
  },
];
export function ImpactSection() {
  return (
    <section id="about" className={s.impactSection}>
      <div className={s.container}>
        <Reveal className={s.impactHeading}>
          <SectionHeading
            eyebrow="BUILT WITH A BIGGER PURPOSE"
            title={
              <>
                Preparing students for
                <br />
                <em>the opportunities ahead.</em>
              </>
            }
          />
          <div>
            <p>
              Starting in Nigeria. Thinking beyond boundaries. Our ambition is to help more students
              connect education to a meaningful professional future.
            </p>
            <span>
              Initial pilot focus: Federal University Dutse.
              <br />
              No institutional endorsement is implied.
            </span>
          </div>
        </Reveal>
        <div className={s.goalGrid}>
          {goals.map(({ number, title, text }) => (
            <div className={s.goal} key={number}>
              <span>
                SDG <strong>{number}</strong>
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div className={s.impactFoot}>
          <p>
            Our intended direction aligns with these UN Sustainable Development Goals. This is a
            commitment, not a claim of measured impact.
          </p>
          <a href="https://sdgs.un.org/goals" target="_blank" rel="noreferrer">
            Explore the UN goals
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
