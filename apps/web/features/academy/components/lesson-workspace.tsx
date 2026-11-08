'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Play,
  BookOpen,
  PanelLeft,
  FileText,
  Clock3,
  PencilLine,
} from 'lucide-react';
import { Button, Textarea } from '@edupilot/ui';
import { mockCourses } from '@/data/mockCourses';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Chip,
  DemoLabel,
  Empty,
  Modal,
  Panel,
  ProgressBar,
} from '@/components/dashboard/primitives';
import { courseProgress } from '@/lib/dashboard/state';
import { CodeBlock } from '@/features/ai/components/chat-workspace';

export function LessonWorkspace({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { state, enroll, completeLesson, saveNotes } = useDashboard();
  const [notes, setNotes] = useState(state.notes[lessonId] ?? '');
  const [videoInfo, setVideoInfo] = useState(false),
    [curriculumOpen, setCurriculumOpen] = useState(false);
  const course = mockCourses.find((item) => item.id === courseId);
  const lesson = course?.lessons.find((item) => item.id === lessonId);
  if (!course || !lesson)
    return (
      <Empty
        title="Lesson not found"
        description="Choose an original sample lesson from the Academy."
      >
        <Button asChild>
          <Link href="/dashboard/academy">Back to Academy</Link>
        </Button>
      </Empty>
    );
  const enrollment = state.enrollments.find((item) => item.courseId === courseId);
  const complete = enrollment?.completedLessonIds.includes(lessonId) ?? false;
  const index = course.lessons.findIndex((item) => item.id === lessonId),
    previous = course.lessons[index - 1],
    next = course.lessons[index + 1];
  const progress = courseProgress(courseId, state);
  const curriculum = (
    <div className="d-lesson-curriculum">
      <Link href={`/dashboard/academy/courses/${courseId}`} className="d-text-link">
        <ArrowLeft size={13} />
        Course overview
      </Link>
      <h2>{course.title}</h2>
      <div className="d-lesson-course-progress">
        <ProgressBar value={progress} label="Sample course progress" />
        <span>{progress}% sample progress</span>
      </div>
      <span className="d-eyebrow">YOUR LEARNING PATH</span>
      {course.lessons.map((item, i) => (
        <Link
          className={item.id === lessonId ? 'd-current-lesson' : ''}
          aria-current={item.id === lessonId ? 'page' : undefined}
          href={`/dashboard/academy/courses/${courseId}/lessons/${item.id}`}
          key={item.id}
          onClick={() => setCurriculumOpen(false)}
        >
          <span>
            {enrollment?.completedLessonIds.includes(item.id) ? (
              <CheckCircle2 size={15} />
            ) : (
              <span>{i + 1}</span>
            )}
          </span>
          <div>
            <strong>{item.title}</strong>
            <small>
              {item.type} · {item.duration}
            </small>
          </div>
        </Link>
      ))}
      <DemoLabel>Original sample curriculum</DemoLabel>
    </div>
  );
  return (
    <div className="d-lesson-workspace">
      <aside className="d-lesson-sidebar">{curriculum}</aside>
      <article className="d-lesson-main">
        <div className="d-lesson-toolbar">
          <Button
            variant="secondary"
            size="small"
            className="d-lesson-curriculum-trigger"
            onClick={() => setCurriculumOpen(true)}
          >
            <PanelLeft size={14} />
            Curriculum
          </Button>
          <Chip tone="neutral">
            Lesson {index + 1} of {course.lessons.length}
          </Chip>
          <span>
            <Clock3 size={13} />
            {lesson.duration}
          </span>
        </div>
        <span className="d-eyebrow">{lesson.type} · FRONTEND DEMONSTRATION</span>
        <h1>{lesson.title}</h1>
        <p className="d-lesson-introduction">{lesson.introduction}</p>
        {!enrollment && (
          <div className="d-lesson-enrol-notice">
            <p>Try local enrolment to track this sample lesson.</p>
            <Button size="small" onClick={() => enroll(courseId)}>
              Enrol · demo
            </Button>
          </div>
        )}
        {lesson.type === 'Video preview' && (
          <div className="d-video-placeholder">
            <span className="d-video-grid" />
            <button
              onClick={() => setVideoInfo(true)}
              aria-label="About the sample video placeholder"
            >
              <Play size={28} fill="currentColor" />
            </button>
            <strong>Video lesson placeholder</strong>
            <p>No video is hosted. Explore the written walkthrough below.</p>
          </div>
        )}
        <div className="d-lesson-article">
          {lesson.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          {lesson.code && <CodeBlock code={lesson.code} />}
          <section className="d-practice-exercise">
            <span>
              <PencilLine size={17} />
              TRY IT YOURSELF
            </span>
            <h2>A small practical exercise</h2>
            <p>{lesson.exercise}</p>
          </section>
        </div>
        <div className="d-lesson-completion">
          <span>
            <CheckCircle2 size={18} />
            {complete ? 'Marked complete in this preview' : 'Ready to record your sample progress?'}
          </span>
          <Button
            variant={complete ? 'secondary' : 'primary'}
            disabled={!enrollment}
            onClick={() => completeLesson(courseId, lessonId, !complete)}
          >
            <Check size={15} />
            {complete ? 'Mark as incomplete' : 'Mark as completed · demo'}
          </Button>
        </div>
        <nav className="d-lesson-pagination" aria-label="Lesson navigation">
          {previous ? (
            <Button asChild variant="secondary">
              <Link href={`/dashboard/academy/courses/${courseId}/lessons/${previous.id}`}>
                <ArrowLeft size={14} />
                Previous lesson
              </Link>
            </Button>
          ) : (
            <Button disabled variant="secondary">
              <ArrowLeft size={14} />
              Previous lesson
            </Button>
          )}
          {next ? (
            <Button asChild>
              <Link href={`/dashboard/academy/courses/${courseId}/lessons/${next.id}`}>
                Next lesson
                <ArrowRight size={14} />
              </Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href={`/dashboard/academy/courses/${courseId}`}>
                Course overview
                <ArrowRight size={14} />
              </Link>
            </Button>
          )}
        </nav>
        <DemoLabel>
          Marking a sample lesson complete is not a graded or verified achievement.
        </DemoLabel>
      </article>
      <aside className="d-lesson-notes">
        <Panel>
          <div className="d-notes-heading">
            <FileText size={17} />
            <h2>Your learning notes</h2>
          </div>
          <p>Capture a thought, an example or a question to revisit.</p>
          <Textarea
            aria-label="Lesson notes"
            placeholder="What stood out to you?"
            rows={12}
            maxLength={5000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <span className="d-caption">{notes.length}/5,000 · Saved in memory only</span>
          <div className="d-notes-actions">
            <Button
              size="small"
              disabled={notes === (state.notes[lessonId] ?? '')}
              onClick={() => saveNotes(lessonId, notes)}
            >
              Save notes
            </Button>
            <Button
              variant="ghost"
              size="small"
              disabled={notes === (state.notes[lessonId] ?? '')}
              onClick={() => setNotes(state.notes[lessonId] ?? '')}
            >
              Cancel
            </Button>
          </div>
        </Panel>
        <div className="d-study-tip">
          <BookOpen size={19} />
          <h3>Make it yours.</h3>
          <p>
            Try explaining the idea without looking at the notes. Then revisit the part that felt
            unclear.
          </p>
        </div>
      </aside>
      <Modal
        open={videoInfo}
        onOpenChange={setVideoInfo}
        title="Video lesson preview"
        description="This is a visual placeholder for a future original video lesson."
      >
        <p className="d-body-copy">
          No video or external media is loaded. The original written walkthrough and practical
          exercise are available in this frontend demonstration.
        </p>
        <div className="d-modal-actions">
          <Button onClick={() => setVideoInfo(false)}>Continue with the written lesson</Button>
        </div>
      </Modal>
      <Modal
        open={curriculumOpen}
        onOpenChange={setCurriculumOpen}
        title="Course curriculum"
        description="Choose a sample lesson to explore."
      >
        {curriculum}
      </Modal>
    </div>
  );
}
