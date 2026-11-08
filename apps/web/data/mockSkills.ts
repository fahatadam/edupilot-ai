import type { Skill } from '@/types/dashboard';

export const skillCategories = ['Technical', 'Digital', 'Research', 'Professional'] as const;
export const mockSkills: Skill[] = [
  {
    id: 'skill-python',
    name: 'Python',
    category: 'Technical',
    proficiency: 'Intermediate',
    progress: 68,
  },
  {
    id: 'skill-web',
    name: 'HTML & CSS',
    category: 'Technical',
    proficiency: 'Intermediate',
    progress: 76,
  },
  {
    id: 'skill-js',
    name: 'JavaScript',
    category: 'Technical',
    proficiency: 'Beginner',
    progress: 42,
  },
  {
    id: 'skill-git',
    name: 'Git & GitHub',
    category: 'Digital',
    proficiency: 'Intermediate',
    progress: 62,
  },
  { id: 'skill-figma', name: 'Figma', category: 'Digital', proficiency: 'Beginner', progress: 38 },
  {
    id: 'skill-review',
    name: 'Literature review',
    category: 'Research',
    proficiency: 'Beginner',
    progress: 45,
  },
  {
    id: 'skill-writing',
    name: 'Academic writing',
    category: 'Research',
    proficiency: 'Intermediate',
    progress: 58,
  },
  {
    id: 'skill-team',
    name: 'Teamwork',
    category: 'Professional',
    proficiency: 'Advanced',
    progress: 82,
  },
  {
    id: 'skill-speaking',
    name: 'Communication',
    category: 'Professional',
    proficiency: 'Intermediate',
    progress: 72,
  },
];
