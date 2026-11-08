'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Sparkles,
  Compass,
  GraduationCap,
  FolderKanban,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  BookOpen,
  LockKeyhole,
  Globe2,
  Code2,
  Target,
  TrendingUp,
  ChevronRight,
  MapPin,
  BriefcaseBusiness,
  Award,
  Layers3,
  UserRound,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Avatar,
  Chip,
  DemoLabel,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
  ProgressRing,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { ContinueCourse } from '@/components/dashboard/course-card';
import { Roadmap } from '@/components/dashboard/roadmap';
import { ActivityTimeline } from '@/components/dashboard/activity-timeline';
import { LearningChart } from '@/components/dashboard/learning-chart';
import { mockCourses } from '@/data/mockCourses';
import { mockOpportunities } from '@/data/mockOpportunities';
import { skillCategories } from '@/data/mockSkills';
import {
  courseProgress,
  nextLessonId,
  portfolioCompleteness,
  profileCompleteness,
  studentFullName,
} from '@/lib/dashboard/state';
import type { Opportunity } from '@/types/dashboard';

const quickModules = [
  {
    name: 'EduTutor',
    description: 'Understand concepts, explore your lecture topics and learn at your own pace.',
    cta: 'Ask EduTutor',
    href: '/dashboard/edututor',
    icon: Sparkles,
    tone: 'blue',
    preview: 'A clearer way to understand',
    previewIcon: BookOpen,
  },
  {
    name: 'EduPilot Mentor',
    description: 'Connect your academic goals with a thoughtful direction for your future.',
    cta: 'Meet Your Mentor',
    href: '/dashboard/mentor',
    icon: Compass,
    tone: 'violet',
    preview: 'Your next chapter, mapped out',
    previewIcon: Target,
  },
  {
    name: 'Learning Academy',
    description: 'Develop practical technical, digital and professional skills.',
    cta: 'Explore Courses',
    href: '/dashboard/academy',
    icon: GraduationCap,
    tone: 'cyan',
    preview: 'Learn it. Try it. Build it.',
    previewIcon: Code2,
  },
  {
    name: 'My Portfolio',
    description: 'Bring your skills, projects and achievements into one professional story.',
    cta: 'Build Your Portfolio',
    href: '/dashboard/portfolio',
    icon: FolderKanban,
    tone: 'amber',
    preview: 'Make your progress visible',
    previewIcon: Layers3,
  },
];

export function StudentDashboard() {
  const { state } = useDashboard();
  const { student, portfolio } = state;
  const [today, setToday] = useState<Date | null>(null);
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  useEffect(() => setToday(new Date()), []);
  const hour = today
    ? Number(
        new Intl.DateTimeFormat('en-GB', {
          hour: 'numeric',
          hourCycle: 'h23',
          timeZone: state.preferences.timeZone,
        }).format(today),
      )
    : 9;
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const profileProgress = profileCompleteness(student),
    portfolioProgress = portfolioCompleteness(portfolio);
  const enrolled = mockCourses.filter((course) =>
    state.enrollments.some((item) => item.courseId === course.id),
  );
  const nextCourse =
    enrolled.find((course) => courseProgress(course.id, state) < 100) ?? enrolled[0];
  const continueHref = nextCourse
    ? `/dashboard/academy/courses/${nextCourse.id}/lessons/${nextLessonId(nextCourse.id, state)}`
    : '/dashboard/academy';
  const recommendations = [
    {
      title:
        profileProgress < 100
          ? 'Give your profile the finishing touches'
          : 'Keep your profile up to date',
      detail: `${profileProgress}% complete · Your story starts here`,
      href: '/dashboard/profile',
      icon: UserRound,
    },
    {
      title: 'Explore an EduTutor conversation',
      detail: 'Try a clearly labelled tutoring demonstration',
      href: '/dashboard/edututor',
      icon: Sparkles,
    },
    {
      title: 'Build confidence through a small project',
      detail: 'Turn your learning into something useful',
      href: '/dashboard/portfolio',
      icon: FolderKanban,
    },
    {
      title: 'Make room for your career direction',
      detail: 'Review the sample roadmap with your Mentor',
      href: '/dashboard/mentor',
      icon: Compass,
    },
  ];

  return (
    <div className="d-dashboard">
      <PageHeader
        eyebrow="A LITTLE PROGRESS, EVERY DAY"
        title={`${greeting}, ${student.firstName} 👋`}
        description="Welcome back! Let's make progress towards your academic and career goals today."
      >
        <span className="d-today">
          <CalendarDays size={14} />
          <time dateTime={today?.toISOString()}>
            {today
              ? new Intl.DateTimeFormat('en-GB', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: state.preferences.timeZone,
                }).format(today)
              : 'Your learning workspace'}
          </time>
        </span>
        <Button asChild>
          <Link href={continueHref}>
            Continue Learning
            <ArrowRight size={15} />
          </Link>
        </Button>
      </PageHeader>
      <div className="d-dashboard-top">
        <section className="d-focus-banner">
          <div>
            <Chip>Your next chapter</Chip>
            <h2>
              Big possibilities.
              <br />
              One small step today.
            </h2>
            <p>
              Connect what you learn with what you want to become. Your future is a work in
              progress.
            </p>
            <Button asChild>
              <Link href="/dashboard/mentor">
                Explore your roadmap
                <ArrowRight size={15} />
              </Link>
            </Button>
            <span className="d-focus-note">
              <span />
              Built around your learning journey
            </span>
          </div>
          <div className="d-focus-visual" aria-hidden="true">
            <div className="d-focus-orbit d-orbit-one" />
            <div className="d-focus-orbit d-orbit-two" />
            <div className="d-focus-orbit d-orbit-three" />
            <span className="d-orbit-core">
              <Compass size={37} strokeWidth={1} />
            </span>
            <span className="d-orbit-tag d-orbit-learn">
              <BookOpen size={14} />
              Learn
            </span>
            <span className="d-orbit-tag d-orbit-build">
              <Code2 size={14} />
              Build
            </span>
            <span className="d-orbit-tag d-orbit-grow">
              <TrendingUp size={14} />
              Grow
            </span>
            <span className="d-orbit-light" />
          </div>
        </section>
        <Panel className="d-profile-summary">
          <div className="d-profile-summary-head">
            <Avatar src={student.avatar} name={studentFullName(student)} size={57} />
            <div>
              <h2>{studentFullName(student)}</h2>
              <p>{student.department} student</p>
              <Chip tone="neutral">{student.academicLevel}</Chip>
            </div>
          </div>
          <div className="d-campus">
            <GraduationCap size={16} />
            <div>
              <strong>{student.university}</strong>
              <span>
                {student.faculty} · {student.programme}
              </span>
            </div>
          </div>
          <div className="d-profile-completion">
            <div>
              <span>Profile completion</span>
              <strong>{profileProgress}%</strong>
            </div>
            <ProgressBar value={profileProgress} label="Student profile completion" />
            <p>
              {profileProgress < 100
                ? 'A few details will make this space more yours.'
                : 'Your demonstration profile is complete.'}
            </p>
          </div>
          <div className="d-profile-summary-actions">
            <Button asChild variant="secondary" size="small">
              <Link href="/dashboard/profile">Edit Profile</Link>
            </Button>
            <Link className="d-text-link" href="/dashboard/portfolio/preview">
              View Portfolio
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </Panel>
      </div>

      <section className="d-metrics" aria-label="Demonstration development overview">
        {[
          {
            title: 'Learning Activities',
            value: state.activities.filter((item) => item.category === 'Learning').length,
            caption: 'From your sample timeline',
            icon: BookOpen,
            tone: 'blue',
          },
          {
            title: 'Courses in Progress',
            value: enrolled.filter((course) => courseProgress(course.id, state) < 100).length,
            caption: `${enrolled.length} sample courses enrolled`,
            icon: GraduationCap,
            tone: 'cyan',
          },
          {
            title: 'Projects Completed',
            value: portfolio.projects.length,
            caption: 'Fictional portfolio projects',
            icon: FolderKanban,
            tone: 'violet',
          },
          {
            title: 'Portfolio Completion',
            value: `${portfolioProgress}%`,
            caption: 'Calculated from your local sections',
            icon: BriefcaseBusiness,
            tone: 'amber',
          },
        ].map((metric) => (
          <div className="d-metric" key={metric.title}>
            <span className={`d-icon-tile d-tile-${metric.tone}`}>
              <metric.icon size={19} />
            </span>
            <div>
              <span>{metric.title}</span>
              <strong>{metric.value}</strong>
              <small>{metric.caption}</small>
            </div>
          </div>
        ))}
      </section>

      <section className="d-quick-section">
        <SectionHeader
          title="Your tools. Your possibilities."
          description="Everything you need for your next meaningful step."
        />
        <div className="d-quick-grid">
          {quickModules.map((module) => (
            <Link
              className={`d-quick-card d-quick-${module.tone}`}
              key={module.name}
              href={module.href}
            >
              <div className="d-quick-card-heading">
                <span className={`d-icon-tile d-tile-${module.tone}`}>
                  <module.icon size={21} />
                </span>
                <ArrowUpRight size={17} />
              </div>
              <h3>{module.name}</h3>
              <p>{module.description}</p>
              <div className="d-module-preview">
                <module.previewIcon size={15} />
                <span>{module.preview}</span>
                <span className="d-mini-line" />
              </div>
              <span className="d-quick-cta">
                {module.cta}
                <ArrowRight size={13} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <Panel className="d-dashboard-roadmap">
        <Roadmap />
      </Panel>
      <div className="d-two-columns d-learning-row">
        <Panel>
          <SectionHeader
            title="Pick up where you left off"
            description="Your sample courses, one lesson at a time."
            href="/dashboard/academy"
            action="View academy"
          />
          <div className="d-continue-list">
            {enrolled.slice(0, 3).map((course) => (
              <ContinueCourse course={course} key={course.id} />
            ))}
          </div>
          {!enrolled.length && <p>Explore the sample academy to start learning.</p>}
        </Panel>
        <Panel>
          <LearningChart />
        </Panel>
      </div>

      <div className="d-tutor-skills-row">
        <section className="d-tutor-promo">
          <span className="d-tutor-kicker">
            <Sparkles size={15} />A little clarity goes a long way
          </span>
          <h2>Need Help Understanding Something?</h2>
          <p>
            Start with a question. Explore a different explanation. Find your way to that “I get it”
            moment.
          </p>
          <div className="d-tutor-example">
            <span>
              <Sparkles size={14} />
              EduTutor · interface preview
            </span>
            <p>What would you like to understand today?</p>
            <div>
              {[
                'Explain a difficult concept',
                'Summarise my lecture notes',
                'Generate practice questions',
                'Create flashcards',
                'Explain a topic step by step',
              ].map((prompt) => (
                <Link
                  href={`/dashboard/edututor?prompt=${encodeURIComponent(prompt)}`}
                  key={prompt}
                >
                  {prompt}
                  <ArrowUpRight size={11} />
                </Link>
              ))}
            </div>
          </div>
          <Button asChild>
            <Link href="/dashboard/edututor">
              Open EduTutor
              <ArrowRight size={15} />
            </Link>
          </Button>
          <DemoLabel>Authored examples only. No AI model is connected.</DemoLabel>
        </section>
        <Panel className="d-skills-panel">
          <SectionHeader
            title="Skills taking shape"
            href="/dashboard/profile#skills"
            action="View skills"
          />
          <div className="d-skill-groups">
            {skillCategories.map((category) => {
              const skills = portfolio.skills.filter((skill) => skill.category === category);
              const value = skills.length
                ? Math.round(skills.reduce((sum, skill) => sum + skill.progress, 0) / skills.length)
                : 0;
              return (
                <div key={category}>
                  <div>
                    <strong>{category} Skills</strong>
                    <span>{value}%</span>
                  </div>
                  <p>
                    {skills.map((skill) => skill.name).join(' · ') || 'No sample skills added yet'}
                  </p>
                  <ProgressBar
                    value={value}
                    label={`${category} sample proficiency`}
                    tone={
                      category === 'Technical'
                        ? 'blue'
                        : category === 'Digital'
                          ? 'cyan'
                          : category === 'Research'
                            ? 'violet'
                            : 'green'
                    }
                  />
                </div>
              );
            })}
          </div>
          <DemoLabel>Illustrative proficiency, not an assessment.</DemoLabel>
        </Panel>
      </div>

      <div className="d-two-columns">
        <Panel className="d-portfolio-overview">
          <SectionHeader
            title="Your story, coming together"
            description="A professional home for what you're building."
          />
          <div className="d-portfolio-progress-header">
            <ProgressRing value={portfolioProgress} label="Portfolio completion" size={90} />
            <div>
              <h3>My Portfolio</h3>
              <p>
                {portfolioProgress < 100
                  ? 'Add a little context. Make your work stand out.'
                  : 'Your sample portfolio has every section covered.'}
              </p>
              <Chip tone="neutral">
                {portfolio.visibility === 'private' ? (
                  <LockKeyhole size={11} />
                ) : (
                  <Globe2 size={11} />
                )}
                {portfolio.visibility === 'private'
                  ? 'Private portfolio · local'
                  : 'Public preview · not published'}
              </Chip>
            </div>
          </div>
          <div className="d-portfolio-counts">
            {[
              { value: portfolio.projects.length, label: 'Projects', icon: FolderKanban },
              { value: portfolio.skills.length, label: 'Skills', icon: Layers3 },
              { value: portfolio.certifications.length, label: 'Certificates', icon: Award },
              { value: portfolio.experience.length, label: 'Experience', icon: BriefcaseBusiness },
            ].map((item) => (
              <div key={item.label}>
                <item.icon size={14} />
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
          <div className="d-panel-actions">
            <Button asChild variant="secondary" size="small">
              <Link href="/dashboard/portfolio">Edit Portfolio</Link>
            </Button>
            <Link href="/dashboard/portfolio/preview" className="d-text-link">
              Preview Portfolio
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </Panel>
        <Panel>
          <SectionHeader
            title="A good next step"
            description="Sample recommendations to keep your momentum."
          />
          <div className="d-recommendations">
            {recommendations.map((item) => (
              <Link key={item.title} href={item.href}>
                <span className="d-recommendation-icon">
                  <item.icon size={17} />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="d-two-columns">
        <Panel>
          <SectionHeader
            title="More possibilities ahead"
            description="A preview of the future OpportunityHub."
            href="/dashboard/coming-soon/opportunityhub"
            action="Coming Soon"
          />
          <div className="d-opportunity-list">
            {mockOpportunities.map((item) => (
              <button key={item.id} onClick={() => setOpportunity(item)}>
                <span
                  className={`d-icon-tile ${item.category === 'Internship' ? 'd-tile-blue' : 'd-tile-violet'}`}
                >
                  {item.category === 'Internship' ? (
                    <BriefcaseBusiness size={19} />
                  ) : (
                    <Award size={19} />
                  )}
                </span>
                <span>
                  <Chip tone="neutral">Demonstration data</Chip>
                  <strong>{item.title}</strong>
                  <small>{item.organisation}</small>
                  <span>
                    <MapPin size={11} />
                    {item.location}
                  </span>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
          <DemoLabel>Fictional examples. No verified listings or applications.</DemoLabel>
        </Panel>
        <Panel>
          <SectionHeader
            title="Your recent activity"
            description="A timeline of sample progress and local interactions."
            href="/dashboard/activity"
            action="View all"
          />
          <ActivityTimeline activities={state.activities.slice(0, 4)} compact />
        </Panel>
      </div>
      <Modal
        open={!!opportunity}
        onOpenChange={(open) => !open && setOpportunity(null)}
        title={opportunity?.title ?? 'Opportunity preview'}
        description="Fictional opportunity · demonstration data"
      >
        <Chip tone="amber">Not a verified listing</Chip>
        <p className="d-opportunity-description">{opportunity?.description}</p>
        <div className="d-modal-actions">
          <Button asChild variant="secondary">
            <Link href="/dashboard/coming-soon/opportunityhub">
              Explore the planned OpportunityHub
              <ArrowUpRight size={14} />
            </Link>
          </Button>
        </div>
      </Modal>
    </div>
  );
}
