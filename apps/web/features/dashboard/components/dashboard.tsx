'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Compass, ArrowUpRight, FolderOpen, GraduationCap } from 'lucide-react';
import { Card, Button, Badge, Progress } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { LoadingState, ErrorState } from '@/components/query-state';
import { useApi } from '@/hooks/use-api';
import { frontendPreview } from '@/lib/app-mode';
export function Dashboard() {
  const preview = frontendPreview();
  const api = useApi();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const d = q.data;
  return (
    <>
      <PageHeading
        eyebrow="YOUR LEARNING JOURNEY"
        title={'Welcome, ' + d.profile.full_name.split(' ')[0] + '.'}
        description="Small steps today. More possibilities tomorrow."
      >
        <Badge>{preview ? 'Example student workspace' : 'Student workspace'}</Badge>
      </PageHeading>
      {!d.profile.onboarding_completed && (
        <Card className="onboarding-banner">
          <div>
            <h3>Make this space yours.</h3>
            <p>Add your academic details to personalise your journey.</p>
          </div>
          <Button asChild>
            <Link href="/onboarding">Complete your profile</Link>
          </Button>
        </Card>
      )}
      <div className="stats-grid">
        {[
          {
            label: preview ? 'Courses selected' : 'Courses enrolled',
            value: d.enrolledCourses,
            icon: GraduationCap,
          },
          { label: 'Portfolio projects', value: d.portfolioItems, icon: FolderOpen },
          {
            label: preview ? 'Conversation previews' : 'AI conversations',
            value: d.conversations,
            icon: BookOpen,
          },
        ].map(({ label, value, icon: Icon }) => (
          <Card className="stat-card" key={label}>
            <Icon size={21} />
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{preview ? 'Example workspace counts' : 'Your activity, at a glance'}</small>
          </Card>
        ))}
      </div>
      <div className="dashboard-grid">
        <Card className="focus-card">
          <Badge>YOUR NEXT STEP</Badge>
          <h2>
            What would you like
            <br />
            to make progress on?
          </h2>
          <p>Bring a difficult topic to EduTutor, or work through your goals with your Mentor.</p>
          <div className="hero-actions">
            <Button asChild>
              <Link href="/edututor">
                <BookOpen size={17} />
                Start learning
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/mentor">
                <Compass size={17} />
                Find direction
              </Link>
            </Button>
          </div>
        </Card>
        <Card>
          <span className="eyebrow">YOUR DIRECTION</span>
          <h3>A goal to build towards.</h3>
          <p>{d.profile.career_goal || 'Add a career goal to start shaping your next chapter.'}</p>
          <Progress
            value={d.profile.onboarding_completed ? 100 : 0}
            label="Academic profile completion"
          />
          <small>
            {d.profile.onboarding_completed
              ? 'Academic profile complete'
              : 'Complete your academic profile'}
          </small>
          <Link className="text-link" href="/profile">
            Update your profile <ArrowUpRight size={16} />
          </Link>
        </Card>
      </div>
      <div className="section-heading compact">
        <h2>Make room for your potential.</h2>
        <Link href="/academy">
          Explore the academy <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="tool-grid">
        {[
          {
            title: 'Understand a topic',
            text: 'Learn with clear explanations and follow-up questions.',
            href: '/edututor',
            icon: BookOpen,
          },
          {
            title: 'Plan your next step',
            text: 'Connect your studies, interests and career goals.',
            href: '/mentor',
            icon: Compass,
          },
          {
            title: 'Build your portfolio',
            text: 'Record your projects and choose what to share.',
            href: '/portfolio',
            icon: FolderOpen,
          },
        ].map(({ title, text, href, icon: Icon }) => (
          <Card className="tool-card" key={href}>
            <span className="tool-icon">
              <Icon />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
            <Link href={href}>
              Get started <ArrowUpRight size={16} />
            </Link>
          </Card>
        ))}
      </div>
    </>
  );
}
