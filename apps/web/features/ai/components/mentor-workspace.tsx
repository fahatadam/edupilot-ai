'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Compass,
  ArrowRight,
  Sparkles,
  Target,
  GraduationCap,
  Code2,
  ChartNoAxesCombined,
  PenTool,
} from 'lucide-react';
import { Button, Tabs, TabsList, TabsTrigger, TabsContent } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  PageHeader,
  Panel,
  Chip,
  Avatar,
  ProgressRing,
  SectionHeader,
  DemoLabel,
} from '@/components/dashboard/primitives';
import { Roadmap } from '@/components/dashboard/roadmap';
import { careerPaths } from '@/data/mockRoadmap';
import { ChatWorkspace } from './chat-workspace';

export function MentorWorkspace({ initialTab = 'overview' }: { initialTab?: string }) {
  const { state } = useDashboard();
  const [tab, setTab] = useState(initialTab);
  const completed = state.roadmap.filter((item) => item.completed).length;
  const current = state.roadmap.find((item) => !item.completed);
  const icons = [Code2, ChartNoAxesCombined, PenTool];
  return (
    <div className="d-mentor-page">
      <PageHeader
        eyebrow="A FUTURE WITH DIRECTION"
        title="Your Personal Academic and Career Guide."
        description="Understand your strengths, define your ambitions and build a roadmap towards your future."
      >
        <Button onClick={() => setTab('conversation')}>
          <Sparkles size={15} />
          Talk to your Mentor
        </Button>
      </PageHeader>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="tabs-list d-tabs">
          <TabsTrigger value="overview">Overview & roadmap</TabsTrigger>
          <TabsTrigger value="conversation">Mentor Conversation</TabsTrigger>
          <TabsTrigger value="careers">Career Exploration</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <section className="d-mentor-banner">
            <div>
              <span className="d-mentor-kicker">
                <Compass size={17} />
                YOUR NEXT CHAPTER
              </span>
              <h2>
                Your ambitions deserve
                <br />a thoughtful plan.
              </h2>
              <p>
                {state.student.ambitions ||
                  'Choose a direction that connects your curiosity with something you want to build.'}
              </p>
              <Button variant="secondary" onClick={() => setTab('conversation')}>
                Explore a sample conversation
                <ArrowRight size={14} />
              </Button>
            </div>
            <div className="d-mentor-progress">
              <ProgressRing
                value={Math.round((completed / state.roadmap.length) * 100)}
                label="Sample development progress"
                size={120}
              />
              <strong>{current?.title ?? 'Sample roadmap explored'}</strong>
              <span>Current demonstration focus</span>
            </div>
          </section>
          <div className="d-mentor-summary">
            <Panel>
              <SectionHeader title="Your academic starting point" />
              <div className="d-mentor-student">
                <Avatar name={state.student.firstName} src={state.student.avatar} size={48} />
                <div>
                  <strong>
                    {state.student.firstName} {state.student.lastName}
                  </strong>
                  <p>
                    {state.student.department} · {state.student.academicLevel}
                  </p>
                  <span>{state.student.university}</span>
                </div>
              </div>
              <Link href="/dashboard/profile" className="d-text-link">
                Review academic profile
                <ArrowRight size={13} />
              </Link>
            </Panel>
            <Panel>
              <SectionHeader title="What sparks your curiosity" />
              <div className="d-tag-list">
                {state.student.interests.map((interest) => (
                  <Chip tone="neutral" key={interest}>
                    {interest}
                  </Chip>
                ))}
              </div>
              <p className="d-mentor-interest-note">
                Interests are a starting point for exploration, not a measure of career suitability.
              </p>
              <button className="d-text-link d-link-button" onClick={() => setTab('careers')}>
                Explore sample career directions
                <ArrowRight size={13} />
              </button>
            </Panel>
          </div>
          <Panel>
            <Roadmap detailed />
          </Panel>
          <Panel className="d-mentor-targets">
            <SectionHeader
              title="Turn direction into practice"
              description="Sample targets you can adapt while exploring the frontend."
            />
            <div className="d-target-grid">
              <div>
                <Target size={19} />
                <h3>Career goal</h3>
                <p>{state.student.ambitions}</p>
              </div>
              <div>
                <Code2 size={19} />
                <h3>Skills to develop</h3>
                <p>Python, JavaScript, Git and clear technical communication.</p>
                <Link href="/dashboard/academy" className="d-text-link">
                  Explore learning
                  <ArrowRight size={12} />
                </Link>
              </div>
              <div>
                <GraduationCap size={19} />
                <h3>Project & portfolio target</h3>
                <p>
                  Build a study planner, explain your decisions and add an honest project
                  reflection.
                </p>
                <Link href="/dashboard/portfolio" className="d-text-link">
                  Shape your portfolio
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>
          </Panel>
          <DemoLabel>
            This roadmap is demonstration content, not a personalised assessment.
          </DemoLabel>
        </TabsContent>
        <TabsContent value="conversation">
          <ChatWorkspace agent="mentor" embedded />
        </TabsContent>
        <TabsContent value="careers">
          <Panel id="career-paths">
            <SectionHeader
              title="There is more than one way forward"
              description="Sample career directions connected to broad learning interests."
            />
            <div className="d-career-grid">
              {careerPaths.map((career, index) => {
                const Icon = icons[index] ?? Compass;
                return (
                  <article key={career.title}>
                    <span
                      className={`d-icon-tile d-tile-${index === 1 ? 'cyan' : index === 2 ? 'violet' : 'blue'}`}
                    >
                      <Icon size={24} />
                    </span>
                    <Chip tone="neutral">Sample direction</Chip>
                    <h3>{career.title}</h3>
                    <p>{career.description}</p>
                    <div className="d-tag-list">
                      {career.skills.map((skill) => (
                        <Chip tone="neutral" key={skill}>
                          {skill}
                        </Chip>
                      ))}
                    </div>
                    <div className="d-career-direction">
                      <strong>A learning direction to explore</strong>
                      <p>{career.direction}</p>
                    </div>
                    <Button asChild variant="secondary" size="small">
                      <Link href={`/dashboard/academy/courses/${career.courseId}`}>
                        Explore a sample course
                        <ArrowRight size={13} />
                      </Link>
                    </Button>
                  </article>
                );
              })}
            </div>
            <DemoLabel>
              Illustrative recommendations. Your suitability has not been scientifically assessed.
            </DemoLabel>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
