import { notFound } from 'next/navigation';
import { mockCourses } from '@/data/mockCourses';
import { CourseDetail } from '@/features/academy/components/course-detail';
export function generateStaticParams() {
  return mockCourses.map((course) => ({ id: course.id }));
}
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: mockCourses.find((course) => course.id === id)?.title ?? 'Course not found' };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!mockCourses.some((course) => course.id === id)) notFound();
  return <CourseDetail courseId={id} />;
}
