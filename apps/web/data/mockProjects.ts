import type { Portfolio, Project } from '@/types/dashboard';
import { mockSkills } from './mockSkills';
import { mockStudent } from './mockStudent';

export const mockProjects: Project[] = [
  {
    id: 'project-study',
    title: 'Campus Study Planner',
    description:
      'A demonstration project exploring a simple weekly planner for university students. Includes course lists, study tasks and a responsive calendar concept.',
    technologies: ['React', 'TypeScript', 'CSS'],
    githubUrl: '',
    liveUrl: '',
    image: '',
    accent: 'blue',
  },
  {
    id: 'project-data',
    title: 'Student Spending Explorer',
    description:
      'A fictional data visualisation project that explores a small sample budget dataset and explains its limitations.',
    technologies: ['Python', 'Pandas', 'Data visualisation'],
    githubUrl: '',
    liveUrl: '',
    image: '',
    accent: 'cyan',
  },
];

export const mockPortfolio: Portfolio = {
  fullName: 'Fahad Abdullahi',
  headline: 'Computer Science student · Aspiring software engineer',
  biography:
    'I enjoy turning complex ideas into useful, accessible software. I am exploring web development and artificial intelligence while building small projects that support student learning.',
  avatar: mockStudent.avatar,
  location: mockStudent.location,
  visibility: 'private',
  education: [
    {
      id: 'education-fud',
      institution: mockStudent.university,
      degree: mockStudent.programme,
      department: mockStudent.department,
      academicLevel: mockStudent.academicLevel,
      graduationYear: mockStudent.graduationYear,
    },
  ],
  skills: mockSkills,
  projects: mockProjects,
  certifications: [
    {
      id: 'certificate-demo',
      title: 'Introduction to Python — sample certificate',
      organisation: 'Example Learning Studio (fictional)',
      issueDate: '2026-09-15',
      credentialUrl: '',
    },
  ],
  experience: [],
  socialLinks: { linkedin: '', github: '', website: '' },
};
