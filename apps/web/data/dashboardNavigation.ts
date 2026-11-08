import {
  LayoutDashboard,
  Activity,
  Sparkles,
  FlaskConical,
  ChartNoAxesCombined,
  PanelsTopLeft,
  GraduationCap,
  Compass,
  FolderKanban,
  BriefcaseBusiness,
  Telescope,
  UsersRound,
  Globe2,
  UserRound,
  Settings2,
  LifeBuoy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavigationItem {
  title: string;
  href: string;
  icon: LucideIcon;
  soon?: boolean;
}
export const navigationGroups: { title: string; items: NavigationItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { title: 'My Activity', href: '/dashboard/activity', icon: Activity },
    ],
  },
  {
    title: 'AI Academic Tools',
    items: [
      { title: 'EduTutor', href: '/dashboard/edututor', icon: Sparkles },
      {
        title: 'ResearchMate',
        href: '/dashboard/coming-soon/researchmate',
        icon: FlaskConical,
        soon: true,
      },
      {
        title: 'DataLab',
        href: '/dashboard/coming-soon/datalab',
        icon: ChartNoAxesCombined,
        soon: true,
      },
      {
        title: 'EduWorkspace',
        href: '/dashboard/coming-soon/eduworkspace',
        icon: PanelsTopLeft,
        soon: true,
      },
    ],
  },
  {
    title: 'Learning & Development',
    items: [
      { title: 'Learning Academy', href: '/dashboard/academy', icon: GraduationCap },
      { title: 'EduPilot Mentor', href: '/dashboard/mentor', icon: Compass },
    ],
  },
  {
    title: 'Career & Opportunities',
    items: [
      { title: 'My Portfolio', href: '/dashboard/portfolio', icon: FolderKanban },
      {
        title: 'CareerPilot',
        href: '/dashboard/coming-soon/careerpilot',
        icon: BriefcaseBusiness,
        soon: true,
      },
      {
        title: 'OpportunityHub',
        href: '/dashboard/coming-soon/opportunityhub',
        icon: Telescope,
        soon: true,
      },
      {
        title: 'EduTalent Network',
        href: '/dashboard/coming-soon/edutalent',
        icon: UsersRound,
        soon: true,
      },
    ],
  },
  {
    title: 'Community',
    items: [
      {
        title: 'Global Student Network',
        href: '/dashboard/coming-soon/global-network',
        icon: Globe2,
        soon: true,
      },
    ],
  },
  {
    title: 'Account',
    items: [
      { title: 'My Profile', href: '/dashboard/profile', icon: UserRound },
      { title: 'Settings', href: '/dashboard/settings', icon: Settings2 },
      { title: 'Help and Support', href: '/dashboard/support', icon: LifeBuoy },
    ],
  },
];
export const dashboardNavigation = navigationGroups.flatMap((group) => group.items);
export const legacyDashboardPaths: Record<string, string> = {
  '/edututor': '/dashboard/edututor',
  '/mentor': '/dashboard/mentor',
  '/academy': '/dashboard/academy',
  '/portfolio': '/dashboard/portfolio',
  '/profile': '/dashboard/profile',
  '/onboarding': '/dashboard/profile',
  '/settings': '/dashboard/settings',
};

export const futureModules = [
  {
    id: 'researchmate',
    title: 'ResearchMate',
    purpose: 'Turn curiosity into thoughtful research.',
    description:
      'A future workspace for research questions, literature organisation and evidence-based academic writing.',
    icon: FlaskConical,
    capabilities: [
      'Organise your reading',
      'Explore research questions',
      'Work with traceable sources',
    ],
  },
  {
    id: 'datalab',
    title: 'DataLab',
    purpose: 'Find meaning in your data.',
    description:
      'A planned workspace for exploring datasets, visualising findings and developing analytical confidence.',
    icon: ChartNoAxesCombined,
    capabilities: ['Explore datasets', 'Build clear visualisations', 'Explain your findings'],
  },
  {
    id: 'eduworkspace',
    title: 'EduWorkspace',
    purpose: 'A little more space for your ideas.',
    description:
      'A future academic workspace that brings your study materials, project notes and learning tasks together.',
    icon: PanelsTopLeft,
    capabilities: ['Organise study materials', 'Plan focused work', 'Connect your projects'],
  },
  {
    id: 'careerpilot',
    title: 'CareerPilot',
    purpose: 'Build a direction that feels like yours.',
    description:
      'A planned career exploration experience connecting your interests, practical skills and professional preparation.',
    icon: BriefcaseBusiness,
    capabilities: [
      'Explore career directions',
      'Prepare your professional story',
      'Plan your next steps',
    ],
  },
  {
    id: 'opportunityhub',
    title: 'OpportunityHub',
    purpose: 'Discover your next possibility.',
    description:
      'A future home for traceable educational and professional opportunities, with clear eligibility and official sources.',
    icon: Telescope,
    capabilities: ['Explore scholarships', 'Discover internships', 'Review official sources'],
  },
  {
    id: 'edutalent',
    title: 'EduTalent Network',
    purpose: 'Let your work open new doors.',
    description:
      'A planned space connecting student talent and explicitly shared portfolios with future professional opportunities.',
    icon: UsersRound,
    capabilities: [
      'Showcase selected work',
      'Choose what you share',
      'Build professional connections',
    ],
  },
  {
    id: 'global-network',
    title: 'Global Student Network',
    purpose: 'Learn beyond your campus.',
    description:
      'A future student community for exchanging ideas, finding collaborators and learning across institutions.',
    icon: Globe2,
    capabilities: [
      'Exchange learning ideas',
      'Find project collaborators',
      'Connect across campuses',
    ],
  },
];

export const legacyFutureModules: Record<string, string> = {
  researchmate: 'researchmate',
  datalab: 'datalab',
  workspace: 'eduworkspace',
  talent: 'edutalent',
  opportunities: 'opportunityhub',
  career: 'careerpilot',
  network: 'global-network',
};

export function canonicalDashboardPath(path: string): string {
  const legacy = legacyDashboardPaths[path];
  if (legacy) return legacy;
  const future = path.startsWith('/modules/')
    ? legacyFutureModules[path.slice('/modules/'.length)]
    : undefined;
  return future ? `/dashboard/coming-soon/${future}` : path;
}
