'use client';
import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Sparkles,
  ScanText,
  Code2,
  FolderOpen,
  BriefcaseBusiness,
  Telescope,
} from 'lucide-react';
import { SectionHeading, Mark } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
const stages = [
  {
    title: 'Academic learning',
    icon: BookOpen,
    text: 'Start with your studies. Bring your academic background and ambitions into a private student profile.',
    status: 'MVP foundation',
    link: '#how-it-works',
  },
  {
    title: 'AI assistance',
    icon: Sparkles,
    text: 'Ask the next question. Explore difficult concepts with EduTutor and discuss your direction with EduPilot Mentor.',
    status: 'MVP foundation · configured AI required',
    link: '#module-edututor',
  },
  {
    title: 'Research & knowledge',
    icon: ScanText,
    text: 'Move from curiosity to a clear research direction, with discovery and methodology guidance grounded in reliable sources.',
    status: 'ResearchMate · coming soon',
    link: '#module-researchmate',
  },
  {
    title: 'Practical skills',
    icon: Code2,
    text: 'Discover learning resources that connect theory to practice. Structured lessons, assessments and projects are planned next.',
    status: 'Academy catalogue foundation',
    link: '#module-academy',
  },
  {
    title: 'Projects & portfolio',
    icon: FolderOpen,
    text: 'Build a body of work and describe what you can do. Decide explicitly which portfolio items you make public.',
    status: 'Portfolio foundation',
    link: '#practice',
  },
  {
    title: 'Career preparation',
    icon: BriefcaseBusiness,
    text: 'Connect your skills to professional ambitions, with planned CV, cover letter and interview preparation tools.',
    status: 'CareerPilot · coming soon',
    link: '#module-career',
  },
  {
    title: 'Real opportunities',
    icon: Telescope,
    text: 'Discover scholarships, internships and development opportunities. Listings will need traceable official sources and checked eligibility.',
    status: 'OpportunityHub · coming soon',
    link: '#module-opportunities',
  },
];
export function EcosystemSection() {
  const [selected, setSelected] = useState(1);
  const reduced = useReducedMotion();
  const stage = stages[selected]!;
  return (
    <section id="ecosystem" className={s.ecosystemSection}>
      <div className={s.container}>
        <Reveal>
          <SectionHeading
            eyebrow="LESS FRAGMENTATION. MORE FORWARD MOTION."
            title={
              <>
                Everything connected.
                <br />
                <em>One intelligent student ecosystem.</em>
              </>
            }
            centered
          >
            Your studies are the starting point. Your future is the bigger picture.
          </SectionHeading>
        </Reveal>
        <div className={s.ecosystemDiagram}>
          <div className={s.ecosystemCore}>
            <Mark />
            <span>YOU, AT THE CENTRE</span>
          </div>
          <svg className={s.connectionLines} viewBox="0 0 1120 140" fill="none" aria-hidden="true">
            <motion.path
              d="M560 0V45M70 100V45H1050V100M233 45V100M397 45V100M560 45V100M723 45V100M887 45V100"
              stroke="currentColor"
              strokeWidth="1"
              initial={false}
              whileInView={reduced ? undefined : { pathLength: [0, 1] }}
              transition={{ duration: 1.8 }}
              viewport={{ once: true }}
            />
          </svg>
          <div className={s.ecosystemStages}>
            {stages.map(({ title, icon: Icon }, i) => (
              <button
                type="button"
                key={title}
                aria-pressed={selected === i}
                aria-controls="ecosystem-detail"
                onClick={() => setSelected(i)}
                className={selected === i ? s.stageSelected : s.stage}
              >
                <span>
                  <Icon size={23} strokeWidth={1.5} />
                </span>
                <small>0{i + 1}</small>
                <strong>{title}</strong>
              </button>
            ))}
          </div>
        </div>
        <div
          id="ecosystem-detail"
          className={s.ecosystemDetail}
          aria-live="polite"
          aria-atomic="true"
        >
          <div>
            <small>{stage.status}</small>
            <h3>{stage.title}</h3>
          </div>
          <p>{stage.text}</p>
          <a href={stage.link} aria-label={'Explore ' + stage.title}>
            <ArrowUpRight size={21} />
          </a>
        </div>
      </div>
    </section>
  );
}
