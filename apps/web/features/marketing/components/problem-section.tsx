import {
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  ScanText,
  Route,
  FolderOpen,
  Code2,
} from 'lucide-react';
import { SectionHeading } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
export function ProblemSection() {
  return (
    <section id="solutions" className={s.problemSection}>
      <div className={s.container}>
        <Reveal className={s.problemGrid}>
          <div>
            <SectionHeading
              eyebrow="THE SPACE BETWEEN POTENTIAL AND POSSIBILITY"
              title={
                <>
                  University education should
                  <br />
                  prepare you for <em>more.</em>
                </>
              }
            >
              More than examinations. More than a certificate. A future you can shape with
              confidence.
            </SectionHeading>
            <p className={s.editorialCopy}>
              University is where your ambitions take shape. But connecting what you study to the
              skills, projects and opportunities ahead isn’t always straightforward.
            </p>
            <p className={s.editorialCopy}>
              EduPilot AI is being built to connect those steps — so every question, every new skill
              and every project can move you forward.
            </p>
            <a href="#ecosystem" className={s.textLink}>
              Meet your connected ecosystem
              <ArrowUpRight size={17} />
            </a>
          </div>
          <div className={s.problemComposition}>
            <span className={s.compositionIndex}>THE STUDENT EXPERIENCE / REIMAGINED</span>
            <div className={s.problemOrbit}>
              <div className={s.problemCenter}>
                <span>YOUR</span>
                <strong>ambition.</strong>
                <small>The common thread.</small>
              </div>
              {[
                { icon: BookOpen, label: 'Understand a difficult concept', number: '01' },
                { icon: ScanText, label: 'Find a research direction', number: '02' },
                { icon: Code2, label: 'Develop practical skills', number: '03' },
                { icon: Route, label: 'Make a career plan', number: '04' },
                { icon: FolderOpen, label: 'Build a body of work', number: '05' },
                { icon: BriefcaseBusiness, label: 'Find the next opportunity', number: '06' },
              ].map(({ icon: Icon, label, number }) => (
                <div className={s.problemFragment} key={number}>
                  <Icon size={18} />
                  <span>{label}</span>
                  <small>{number}</small>
                </div>
              ))}
            </div>
            <span className={s.compositionFoot}>Different questions. One connected journey.</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
