import { platformModules } from '../content';
import { SectionHeading, IconTile } from './primitives';
import { Reveal } from './reveal';
import { InfoDialog } from './info-dialog';
import {
  TutorPreview,
  MentorMiniPreview,
  AcademyPreview,
  ResearchPreview,
  ExpansionPreview,
} from './module-previews';
import s from './landing.module.css';
type Module = (typeof platformModules)[number];
function ModuleDetails({ module }: { module: Module }) {
  return (
    <InfoDialog title={module.name} description={module.status}>
      <p>{module.detail}</p>
      <ul>
        {module.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    </InfoDialog>
  );
}
export function ModulesSection() {
  const [tutor, mentor, academy, research] = platformModules;
  return (
    <section id="modules" className={s.modulesSection}>
      <div className={s.container}>
        <Reveal className={s.modulesHeading}>
          <SectionHeading
            eyebrow="MEET THE EDUPILOT ECOSYSTEM"
            title={
              <>
                Powerful tools.
                <br />
                <em>One connected experience.</em>
              </>
            }
          />
          <div>
            <span className={s.moduleCount}>
              11<span>purpose-built modules.</span>
            </span>
            <p>
              Start with the student MVP.
              <br />
              Explore where the ecosystem is headed.
            </p>
          </div>
        </Reveal>
        <div className={s.featuredModules}>
          <Reveal className={[s.featuredModule, s.tutorModule].join(' ')}>
            <article id="module-edututor">
              <div className={s.moduleTop}>
                <IconTile icon={tutor.icon} />
                <span className={s.status}>{tutor.status}</span>
              </div>
              <h3>{tutor.name}</h3>
              <p>{tutor.description}</p>
              <ModuleDetails module={tutor} />
              <TutorPreview />
            </article>
          </Reveal>
          <Reveal className={[s.featuredModule, s.mentorModule].join(' ')} delay={0.05}>
            <article id="module-mentor">
              <div className={s.moduleTop}>
                <IconTile icon={mentor.icon} />
                <span className={s.status}>{mentor.status}</span>
              </div>
              <h3>{mentor.name}</h3>
              <p>{mentor.description}</p>
              <ModuleDetails module={mentor} />
              <MentorMiniPreview />
            </article>
          </Reveal>
          <Reveal className={[s.featuredModule, s.academyModule].join(' ')}>
            <article id="module-academy">
              <div className={s.moduleTop}>
                <IconTile icon={academy.icon} />
                <span className={s.status}>{academy.status}</span>
              </div>
              <h3>{academy.name}</h3>
              <p>{academy.description}</p>
              <ModuleDetails module={academy} />
              <AcademyPreview />
            </article>
          </Reveal>
          <Reveal className={[s.featuredModule, s.researchModule].join(' ')} delay={0.05}>
            <article id="module-researchmate">
              <div className={s.moduleTop}>
                <IconTile icon={research.icon} />
                <span className={s.status}>{research.status}</span>
              </div>
              <h3>{research.name}</h3>
              <p>{research.description}</p>
              <ModuleDetails module={research} />
              <ResearchPreview />
            </article>
          </Reveal>
        </div>
        <div className={s.expansionHeading}>
          <span className={s.eyebrow}>THE NEXT HORIZON</span>
          <p>More ways to turn your potential into possibility.</p>
          <span>PLANNED ECOSYSTEM EXPANSION</span>
        </div>
        <div className={s.expansionList}>
          {platformModules.slice(4).map((module, i) => (
            <Reveal key={module.id}>
              <article id={'module-' + module.id} className={s.expansionRow}>
                <span className={s.expansionNumber}>{String(i + 5).padStart(2, '0')}</span>
                <IconTile icon={module.icon} />
                <div className={s.expansionCopy}>
                  <h3>
                    {module.name}
                    <span className={s.status}>{module.status}</span>
                  </h3>
                  <p>{module.description}</p>
                </div>
                <div
                  className={s.expansionPreview}
                  aria-label={module.name + ' concept illustration'}
                >
                  <ExpansionPreview id={module.id} />
                </div>
                <ModuleDetails module={module} />
              </article>
            </Reveal>
          ))}
        </div>
        <p className={s.moduleNote}>
          Interface illustrations show sample concepts. MVP access depends on service configuration;
          dedicated roadmap tools, document uploads, lessons and ecosystem expansion are still being
          developed.
        </p>
      </div>
    </section>
  );
}
