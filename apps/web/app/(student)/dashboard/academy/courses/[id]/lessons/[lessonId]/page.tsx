import { notFound } from 'next/navigation';
import { mockCourses } from '@/data/mockCourses';
import { LessonWorkspace } from '@/features/academy/components/lesson-workspace';
export function generateStaticParams() {
  return mockCourses.flatMap((course) =>
    course.lessons.map((lesson) => ({ id: course.id, lessonId: lesson.id })),
  );
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; lessonId: string }>;
}) {
  const { id, lessonId } = await params;
  return {
    title:
      mockCourses
        .find((course) => course.id === id)
        ?.lessons.find((lesson) => lesson.id === lessonId)?.title ?? 'Lesson not found',
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string; lessonId: string }>;
}) {
  const { id, lessonId } = await params;
  if (
    !mockCourses
      .find((course) => course.id === id)
      ?.lessons.some((lesson) => lesson.id === lessonId)
  )
    notFound();
  return <LessonWorkspace key={lessonId} courseId={id} lessonId={lessonId} />;
}
