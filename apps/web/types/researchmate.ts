export type ResearchStatus = 'Draft' | 'In Progress' | 'Under Review' | 'Completed';
export type ResearchLevel = 'Undergraduate' | "Master's" | 'Postgraduate' | 'PhD';
export type ResearchMethodology = 'Qualitative' | 'Quantitative' | 'Mixed Methods';
export type CitationStyle = 'APA 7th' | 'MLA' | 'Harvard' | 'IEEE' | 'Chicago';
export type ReferenceType =
  | 'Journal article'
  | 'Book'
  | 'Book chapter'
  | 'Conference paper'
  | 'Website'
  | 'Thesis'
  | 'Report';
export type LiteratureAccess = 'Open access' | 'Institutional access' | 'Abstract only';

export interface ResearchQuestion {
  id: string;
  text: string;
  kind: 'primary' | 'secondary';
  completed: boolean;
}

export interface ResearchNote {
  id: string;
  title: string;
  body: string;
  category: 'Literature' | 'Methodology' | 'Observations' | 'To review';
  pinned: boolean;
  updatedAt: string;
}

export interface ResearchDocument {
  id: string;
  title: string;
  type: 'Draft' | 'Proposal' | 'Outline' | 'Reading notes';
  status: 'Draft' | 'In review' | 'Final';
  updatedAt: string;
}

export interface ResearchProject {
  id: string;
  title: string;
  topic: string;
  field: string;
  department: string;
  level: ResearchLevel;
  description: string;
  objectives: string[];
  researchType: ResearchMethodology;
  methodology: string;
  scope: string;
  citationStyle: CitationStyle;
  language: string;
  mainQuestion: string;
  supportingQuestions: string[];
  expectedOutcomes: string;
  status: ResearchStatus;
  progress: number;
  updatedAt: string;
  nextMilestone: string;
  literatureIds: string[];
  researchQuestions: ResearchQuestion[];
  notes: ResearchNote[];
  documents: ResearchDocument[];
  methodologyDetails: {
    design: string;
    approach: string;
    population: string;
    sampling: string;
    dataCollection: string;
    dataAnalysis: string;
  };
}

export interface LiteratureRecord {
  id: string;
  title: string;
  authors: string[];
  year: number;
  journal: string;
  abstract: string;
  doi: string | null;
  url: string | null;
  publicationType: 'Journal article' | 'Conference paper' | 'Book' | 'Report' | 'Preprint';
  field: string;
  keywords: string[];
  access: LiteratureAccess;
  isSample: true;
  relevanceNote: string;
}

export interface ReferenceRecord {
  id: string;
  type: ReferenceType;
  title: string;
  authors: string[];
  year: number;
  source: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  doi?: string;
  url?: string;
  accessed?: string;
  notes?: string;
  addedAt: string;
  isSample: true;
}

export interface ProposalSection {
  id: string;
  title: string;
  content: string;
  required: boolean;
  wordTarget: number;
}

export interface ProposalDraft {
  id: string;
  title: string;
  status: 'Draft' | 'In progress' | 'Completed';
  updatedAt: string;
  sections: ProposalSection[];
}

export interface ResearchActivity {
  id: string;
  type: 'Project' | 'Literature' | 'Citation' | 'Proposal' | 'Notes' | 'Search';
  title: string;
  detail: string;
  createdAt: string;
  href: string;
}
