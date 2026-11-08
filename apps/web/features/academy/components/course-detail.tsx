'use client';

import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Clock3,
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  Play,
  BookOpen,
  FileText,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { mockCourses } from '@/data/mockCourses';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Avatar,
  Chip,
  DemoLabel,
  Empty,
  PageHeader,
  Panel,
  ProgressBar,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { CourseArtwork } from '@/components/dashboard/course-card';
import { courseProgress, displayDate, nextLessonId } from '@/lib/dashboard/state';

export function CourseDetail({ courseId }: { courseId: string }) {
  const { state, enroll } = useDashboard();
  const course = mockCourses.find((item) => item.id === courseId);
  if (!course)
    return (
      <Empty
        title="Course not found"
        description="This sample course is not part of the frontend catalogue."
      >
        <Button asChild>
          <Link href="/dashboard/academy">Back to Academy</Link>
        </Button>
      </Empty>
    );
  const enrollment = state.enrollments.find((item) => item.courseId === courseId);
  const progress = courseProgress(courseId, state);
  return (
    <div className="d-course-detail">
      <Link href="/dashboard/academy" className="d-text-link d-back-link">
        <ArrowLeft size={14} />
        Back to Learning Academy
      </Link>
      <PageHeader eyebrow={course.category} title={course.title} description={course.description}>
        <Chip tone="neutral">Demonstration course</Chip>
      </PageHeader>
      <div className="d-course-detail-layout">
        <div className="d-course-detail-main">
          <div className="d-course-cover">
            <CourseArtwork course={course} />
          </div>
          <Panel>
            <SectionHeader title="Build something you understand" />
            <p className="d-body-copy">
              {course.description} Work through four short original sample lessons, try a focused
              practical exercise, and write down what you learned. This course is a frontend
              demonstration; no certification or graded assessment is offered.
            </p>
            <h3 className="d-subheading">What you’ll explore</h3>
            <ul className="d-objectives">
              {course.objectives.map((objective) => (
                <li key={objective}>
                  <CheckCircle2 size={16} />
                  {objective}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionHeader
              title="Your learning path"
              description={`${course.lessons.length} original sample lessons`}
            />
            <div className="d-curriculum">
              {course.lessons.map((lesson, index) => (
                <Link
                  key={lesson.id}
                  href={`/dashboard/academy/courses/${courseId}/lessons/${lesson.id}`}
                >
                  <span
                    className={
                      enrollment?.completedLessonIds.includes(lesson.id) ? 'd-lesson-completed' : ''
                    }
                  >
                    {enrollment?.completedLessonIds.includes(lesson.id) ? (
                      <Check size={14} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <div>
                    <strong>{lesson.title}</strong>
                    <small>
                      {lesson.type} · {lesson.duration}
                    </small>
                  </div>
                  {lesson.type === 'Video preview' ? <Play size={15} /> : <FileText size={15} />}
                </Link>
              ))}
            </div>
          </Panel>
          <Panel>
            <SectionHeader title="Meet your sample instructor" />
            <div className="d-course-instructor-detail">
              <Avatar name={course.instructor} size={46} />
              <div>
                <h3>{course.instructor}</h3>
                <p>{course.instructorBio}</p>
              </div>
            </div>
          </Panel>
        </div>
        <aside className="d-course-enrollment">
          <Panel>
            <Chip tone="neutral">{course.difficulty}</Chip>
            <h2>{enrollment ? 'Your next step is waiting.' : 'Make room for a new skill.'}</h2>
            <p>Explore the complete lesson interface with original sample material.</p>
            <div className="d-enrollment-details">
              <span>
                <Clock3 size={16} />
                {course.duration}
              </span>
              <span>
                <BookOpen size={16} />
                {course.lessons.length} sample lessons
              </span>
              <span>
                <GraduationCap size={16} />
                Self-paced demonstration
              </span>
            </div>
            {enrollment ? (
              <>
                <div className="d-enrollment-progress">
                  <div>
                    <span>Sample course progress</span>
                    <strong>{progress}%</strong>
                  </div>
                  <ProgressBar value={progress} label="Course progress" />
                  <p>
                    {enrollment.completedLessonIds.length} of {course.lessons.length} lessons marked
                    complete
                  </p>
                </div>
                <Button asChild className="full-width">
                  <Link
                    href={`/dashboard/academy/courses/${courseId}/lessons/${nextLessonId(courseId, state)}`}
                  >
                    <Play size={15} />
                    {progress === 100 ? 'Review course' : 'Continue Learning'}
                  </Link>
                </Button>
                <p className="d-caption">
                  Last accessed {displayDate(enrollment.lastAccessed, state.preferences)}
                </p>
              </>
            ) : (
              <Button className="full-width" onClick={() => enroll(courseId)}>
                Enrol in sample course
                <ArrowRight size={15} />
              </Button>
            )}
            <DemoLabel>Local progress only. No real enrolment or certificate.</DemoLabel>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
