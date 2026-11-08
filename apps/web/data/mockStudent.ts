import type { Student, AccountPreferences } from '@/types/dashboard';

export const mockStudent: Student = {
  id: 'demo-fahad',
  firstName: 'Fahad',
  middleName: '',
  lastName: 'Abdullahi',
  email: 'fahad@example.test',
  phone: '',
  country: 'Nigeria',
  avatar: '/illustrations/fahad.svg',
  location: 'Dutse, Nigeria',
  university: 'Federal University Dutse',
  faculty: 'Computing',
  department: 'Computer Science',
  programme: "Bachelor's Degree",
  academicLevel: '300 Level',
  admissionYear: 2023,
  graduationYear: 2027,
  interests: ['Artificial Intelligence', 'Software Engineering', 'Web Development'],
  ambitions: 'Build useful software that makes education more accessible.',
  goals: [
    'Learn practical technical skills',
    'Build real-world projects',
    'Prepare for internships',
  ],
  learningStyle: 'Practical projects',
};

export const interestOptions = [
  'Artificial Intelligence',
  'Software Engineering',
  'Web Development',
  'Mobile App Development',
  'Data Science',
  'Cybersecurity',
  'Cloud Computing',
  'Blockchain and Web3',
  'UI/UX Design',
  'Business and Entrepreneurship',
  'Research and Innovation',
  'Digital Marketing',
];
export const goalOptions = [
  'Improve academic performance',
  'Understand difficult subjects',
  'Conduct better research',
  'Learn practical technical skills',
  'Build real-world projects',
  'Prepare for internships',
  'Build a professional portfolio',
  'Prepare for employment',
  'Discover scholarships and opportunities',
  'Develop a career roadmap',
];
export const learningStyles = [
  'Reading and written explanations',
  'Video lessons',
  'Practical projects',
  'Interactive exercises',
  'A combination of learning methods',
];
export const mockPreferences: AccountPreferences = {
  displayName: 'Fahad',
  language: 'English',
  timeZone: 'Africa/Lagos',
  dateFormat: 'long',
  theme: 'light',
  notifications: { learning: true, mentor: true, courses: true, product: false },
  discoverable: false,
};
