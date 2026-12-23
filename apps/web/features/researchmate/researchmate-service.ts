import type {
  CitationStyle,
  LiteratureRecord,
  ProposalDraft,
  ReferenceRecord,
  ResearchProject,
} from '@/types/researchmate';

export const RESEARCHMATE_ENDPOINTS = {
  projects: '/v1/researchmate/projects',
  project: (id: string) => `/v1/researchmate/projects/${encodeURIComponent(id)}`,
  literature: '/v1/researchmate/literature',
  literatureSearch: '/v1/researchmate/literature/search',
  references: '/v1/researchmate/references',
  reference: (id: string) => `/v1/researchmate/references/${encodeURIComponent(id)}`,
  proposals: '/v1/researchmate/proposals',
  proposal: (id: string) => `/v1/researchmate/proposals/${encodeURIComponent(id)}`,
  bibliography: (style: CitationStyle) =>
    `/v1/researchmate/references/bibliography?style=${encodeURIComponent(style)}`,
} as const;

export interface ResearchMateProjectInput {
  title: string;
  topic: string;
  field: string;
  department: string;
  level: ResearchProject['level'];
  description: string;
  objectives: string[];
  researchType: ResearchProject['researchType'];
  methodology: string;
  scope: string;
  citationStyle: CitationStyle;
  language: string;
  mainQuestion: string;
  supportingQuestions: string[];
  expectedOutcomes: string;
}

/**
 * Future NestJS transport boundary for ResearchMate.
 *
 * The current preview implementation stores fictional sample data in
 * ResearchMateProvider/localStorage. A connected implementation can satisfy
 * this interface through the existing authenticated session gateway without
 * changing ResearchMate presentation components.
 */
export interface ResearchMateService {
  listProjects(): Promise<ResearchProject[]>;
  createProject(input: ResearchMateProjectInput): Promise<ResearchProject>;
  updateProject(project: ResearchProject): Promise<ResearchProject>;
  deleteProject(id: string): Promise<void>;
  searchLiterature(query: string): Promise<LiteratureRecord[]>;
  listReferences(): Promise<ReferenceRecord[]>;
  createReference(reference: Omit<ReferenceRecord, 'id' | 'addedAt'>): Promise<ReferenceRecord>;
  updateReference(reference: ReferenceRecord): Promise<ReferenceRecord>;
  deleteReference(id: string): Promise<void>;
  listProposals(): Promise<ProposalDraft[]>;
  saveProposal(proposal: ProposalDraft): Promise<ProposalDraft>;
}
