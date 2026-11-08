import {
  BookOpen,
  Compass,
  GraduationCap,
  ScanText,
  ChartNoAxesCombined,
  PanelsTopLeft,
  UsersRound,
  Telescope,
  BriefcaseBusiness,
  Globe2,
  Building2,
} from 'lucide-react';
export const platformModules = [
  {
    id: 'edututor',
    name: 'EduTutor',
    icon: BookOpen,
    description:
      'Your personal AI academic tutor. Turn difficult concepts into understanding, one thoughtful question at a time.',
    status: 'MVP foundation',
    detail:
      'Concept explanations and private conversation history are supported when AI and storage are configured. Lecture uploads, document summaries, quizzes and flashcards are coming later.',
    features: [
      'Ask and explore academic questions',
      'Return to your private conversations',
      'Verify important information with trusted learning sources',
    ],
  },
  {
    id: 'mentor',
    name: 'EduPilot Mentor',
    icon: Compass,
    description:
      'A little clarity for your next big step. Personal academic and career guidance built around your background and ambitions.',
    status: 'MVP foundation',
    detail:
      'Private academic and career guidance conversations form the foundation. Dedicated career pathways, skills roadmaps, semester plans and project recommendation tools are planned.',
    features: [
      'Discuss your academic and career direction',
      'Connect your interests to practical next steps',
      'Guidance supports your judgement; it cannot guarantee outcomes',
    ],
  },
  {
    id: 'academy',
    name: 'Learning Academy',
    icon: GraduationCap,
    description:
      'Learn something useful. Build something meaningful. Practical skills that can move beyond the classroom.',
    status: 'Catalogue foundation',
    detail:
      'Published course discovery and enrolment are supported when the catalogue is configured. Structured lessons, exercises, assessments and completion tracking are coming soon.',
    features: [
      'Discover published practical-skills courses',
      'Choose a skill level and enrol',
      'Lesson delivery and project assessment are planned',
    ],
  },
  {
    id: 'researchmate',
    name: 'ResearchMate',
    icon: ScanText,
    description:
      'Give your curiosity a clear direction. A thoughtful workspace for research discovery and academic inquiry.',
    status: 'Coming soon',
    detail:
      'ResearchMate is planned for discovery, topic development, research questions, methodology and literature review workflows. It will need verified sources and careful citation handling.',
    features: [
      'Planned research discovery and topic exploration',
      'Planned methodology and literature review guidance',
      'No invented papers, citations, authors or findings',
    ],
  },
  {
    id: 'datalab',
    name: 'DataLab',
    icon: ChartNoAxesCombined,
    description:
      'Find the story in your data. Dataset exploration, cleaning, statistical analysis and clear visual reporting.',
    status: 'Coming soon',
    detail:
      'A planned academic analysis workspace for CSV and spreadsheet datasets, with bounded processing and validated results.',
    features: [
      'Dataset exploration and cleaning',
      'Statistical analysis and visualisation',
      'Reproducible reports and transparent methods',
    ],
  },
  {
    id: 'workspace',
    name: 'EduWorkspace',
    icon: PanelsTopLeft,
    description:
      'Space for the work that matters. Documents, spreadsheets, presentations and code, connected to your journey.',
    status: 'Coming soon',
    detail:
      'Document Studio, Spreadsheet Studio, Presentation Studio and Coding Studio are future tools. Code execution requires a separate, properly isolated sandbox.',
    features: [
      'Document and Spreadsheet Studios',
      'Presentation and Coding Studios',
      'Student code will not run in application processes',
    ],
  },
  {
    id: 'talent',
    name: 'EduTalent Network',
    icon: UsersRound,
    description:
      'Let your work open doors. Connect student talent with organisations and professional opportunities.',
    status: 'Coming soon',
    detail:
      'A planned talent network connecting explicitly shared skills and portfolios with organisations. No employer listings or placements are currently offered.',
    features: [
      'Opt-in talent discovery',
      'Portfolio-led professional connections',
      'Student-controlled visibility',
    ],
  },
  {
    id: 'opportunities',
    name: 'OpportunityHub',
    icon: Telescope,
    description:
      'Know what’s out there. Scholarships, internships, fellowships, grants, competitions and more.',
    status: 'Coming soon',
    detail:
      'Opportunity discovery is planned. Listings must be traceable to official sources, with eligibility and deadlines checked before publication.',
    features: [
      'Scholarships, internships and fellowships',
      'Grants, conferences and competitions',
      'Official sources and verified listing details',
    ],
  },
  {
    id: 'career',
    name: 'CareerPilot',
    icon: BriefcaseBusiness,
    description:
      'Show up prepared. Build your CV, shape your applications and practise for your professional future.',
    status: 'Coming soon',
    detail:
      'Future career preparation tools will support CV development, cover letters, interviews and skills-gap exploration. Employment is never guaranteed.',
    features: [
      'CV and cover letter development',
      'Interview preparation',
      'Career exploration and skills-gap guidance',
    ],
  },
  {
    id: 'network',
    name: 'Global Student Network',
    icon: Globe2,
    description:
      'Grow through connection. Meet students, researchers, mentors and communities with shared ambitions.',
    status: 'Coming soon',
    detail:
      'Academic communities, research collaboration, group projects and mentorship are planned with appropriate moderation and privacy controls.',
    features: [
      'Student and academic communities',
      'Research and project collaboration',
      'Mentorship and shared learning',
    ],
  },
  {
    id: 'institution',
    name: 'Institutional Dashboard',
    icon: Building2,
    description:
      'A clearer picture of student development. Approved resources and aggregate insights, with privacy built in.',
    status: 'Coming soon',
    detail:
      'Approved institutional insights and resources are planned. Administrators do not automatically gain access to private profiles, AI conversations or personal consultations.',
    features: [
      'Approved aggregated educational insights',
      'Student support resources',
      'No automatic access to private AI consultations',
    ],
  },
] as const;
