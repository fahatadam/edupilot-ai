import {
  BookOpen,
  Sparkles,
  Compass,
  ArrowUpRight,
  Check,
  Code2,
  Layers3,
  BriefcaseBusiness,
  ChevronRight,
} from 'lucide-react';
import { LoginBrand } from './login-brand';
import { AuthEntrance } from './auth-entrance';
import s from './login.module.css';

function DashboardPreview() {
  return (
    <figure className={s.preview} aria-label="Illustrative student dashboard">
      <div className={s.previewCanvas}>
        <div className={s.dashboard}>
          <div className={s.windowBar}>
            <span className={s.windowDots}>
              <i />
              <i />
              <i />
            </span>
            <span>YOUR STUDENT WORKSPACE</span>
            <span className={s.demoBadge}>DEMO</span>
          </div>
          <div className={s.dashboardBody}>
            <div className={s.miniSidebar} aria-hidden="true">
              <Layers3 size={18} />
              <span className={s.selectedIcon}>
                <BookOpen size={17} />
              </span>
              <Sparkles size={17} />
              <Compass size={17} />
              <Code2 size={17} />
            </div>
            <div className={s.dashboardContent}>
              <div className={s.dashboardGreeting}>
                <div>
                  <span>YOUR NEXT CHAPTER</span>
                  <h3>
                    Good morning, Amina <span>✦</span>
                  </h3>
                  <p>A little progress. A world of possibilities.</p>
                </div>
                <span className={s.avatar}>AY</span>
              </div>
              <div className={s.previewGrid}>
                <div className={s.learningCard}>
                  <div className={s.cardLabel}>
                    <BookOpen size={14} /> Learning Academy <span>EXAMPLE</span>
                  </div>
                  <h4>Introduction to Python</h4>
                  <p>Build your foundation, one lesson at a time.</p>
                  <div className={s.courseProgress}>
                    <span />
                  </div>
                  <div className={s.courseMeta}>
                    <span>4 of 6 lessons</span>
                    <strong>67%</strong>
                  </div>
                </div>
                <div className={s.tutorCard}>
                  <span className={s.tutorIcon}>
                    <Sparkles size={18} />
                  </span>
                  <h4>Make it make sense.</h4>
                  <p>Explore a difficult concept with EduTutor.</p>
                  <span className={s.previewAction}>
                    Your AI study companion <ArrowUpRight size={13} />
                  </span>
                </div>
              </div>
              <div className={s.roadmapCard}>
                <div className={s.roadmapHeading}>
                  <span>
                    <Compass size={14} /> Your development roadmap
                  </span>
                  <span>CONCEPT PREVIEW</span>
                </div>
                <div className={s.roadmapSteps}>
                  <span>
                    <i className={s.completed}>
                      <Check size={11} />
                    </i>
                    Learn Python
                  </span>
                  <b />
                  <span>
                    <i className={s.current}>2</i>Build a project
                  </span>
                  <b />
                  <span>
                    <i>3</i>Share your work
                  </span>
                </div>
              </div>
              <div className={s.careerRow}>
                <BriefcaseBusiness size={16} />
                <div>
                  <strong>Explore your career direction</strong>
                  <span>Software & technology · coming soon</span>
                </div>
                <ChevronRight size={14} />
              </div>
            </div>
          </div>
        </div>
        <div className={s.portfolioFloat}>
          <span className={s.portfolioIcon}>
            <Layers3 size={17} />
          </span>
          <div>
            <strong>Your portfolio, taking shape</strong>
            <span>Example project: campus study planner</span>
            <div className={s.portfolioTrack}>
              <i />
            </div>
          </div>
          <span className={s.portfolioPercent}>60%</span>
        </div>
      </div>
      <figcaption>Illustrative preview · fictional data · includes planned features</figcaption>
    </figure>
  );
}

export function AuthBrandPanel() {
  return (
    <aside className={s.brandPanel} aria-label="Welcome to EduPilot AI">
      <div className={s.panelTop}>
        <LoginBrand />
        <span className={s.panelTag}>YOUR POTENTIAL, CONNECTED</span>
      </div>
      <AuthEntrance className={s.brandStory}>
        <div className={s.storyCopy}>
          <span className={s.eyebrow}>
            <span /> A LITTLE CURIOSITY. LIMITLESS POSSIBILITY.
          </span>
          <h2>
            Welcome back to a<br />
            smarter way of <em>learning.</em>
          </h2>
          <p>
            Your academic journey, personal development and future opportunities continue here. Sign
            in to access your intelligent student ecosystem.
          </p>
        </div>
        <DashboardPreview />
      </AuthEntrance>
      <div className={s.panelBottom}>
        <div className={s.values}>
          <span>
            <Sparkles size={14} />
            Learn with intelligence.
          </span>
          <span>
            <Code2 size={14} />
            Develop practical skills.
          </span>
          <span>
            <Compass size={14} />
            Build your future.
          </span>
        </div>
        <small>© {new Date().getFullYear()} EduPilot AI. All rights reserved.</small>
      </div>
    </aside>
  );
}
