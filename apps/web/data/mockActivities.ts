import type { Activity } from '@/types/dashboard';

export const mockActivities: Activity[] = [
  {
    id: 'activity-1',
    title: 'Explored functions in Python',
    description: 'Sample lesson completion in Python for Problem Solvers.',
    category: 'Learning',
    createdAt: '2026-11-08T08:00:00Z',
    href: '/dashboard/academy/courses/python-foundations',
  },
  {
    id: 'activity-2',
    title: 'A clearer way to understand recursion',
    description: 'Example EduTutor conversation, included for interface review.',
    category: 'AI Assistance',
    createdAt: '2026-11-07T16:00:00Z',
    href: '/dashboard/edututor',
  },
  {
    id: 'activity-3',
    title: 'Added Campus Study Planner',
    description: 'Fictional project added to the demonstration portfolio.',
    category: 'Projects',
    createdAt: '2026-11-07T12:00:00Z',
    href: '/dashboard/portfolio',
  },
  {
    id: 'activity-4',
    title: 'Started web development',
    description: 'Sample enrolment in Build Your First Website.',
    category: 'Learning',
    createdAt: '2026-11-06T15:00:00Z',
    href: '/dashboard/academy/courses/web-foundations',
  },
  {
    id: 'activity-5',
    title: 'Defined a career direction',
    description: 'Sample Mentor milestone: identify career interests.',
    category: 'AI Assistance',
    createdAt: '2026-11-05T11:00:00Z',
    href: '/dashboard/mentor',
  },
  {
    id: 'activity-6',
    title: 'Updated academic details',
    description: 'Example student profile updated for this demonstration.',
    category: 'Profile Updates',
    createdAt: '2026-11-04T10:00:00Z',
    href: '/dashboard/profile',
  },
  {
    id: 'activity-7',
    title: 'Reviewed a research question',
    description: 'Sample learning activity in Research That Makes Sense.',
    category: 'Learning',
    createdAt: '2026-11-03T10:00:00Z',
    href: '/dashboard/academy/courses/research-writing',
  },
];
export const activityFilters = [
  'All',
  'Learning',
  'AI Assistance',
  'Projects',
  'Profile Updates',
] as const;
