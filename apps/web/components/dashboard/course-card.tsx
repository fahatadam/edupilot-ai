'use client';

import Link from 'next/link';
import {
  Brain,
  Code2,
  ChartNoAxesCombined,
  ShieldCheck,
  PenTool,
  Cloud,
  BookOpen,
  BriefcaseBusiness,
  Clock3,
  ArrowUpRight,
  Play,
  Star,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import type { Course } from '@/types/dashboard';
import { useDashboard } from './dashboard-provider';
import { courseProgress, displayDate, nextLessonId } from '@/lib/dashboard/state';
import { Chip, ProgressBar } from './primitives';

const symbols = {
  brain: Brain,
  code: Code2,
  chart: ChartNoAxesCombined,
  shield: ShieldCheck,
  design: PenTool,
  cloud: Cloud,
  research: BookOpen,
  career: BriefcaseBusiness,
};

export function CourseArtwork({ course, compact = false }: { course: Course; compact?: boolean }) {
  const Icon = symbols[course.symbol];
  return (
    <div
      className={`d-course-art d-art-${course.accent} ${compact ? 'd-art-compact' : ''}`}
      aria-hidden="true"
    >
      <div className="d-art-grid" />
      <div className="d-art-orbit" />
      <span className="d-art-topic">EDUPILOT ACADEMY</span>
      <Icon size={compact ? 27 : 38} strokeWidth={1.4} />
      <span className="d-art-caption">
        {course.symbol === 'code' ? '{ build something useful }' : course.category}
      </span>
      <span className="d-art-dot" />
    </div>
  );
}

export function CourseCard({ course }: { course: Course }) {
  const { state, enroll } = useDashboard();
  const enrolled = state.enrollments.some((item) => item.courseId === course.id);
  const progress = courseProgress(course.id, state);
  const lesson = nextLessonId(course.id, state);
  return (
    <article className="d-course-card">
      <Link href={`/dashboard/academy/courses/${course.id}`} aria-label={`View ${course.title}`}>
        <CourseArtwork course={course} />
      </Link>
      <div className="d-course-card-body">
        <div className="d-course-meta">
          <Chip tone="neutral">{course.category}</Chip>
          <span>
            <Star size={11} fill="currentColor" />
            {course.sampleRating} <small>sample</small>
          </span>
        </div>
        <h3>
          <Link href={`/dashboard/academy/courses/${course.id}`}>{course.title}</Link>
        </h3>
        <p>{course.description}</p>
        <div className="d-course-instructor">
          <span className="d-instructor-avatar">{course.instructor[0]}</span>
          <span>
            {course.instructor}
            <small>Sample instructor</small>
          </span>
        </div>
        <div className="d-course-details">
          <span>
            <Clock3 size={12} />
            {course.duration}
          </span>
          <span>{course.difficulty}</span>
          <span>{course.lessons.length} lessons</span>
        </div>
        {enrolled && (
          <div className="d-course-progress">
            <div>
              <span>Sample progress</span>
              <strong>{progress}%</strong>
            </div>
            <ProgressBar value={progress} label={`${course.title} progress`} tone={course.accent} />
          </div>
        )}
        <div className="d-course-actions">
          {enrolled ? (
            <Button asChild size="small">
              <Link href={`/dashboard/academy/courses/${course.id}/lessons/${lesson}`}>
                <Play size={13} />
                {progress === 100 ? 'Review course' : 'Continue Learning'}
              </Link>
            </Button>
          ) : (
            <Button size="small" onClick={() => enroll(course.id)}>
              Enrol · demo
            </Button>
          )}
          <Link
            className="d-text-link"
            href={`/dashboard/academy/courses/${course.id}`}
            aria-label={`Course details for ${course.title}`}
          >
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ContinueCourse({ course }: { course: Course }) {
  const { state } = useDashboard();
  const progress = courseProgress(course.id, state);
  const enrollment = state.enrollments.find((item) => item.courseId === course.id);
  return (
    <article className="d-continue-course">
      <CourseArtwork course={course} compact />
      <div>
        <span className="d-caption">{course.category}</span>
        <h3>{course.title}</h3>
        <p>{course.instructor} · Sample instructor</p>
        {enrollment && (
          <p className="d-last-accessed">
            Last accessed{' '}
            <time dateTime={enrollment.lastAccessed}>
              {displayDate(enrollment.lastAccessed, state.preferences)}
            </time>{' '}
            · sample
          </p>
        )}
        <div className="d-continue-progress">
          <ProgressBar value={progress} label={`${course.title} progress`} tone={course.accent} />
          <strong>{progress}%</strong>
        </div>
      </div>
      <Button asChild variant="secondary" size="icon">
        <Link
          href={`/dashboard/academy/courses/${course.id}/lessons/${nextLessonId(course.id, state)}`}
          aria-label={`Continue ${course.title}`}
        >
          <Play size={16} />
        </Link>
      </Button>
    </article>
  );
}
