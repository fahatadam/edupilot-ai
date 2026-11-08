import type { RoadmapMilestone } from '@/types/dashboard';

export const mockRoadmap: RoadmapMilestone[] = [
  {
    id: 'strengths',
    title: 'Understand Your Strengths',
    description: 'Reflect on subjects, projects and activities you enjoy.',
    action: 'Review your interests',
    href: '/dashboard/profile',
    completed: true,
  },
  {
    id: 'interests',
    title: 'Identify Career Interests',
    description: 'Explore directions connected to your degree and curiosity.',
    action: 'Explore career paths',
    href: '/dashboard/mentor?view=careers',
    completed: true,
  },
  {
    id: 'skills',
    title: 'Develop Relevant Skills',
    description: 'Build confidence with Python, web development and practical problem solving.',
    action: 'Continue your Python course',
    href: '/dashboard/academy/courses/python-foundations',
    completed: false,
  },
  {
    id: 'projects',
    title: 'Complete Practical Projects',
    description: 'Apply your learning to a focused project with a clear purpose.',
    action: 'Plan a portfolio project',
    href: '/dashboard/portfolio',
    completed: false,
  },
  {
    id: 'portfolio',
    title: 'Build Your Portfolio',
    description: 'Explain your work, skills and learning with honest evidence.',
    action: 'Refine your portfolio',
    href: '/dashboard/portfolio',
    completed: false,
  },
  {
    id: 'opportunities',
    title: 'Prepare for Opportunities',
    description: 'Practise your introduction and identify what you want to learn next.',
    action: 'Explore professional learning',
    href: '/dashboard/academy/courses/career-story',
    completed: false,
  },
];

export const careerPaths = [
  {
    title: 'Software Engineer',
    description: 'Design and build reliable applications that solve practical problems.',
    skills: ['Programming', 'Git', 'Problem solving'],
    direction: 'Build a small web application and document your decisions.',
    courseId: 'web-foundations',
  },
  {
    title: 'Data Analyst',
    description: 'Ask useful questions and communicate what data can tell you.',
    skills: ['Python', 'Statistics', 'Communication'],
    direction: 'Explore a small dataset and explain the limits of your findings.',
    courseId: 'data-storytelling',
  },
  {
    title: 'Product Designer',
    description: 'Understand user needs and shape thoughtful digital experiences.',
    skills: ['Figma', 'Research', 'Accessibility'],
    direction: 'Map a student journey and prototype a focused mobile experience.',
    courseId: 'ux-foundations',
  },
];
