import { z } from 'zod';
import {
  catalogueResponseSchema,
  courseResponseSchema,
  portfolioItemResponseSchema,
  studentProfileResponseSchema,
} from '@edupilot/validators';

// Fictional design examples only. No grades, completed lessons or AI replies are seeded.
export const previewProfile = studentProfileResponseSchema.parse({
  id: '10000000-0000-4000-8000-000000000001',
  full_name: 'Amina Yusuf',
  university_id: '10000000-0000-4000-8000-000000000002',
  programme_id: '10000000-0000-4000-8000-000000000003',
  study_level: 300,
  career_goal: 'Build practical software skills and explore a career in product engineering.',
  onboarding_completed: true,
});

export const previewCatalogue = catalogueResponseSchema.parse({
  universities: [
    { id: '10000000-0000-4000-8000-000000000002', name: 'Federal University Dutse' },
    { id: '10000000-0000-4000-8000-000000000004', name: 'Example University (fictional)' },
  ],
  programmes: [
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Computer Science',
      university_id: '10000000-0000-4000-8000-000000000002',
      department_id: '10000000-0000-4000-8000-000000000005',
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      name: 'Business Administration',
      university_id: '10000000-0000-4000-8000-000000000002',
      department_id: '10000000-0000-4000-8000-000000000007',
    },
    {
      id: '10000000-0000-4000-8000-000000000008',
      name: 'Design & Innovation (example)',
      university_id: '10000000-0000-4000-8000-000000000004',
      department_id: '10000000-0000-4000-8000-000000000009',
    },
  ],
});

export const previewCourses = z.array(courseResponseSchema).parse(
  [
    [
      'Web Development Foundations',
      'Explore accessible pages, layouts and your first web project.',
      'beginner',
    ],
    [
      'An Introduction to Artificial Intelligence',
      'Explore AI concepts and responsible everyday uses.',
      'beginner',
    ],
    [
      'Research & Academic Writing',
      'Practise forming research questions and organising an argument.',
      'beginner',
    ],
    [
      'Designing Student Experiences',
      'Explore user research, interface design and inclusive products.',
      'beginner',
    ],
    [
      'Data Science with Python',
      'Plan an example data analysis project and explore visualisation.',
      'intermediate',
    ],
    [
      'Building Practical React Projects',
      'Explore component design and state through project ideas.',
      'intermediate',
    ],
    [
      'Cloud Architecture Essentials',
      'Explore deployment concepts and system design trade-offs.',
      'advanced',
    ],
    [
      'From Idea to Student Venture',
      'Explore problem discovery, value propositions and business models.',
      'intermediate',
    ],
  ].map(([title, description, skill_level], index) => ({
    id: `20000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    title,
    description,
    skill_level,
  })),
);

export const previewPortfolio = z.array(portfolioItemResponseSchema).parse([
  {
    id: '30000000-0000-4000-8000-000000000001',
    title: 'Campus Study Planner',
    description:
      'Example project concept: a simple workspace for organising study sessions and deadlines.',
    project_url: null,
    visibility: 'private',
    created_at: '2026-11-01T10:00:00Z',
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    title: 'Student Resource Library',
    description:
      'Example portfolio entry showing how a student might describe a resource discovery project.',
    project_url: null,
    visibility: 'private',
    created_at: '2026-11-02T10:00:00Z',
  },
]);
