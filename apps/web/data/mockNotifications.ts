import type { StudentNotification } from '@/types/dashboard';

export const mockNotifications: StudentNotification[] = [
  {
    id: 'notification-1',
    title: 'A little progress goes a long way',
    message: 'Continue the sample Python course from your last lesson.',
    category: 'Learning',
    read: false,
    createdAt: '2026-11-08T08:30:00Z',
    href: '/dashboard/academy/courses/python-foundations',
  },
  {
    id: 'notification-2',
    title: 'Your next roadmap milestone',
    message: 'Explore the skills in your demonstration development roadmap.',
    category: 'Mentor',
    read: false,
    createdAt: '2026-11-07T16:00:00Z',
    href: '/dashboard/mentor',
  },
  {
    id: 'notification-3',
    title: 'Give your projects a little context',
    message: 'Add an experience entry to your sample portfolio.',
    category: 'Portfolio',
    read: false,
    createdAt: '2026-11-07T12:00:00Z',
    href: '/dashboard/portfolio',
  },
  {
    id: 'notification-4',
    title: 'Welcome to the frontend preview',
    message: 'Everything here uses fictional data and local state. No services are connected.',
    category: 'Platform',
    read: true,
    createdAt: '2026-11-06T09:00:00Z',
    href: '/dashboard/support',
  },
];
