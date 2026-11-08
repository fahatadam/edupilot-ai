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
  LockKeyhole,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { LoginBrand } from './login-brand';
import { AuthEntrance } from './auth-entrance';
import s from './login.module.css';
import a from './auth.module.css';

function DashboardPreview({ className = '' }: { className?: string }) {
  return (
    <figure
      className={[s.preview, className].join(' ')}
      aria-label="Illustrative student dashboard"
    >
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

function RecoveryVisual() {
  return (
    <div className={a.recoveryVisual} aria-hidden="true">
      <div className={a.orbitOne} />
      <div className={a.orbitTwo} />
      <span className={a.orbitSpark}>
        <Sparkles size={18} />
      </span>
      <span className={a.orbitMail}>
        <MailCheck size={22} />
      </span>
      <div className={a.securityWindow}>
        <div className={a.securityWindowBar}>
          <span />
          <span />
          <span />
          <small>YOUR JOURNEY, PROTECTED</small>
        </div>
        <span className={a.securityLock}>
          <LockKeyhole size={34} strokeWidth={1.4} />
        </span>
        <strong>A secure way back.</strong>
        <p>One private link. A fresh start.</p>
        <div className={a.securityDots}>
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <span className={a.securityBadge}>
          <ShieldCheck size={14} /> Secure account recovery
        </span>
      </div>
    </div>
  );
}

export function AuthBrandPanel({
  variant = 'login',
}: {
  variant?: 'login' | 'register' | 'recovery';
}) {
  const registration = variant === 'register';
  const recovery = variant === 'recovery';
  return (
    <aside
      className={[s.brandPanel, variant !== 'login' ? a.brandPanel : ''].join(' ')}
      aria-label="Welcome to EduPilot AI"
    >
      <div className={s.panelTop}>
        <LoginBrand />
        <span className={s.panelTag}>YOUR POTENTIAL, CONNECTED</span>
      </div>
      <AuthEntrance className={[s.brandStory, variant !== 'login' ? a.brandStory : ''].join(' ')}>
        <div className={[s.storyCopy, variant !== 'login' ? a.brandCopy : ''].join(' ')}>
          <span className={s.eyebrow}>
            <span />{' '}
            {registration
              ? 'YOUR NEXT CHAPTER BEGINS HERE'
              : recovery
                ? 'A FRESH START. THE SAME AMBITION.'
                : 'A LITTLE CURIOSITY. LIMITLESS POSSIBILITY.'}
          </span>
          <h2>
            {registration ? (
              <>
                Your Journey to a<br />
                Smarter Future <em>Starts Here.</em>
              </>
            ) : recovery ? (
              <>
                Let’s Get You
                <br />
                <em>Back on Track.</em>
              </>
            ) : (
              <>
                Welcome back to a<br />
                smarter way of <em>learning.</em>
              </>
            )}
          </h2>
          <p>
            {registration
              ? 'Join an intelligent student ecosystem designed to help you learn better, develop practical skills, build your professional identity and discover new opportunities.'
              : recovery
                ? 'Your learning journey is important. Recover your account securely and continue where you left off.'
                : 'Your academic journey, personal development and future opportunities continue here. Sign in to access your intelligent student ecosystem.'}
          </p>
        </div>
        {recovery ? (
          <RecoveryVisual />
        ) : (
          <DashboardPreview className={registration ? a.brandPreview : ''} />
        )}
      </AuthEntrance>
      <div className={s.panelBottom}>
        <div className={[s.values, variant !== 'login' ? a.brandValues : ''].join(' ')}>
          <span>
            <Sparkles size={14} />
            {registration
              ? 'Personalised AI learning.'
              : recovery
                ? 'Private by design.'
                : 'Learn with intelligence.'}
          </span>
          <span>
            <Code2 size={14} />
            {registration
              ? 'Academic and career development.'
              : recovery
                ? 'Secure account recovery.'
                : 'Develop practical skills.'}
          </span>
          <span>
            <Compass size={14} />
            {registration
              ? 'Skills and portfolio building.'
              : recovery
                ? 'Your future, still ahead.'
                : 'Build your future.'}
          </span>
        </div>
        <small>© {new Date().getFullYear()} EduPilot AI. All rights reserved.</small>
      </div>
    </aside>
  );
}
