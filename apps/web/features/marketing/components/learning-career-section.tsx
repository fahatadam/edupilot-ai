import {
  Code2,
  ArrowUpRight,
  Check,
  FolderOpen,
  BriefcaseBusiness,
  GraduationCap,
} from 'lucide-react';
import { SectionHeading, PreviewLabel } from './primitives';
import { Reveal } from './reveal';
import s from './landing.module.css';
export function LearningCareerSection() {
  return (
    <section id="practice" className={s.practiceSection}>
      <div className={s.container}>
        <Reveal className={s.practiceHeading}>
          <SectionHeading
            eyebrow="MAKE WHAT YOU LEARN MATTER"
            title={
              <>
                Don’t just learn skills.
                <br />
                <em>Put them into practice.</em>
              </>
            }
          />
          <p>
            Turn knowledge into useful work.
            <br />
            Then let your work tell your story.
          </p>
        </Reveal>
        <Reveal>
          <figure
            className={s.practiceFigure}
            aria-label="Illustrative learning to portfolio journey"
          >
            <div className={s.practiceBoard}>
              <div className={s.practiceColumn}>
                <span className={s.practiceStep}>01 / LEARN</span>
                <div className={s.practiceCourseArt}>
                  <Code2 size={65} strokeWidth={1} />
                  <span>
                    CODE YOUR
                    <br />
                    NEXT CHAPTER.
                  </span>
                </div>
                <small>EXAMPLE LEARNING PATH</small>
                <h3>Python for Problem Solving</h3>
                <p>
                  Foundations you can use.
                  <br />
                  Ideas you can build.
                </p>
                <div className={s.practiceSkills}>
                  <span>
                    <Check size={12} />
                    Python basics
                  </span>
                  <span>
                    <Check size={12} />
                    Problem solving
                  </span>
                </div>
              </div>
              <span className={s.practiceConnector}>
                <ArrowUpRight size={19} />
              </span>
              <div className={s.practiceColumn}>
                <span className={s.practiceStep}>02 / BUILD</span>
                <div className={s.projectPreview}>
                  <div>
                    <span />
                    <span />
                    <span />
                  </div>
                  <h4>Campus Study Planner</h4>
                  <p>Make room for what matters.</p>
                  <div className={s.calendarPreview}>
                    {['M', 'T', 'W', 'T', 'F'].map((day, i) => (
                      <span key={i}>
                        <small>{day}</small>
                        <i />
                        <i className={i % 2 ? s.calendarAccent : ''} />
                      </span>
                    ))}
                  </div>
                  <span>
                    <FolderOpen size={12} />
                    Example student project
                  </span>
                </div>
                <small>A PRACTICAL PROJECT IDEA</small>
                <h3>Build something useful.</h3>
                <p>Apply your skills to a real student need. Explain the choices you make.</p>
              </div>
              <span className={s.practiceConnector}>
                <ArrowUpRight size={19} />
              </span>
              <div className={s.practiceColumn}>
                <span className={s.practiceStep}>03 / SHOW YOUR WORK</span>
                <div className={s.portfolioPreview}>
                  <span className={s.portfolioAvatar}>AY</span>
                  <small>AMINA YUSUF</small>
                  <h4>
                    A curious mind.
                    <br />A builder’s mindset.
                  </h4>
                  <div>
                    <span>Campus Study Planner</span>
                    <ArrowUpRight size={14} />
                  </div>
                  <span className={s.privatePill}>Private until you choose to share</span>
                </div>
                <small>YOUR PROFESSIONAL STORY</small>
                <h3>A portfolio with purpose.</h3>
                <p>Bring your projects together. Choose what to share with the world.</p>
              </div>
            </div>
            <PreviewLabel planned />
          </figure>
        </Reveal>
        <div className={s.practiceFuture}>
          <GraduationCap size={19} />
          <span>Learn. Build. Reflect. Repeat.</span>
          <div>
            <BriefcaseBusiness size={17} />
            <span>
              Internship discovery and career preparation <small>Coming soon</small>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
