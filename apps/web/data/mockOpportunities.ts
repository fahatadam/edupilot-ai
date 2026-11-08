import type { Opportunity } from '@/types/dashboard';

/** Fictional cards for design review. No application links, verification or real deadlines. */
export const mockOpportunities: Opportunity[] = [
  {
    id: 'demo-internship',
    title: 'Frontend Learning Internship',
    organisation: 'Example Technology Studio',
    category: 'Internship',
    description:
      'A fictional opportunity card illustrating how a future internship listing could show skills, location and eligibility. No vacancy or application is available.',
    location: 'Remote · Demonstration',
  },
  {
    id: 'demo-scholarship',
    title: 'Student Innovation Scholarship',
    organisation: 'Example Education Foundation',
    category: 'Scholarship',
    description:
      'An illustrative scholarship card for the future OpportunityHub. This is not a funded programme, verified listing or application invitation.',
    location: 'Nigeria · Demonstration',
  },
];
