import {
  ArrowUpRight,
  BookOpen,
  Compass,
  GraduationCap,
  LayoutDashboard,
  FolderOpen,
  Bell,
  Search,
  ChevronRight,
  Check,
  Code2,
  Sparkles,
  Target,
  LockKeyhole,
} from 'lucide-react';
import { Mark, PreviewLabel } from './primitives';
import { GentleFloat } from './reveal';
import s from './landing.module.css';
export function DashboardPreview() {
  return (
    <figure
      className={s.dashboardFigure}
      aria-label="Illustrative EduPilot dashboard for fictional student Amina Yusuf"
    >
      <div className={s.dashboardGlow} aria-hidden="true" />
      <GentleFloat className={s.dashboardWindow}>
        <div className={s.windowBar}>
          <span className={s.windowDots}>
            <i />
            <i />
            <i />
          </span>
          <span>
            <LockKeyhole size={10} />
            Your private student workspace
          </span>
          <span className={s.windowSample}>CONCEPT PREVIEW</span>
        </div>
        <div className={s.dashboardLayout}>
          <aside className={s.previewSidebar}>
            <div className={s.previewBrand}>
              <Mark />
              EduPilot<span>AI</span>
            </div>
            <small>WORKSPACE</small>
            {[
              { icon: LayoutDashboard, label: 'Overview' },
              { icon: BookOpen, label: 'EduTutor' },
              { icon: Compass, label: 'My Mentor' },
              { icon: GraduationCap, label: 'Academy' },
              { icon: FolderOpen, label: 'My Portfolio' },
            ].map(({ icon: Icon, label }, i) => (
              <div className={i === 0 ? s.previewNavActive : s.previewNav} key={label}>
                <Icon size={13} />
                {label}
              </div>
            ))}
            <div className={s.sidebarJourney}>
              <Compass size={19} />
              <strong>
                A little progress.
                <br />A bigger future.
              </strong>
              <span>Your journey, connected.</span>
            </div>
            <div className={s.previewAccount}>
              <span>AY</span>
              <div>
                Amina Yusuf<small>FUD · 300 level</small>
              </div>
            </div>
          </aside>
          <div className={s.previewMain}>
            <div className={s.previewToolbar}>
              <span>
                <Search size={12} />
                Find your next step
              </span>
              <Bell size={13} />
              <span className={s.miniAvatar}>A</span>
            </div>
            <div className={s.previewWelcome}>
              <span>YOUR NEXT CHAPTER</span>
              <h3>
                Good morning, Amina <span>↗</span>
              </h3>
              <p>A little learning today. A bigger future tomorrow.</p>
            </div>
            <div className={s.previewStatRow}>
              <div>
                <span>Learning progress</span>
                <strong>
                  68<small>%</small>
                </strong>
                <div className={s.microBar}>
                  <i style={{ width: '68%' }} />
                </div>
                <small>Sample learning plan</small>
              </div>
              <div>
                <span>Skills in focus</span>
                <strong>03</strong>
                <small>Python · Research · Design</small>
              </div>
              <div>
                <span>Portfolio readiness</span>
                <strong>
                  42<small>%</small>
                </strong>
                <div className={s.microBar}>
                  <i style={{ width: '42%' }} />
                </div>
                <small>Illustrative portfolio</small>
              </div>
            </div>
            <div className={s.previewContentRow}>
              <div className={s.tutorQuick}>
                <div>
                  <BookOpen size={18} />
                  <span>YOUR ACADEMIC COMPANION</span>
                </div>
                <h4>
                  Make the complex
                  <br />
                  feel clear.
                </h4>
                <p>
                  One question can change
                  <br />
                  the way you understand.
                </p>
                <span className={s.previewFakeAction}>
                  Explore EduTutor
                  <ArrowUpRight size={13} />
                </span>
                <div className={s.tutorOrb} aria-hidden="true">
                  <Sparkles size={34} />
                </div>
              </div>
              <div className={s.previewRoadmap}>
                <span>
                  <Compass size={13} />
                  Your development roadmap
                </span>
                <div>
                  <i className={s.roadmapDone}>
                    <Check size={10} />
                  </i>
                  <p>
                    Build your foundations<small>Learn Python fundamentals</small>
                  </p>
                </div>
                <div>
                  <i className={s.roadmapCurrent} />
                  <p>
                    Make something useful<small>Explore a campus project</small>
                  </p>
                </div>
                <div>
                  <i />
                  <p>
                    Tell your story<small>Prepare your portfolio</small>
                  </p>
                </div>
                <small>Illustrative plan · roadmap tools planned</small>
              </div>
            </div>
            <div className={s.previewBottom}>
              <div className={s.previewCourse}>
                <span className={s.courseGlyph}>
                  <Code2 size={21} />
                </span>
                <div>
                  <small>EXAMPLE COURSE</small>
                  <strong>Python for Problem Solving</strong>
                  <span>
                    Practical foundations
                    <ChevronRight size={12} />
                  </span>
                </div>
              </div>
              <div className={s.previewOpportunity}>
                <Target size={17} />
                <div>
                  <strong>Opportunities ahead</strong>
                  <span>Scholarships & internships</span>
                  <small>Discovery coming soon</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </GentleFloat>
      <div className={s.dashboardCallout}>
        <span className={s.calloutIcon}>
          <Compass size={20} />
        </span>
        <div>
          <small>THE NEXT STEP IS YOURS</small>
          <strong>Ambition, meet direction.</strong>
        </div>
        <ArrowUpRight size={17} />
      </div>
      <PreviewLabel planned />
    </figure>
  );
}
