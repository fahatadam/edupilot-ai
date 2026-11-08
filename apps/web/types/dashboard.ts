/** Frontend demonstration models. These are independent of service/database contracts. */
export type SkillCategory = 'Technical' | 'Digital' | 'Research' | 'Professional';
export type Proficiency = 'Beginner' | 'Intermediate' | 'Advanced';
export type Visibility = 'private' | 'public';
export type ThemePreference = 'light' | 'dark' | 'system';
export type Agent = 'edututor' | 'mentor';

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: Proficiency;
  progress: number;
}

export interface Student {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  avatar: string;
  location: string;
  university: string;
  faculty: string;
  department: string;
  programme: string;
  academicLevel: string;
  admissionYear: number;
  graduationYear: number;
  interests: string[];
  ambitions: string;
  goals: string[];
  learningStyle: string;
}

export interface Lesson {
  id: string;
  title: string;
  duration: string;
  type: 'Reading' | 'Workshop' | 'Video preview';
  introduction: string;
  sections: { heading: string; body: string }[];
  exercise: string;
  code?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  instructor: string;
  instructorBio: string;
  duration: string;
  difficulty: Proficiency;
  sampleRating: number;
  accent: 'blue' | 'cyan' | 'violet' | 'amber' | 'green' | 'navy';
  symbol: 'code' | 'brain' | 'chart' | 'shield' | 'design' | 'cloud' | 'research' | 'career';
  featured: boolean;
  objectives: string[];
  lessons: Lesson[];
}

export interface Enrollment {
  courseId: string;
  completedLessonIds: string[];
  lastAccessed: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  liveUrl: string;
  image: string;
  accent: Course['accent'];
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  department: string;
  academicLevel: string;
  graduationYear: number;
}

export interface Certification {
  id: string;
  title: string;
  organisation: string;
  issueDate: string;
  credentialUrl: string;
}

export interface Experience {
  id: string;
  position: string;
  organisation: string;
  description: string;
  startDate: string;
  endDate: string;
}

export interface Portfolio {
  fullName: string;
  headline: string;
  biography: string;
  avatar: string;
  location: string;
  visibility: Visibility;
  education: Education[];
  skills: Skill[];
  projects: Project[];
  certifications: Certification[];
  experience: Experience[];
  socialLinks: { linkedin: string; github: string; website: string };
}

export type ActivityCategory = 'Learning' | 'AI Assistance' | 'Projects' | 'Profile Updates';
export interface Activity {
  id: string;
  title: string;
  description: string;
  category: ActivityCategory;
  createdAt: string;
  href: string;
}

export type NotificationCategory = 'Learning' | 'Mentor' | 'Portfolio' | 'Platform';
export interface StudentNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  createdAt: string;
  href: string;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  description: string;
  action: string;
  href: string;
  completed: boolean;
}

export interface Opportunity {
  id: string;
  title: string;
  organisation: string;
  category: string;
  description: string;
  location: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  attachmentNames?: string[];
  code?: string;
  reference?: { title: string; url: string };
}

export interface Conversation {
  id: string;
  agent: Agent;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AccountPreferences {
  displayName: string;
  language: 'English' | 'Hausa' | 'French';
  timeZone: string;
  dateFormat: 'long' | 'day-first' | 'month-first';
  theme: ThemePreference;
  notifications: { learning: boolean; mentor: boolean; courses: boolean; product: boolean };
  discoverable: boolean;
}

export interface DashboardState {
  student: Student;
  portfolio: Portfolio;
  enrollments: Enrollment[];
  activities: Activity[];
  notifications: StudentNotification[];
  roadmap: RoadmapMilestone[];
  conversations: Conversation[];
  notes: Record<string, string>;
  preferences: AccountPreferences;
}
