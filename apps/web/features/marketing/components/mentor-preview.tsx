'use client';
import {
  Compass,
  ArrowUpRight,
  Target,
  FolderOpen,
  BookOpen,
  Check,
  LockKeyhole,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@edupilot/ui';
import { PreviewLabel } from './primitives';
import s from './landing.module.css';
const plans = {
  semester: [
    {
      name: 'Strengthen your foundations',
      detail: 'Practise Python and academic writing',
      icon: BookOpen,
    },
    {
      name: 'Build a campus study planner',
      detail: 'Turn a student need into a useful project',
      icon: FolderOpen,
    },
    {
      name: 'Document what you learn',
      detail: 'Reflect, refine and prepare a portfolio draft',
      icon: Check,
    },
  ],
  career: [
    {
      name: 'Explore software engineering',
      detail: 'Connect your interests to a career direction',
      icon: Compass,
    },
    {
      name: 'Develop practical confidence',
      detail: 'Python, Git and problem-solving projects',
      icon: BookOpen,
    },
    {
      name: 'Prepare your professional story',
      detail: 'Explain your project decisions and skills',
      icon: FolderOpen,
    },
  ],
};
export function MentorPreview() {
  return (
    <figure
      className={s.mentorFigure}
      aria-label="Illustrative personalised roadmap for fictional student Amina Yusuf"
    >
      <div className={s.mentorWindow}>
        <div className={s.mentorWindowTop}>
          <Compass size={19} />
          <strong>My personal roadmap</strong>
          <span>CONCEPT PREVIEW</span>
        </div>
        <div className={s.mentorProfile}>
          <span className={s.mentorAvatar}>AY</span>
          <div>
            <strong>Amina Yusuf</strong>
            <span>FUD · Computer Science · 300 level</span>
          </div>
          <LockKeyhole size={16} />
        </div>
        <div className={s.mentorDirection}>
          <small>THE DIRECTION I’M EXPLORING</small>
          <h3>
            Software engineering
            <ArrowUpRight size={20} />
          </h3>
          <p>“I want to build useful technology that solves everyday problems.”</p>
        </div>
        <div className={s.skillTags}>
          <span>Python</span>
          <span>Problem solving</span>
          <span>Academic writing</span>
        </div>
        <Tabs defaultValue="semester">
          <TabsList className={s.roadmapTabs}>
            <TabsTrigger value="semester">Example semester goals</TabsTrigger>
            <TabsTrigger value="career">Example career path</TabsTrigger>
          </TabsList>
          {(['semester', 'career'] as const).map((plan) => (
            <TabsContent value={plan} key={plan}>
              <ol className={s.mentorPlan}>
                {plans[plan].map(({ name, detail, icon: Icon }, i) => (
                  <li key={name}>
                    <span className={i === 0 ? s.planActive : s.planIcon}>
                      <Icon size={16} />
                    </span>
                    <div>
                      <small>STEP 0{i + 1}</small>
                      <strong>{name}</strong>
                      <p>{detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </TabsContent>
          ))}
        </Tabs>
        <div className={s.mentorProgress}>
          <Target size={17} />
          <div>
            <span>
              Sample plan progress<strong>42%</strong>
            </span>
            <div className={s.microBar}>
              <i style={{ width: '42%' }} />
            </div>
          </div>
        </div>
        <p className={s.mentorPreviewNote}>
          Illustrative guidance. Dedicated roadmap and progress tools are planned.
        </p>
      </div>
      <PreviewLabel planned />
    </figure>
  );
}
