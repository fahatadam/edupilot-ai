import type {
  LiteratureRecord,
  ProposalDraft,
  ReferenceRecord,
  ResearchActivity,
  ResearchProject,
} from '@/types/researchmate';

export const researchmateLiterature: LiteratureRecord[] = [
  {
    id: 'lit-01',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive Academic Tasks',
    authors: ['A. Okafor', 'M. Chen'],
    year: 2024,
    journal: 'Sample Journal of Learning Technologies',
    abstract:
      'A demonstration record exploring how retrieval grounding affects citation quality in educational assistants. This is sample content for interface testing only.',
    doi: null,
    url: null,
    publicationType: 'Journal article',
    field: 'Artificial Intelligence',
    keywords: ['retrieval', 'grounding', 'education'],
    access: 'Open access',
    isSample: true,
    relevanceNote:
      'Sample record for literature workflow testing; not verified publication metadata.',
  },
  {
    id: 'lit-02',
    title: 'Designing Transparent Study Assistants for University Students',
    authors: ['L. Ibrahim', 'R. Patel'],
    year: 2023,
    journal: 'Sample Review of Educational Computing',
    abstract:
      'A fictional sample abstract about transparency, uncertainty disclosure and student trust in academic AI tools.',
    doi: null,
    url: null,
    publicationType: 'Journal article',
    field: 'Education Technology',
    keywords: ['transparency', 'student trust', 'learning'],
    access: 'Institutional access',
    isSample: true,
    relevanceNote: 'Sample record for relevance scoring and filtering demonstrations.',
  },
  {
    id: 'lit-03',
    title: 'A Practical Guide to Mixed-Methods Research in Computing Education',
    authors: ['S. Adeyemi'],
    year: 2022,
    journal: 'Sample Press',
    abstract:
      'Demo book record covering research design, sampling and interpretation for computing education projects.',
    doi: null,
    url: null,
    publicationType: 'Book',
    field: 'Research Methods',
    keywords: ['mixed methods', 'computing education', 'methodology'],
    access: 'Abstract only',
    isSample: true,
    relevanceNote: 'Sample record for methodology references and citation formatting tests.',
  },
  {
    id: 'lit-04',
    title: 'Benchmarking Citation Integrity in AI-Assisted Writing',
    authors: ['N. Gomez', 'K. Thompson'],
    year: 2025,
    journal: 'Sample Conference on Responsible AI',
    abstract:
      'A demonstration conference abstract about citation verification, source traceability and avoiding fabricated references.',
    doi: null,
    url: null,
    publicationType: 'Conference paper',
    field: 'Responsible AI',
    keywords: ['citation integrity', 'verification', 'AI writing'],
    access: 'Open access',
    isSample: true,
    relevanceNote: 'Sample record for conference-paper display and citation export.',
  },
  {
    id: 'lit-05',
    title: 'Supporting Literature Review Planning with Structured Research Notes',
    authors: ['T. Bello', 'E. Martins'],
    year: 2023,
    journal: 'Sample Working Paper Series',
    abstract:
      'A sample preprint abstract describing structured note-taking and evidence organisation for literature reviews.',
    doi: null,
    url: null,
    publicationType: 'Preprint',
    field: 'Research Methods',
    keywords: ['literature review', 'note taking', 'organisation'],
    access: 'Open access',
    isSample: true,
    relevanceNote: 'Sample record for filters and saved literature workflows.',
  },
  {
    id: 'lit-06',
    title: 'Evaluating Uncertainty Communication in Academic AI Tutors',
    authors: ['C. Mensah', 'J. Rivera'],
    year: 2024,
    journal: 'Sample Education Research Reports',
    abstract:
      'A sample report abstract about explaining assumptions, limitations and uncertain answers to students.',
    doi: null,
    url: null,
    publicationType: 'Report',
    field: 'Education Technology',
    keywords: ['uncertainty', 'tutoring', 'academic integrity'],
    access: 'Institutional access',
    isSample: true,
    relevanceNote: 'Sample report record for uncertainty and reading-note workflows.',
  },
];

export const researchmateReferences: ReferenceRecord[] = [
  {
    id: 'ref-01',
    type: 'Journal article',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive Academic Tasks',
    authors: ['Okafor, A.', 'Chen, M.'],
    year: 2024,
    source: 'Sample Journal of Learning Technologies',
    volume: '12',
    issue: '2',
    pages: '45-67',
    addedAt: '2026-11-20T09:15:00Z',
    notes:
      'Sample reference only. No verified DOI is included. Replace with verified metadata before submission.',
    isSample: true,
  },
  {
    id: 'ref-02',
    type: 'Book',
    title: 'A Practical Guide to Mixed-Methods Research in Computing Education',
    authors: ['Adeyemi, S.'],
    year: 2022,
    source: 'Sample Press',
    publisher: 'Sample Press',
    addedAt: '2026-11-18T13:40:00Z',
    notes: 'Sample book reference for interface demonstrations.',
    isSample: true,
  },
  {
    id: 'ref-03',
    type: 'Conference paper',
    title: 'Benchmarking Citation Integrity in AI-Assisted Writing',
    authors: ['Gomez, N.', 'Thompson, K.'],
    year: 2025,
    source: 'Proceedings of the Sample Conference on Responsible AI',
    pages: '101-112',
    addedAt: '2026-11-15T16:05:00Z',
    notes: 'Sample conference reference.',
    isSample: true,
  },
];

const baseProposalSections = [
  ['background', 'Background of the study', 220],
  ['problem', 'Statement of the problem', 180],
  ['objectives', 'Research objectives', 140],
  ['questions', 'Research questions', 140],
  ['hypotheses', 'Research hypotheses', 100],
  ['significance', 'Significance of the study', 150],
  ['scope', 'Scope and limitations', 150],
  ['methodology', 'Research methodology', 260],
  ['outcomes', 'Expected outcomes', 140],
  ['references', 'References', 80],
] as const;

function proposalSections() {
  return baseProposalSections.map(([id, title, wordTarget]) => ({
    id,
    title,
    required: id !== 'hypotheses',
    wordTarget,
    content: '',
  }));
}

export const researchmateProposals: ProposalDraft[] = [
  {
    id: 'proposal-01',
    title: 'Responsible AI Reading Support for Undergraduate Researchers',
    status: 'In progress',
    updatedAt: '2026-11-21T10:30:00Z',
    sections: [
      {
        id: 'background',
        title: 'Background of the study',
        required: true,
        wordTarget: 220,
        content:
          'University students increasingly use AI writing tools while developing literature reviews. This sample draft explores how transparent research support can improve source organisation without replacing critical reading. This is demonstration content and not a completed academic submission.',
      },
      {
        id: 'problem',
        title: 'Statement of the problem',
        required: true,
        wordTarget: 180,
        content:
          'Students may struggle to track where claims originate when working across notes, papers and drafts. The sample problem framing focuses on traceability and uncertainty disclosure.',
      },
      {
        id: 'objectives',
        title: 'Research objectives',
        required: true,
        wordTarget: 140,
        content:
          'To examine how structured research notes affect source traceability; to identify interface cues that help students distinguish verified sources from AI suggestions.',
      },
      {
        id: 'questions',
        title: 'Research questions',
        required: true,
        wordTarget: 140,
        content:
          'How do students organise evidence while drafting a literature review? Which workflow cues improve awareness of unsupported claims?',
      },
      {
        id: 'hypotheses',
        title: 'Research hypotheses',
        required: false,
        wordTarget: 100,
        content: '',
      },
      {
        id: 'significance',
        title: 'Significance of the study',
        required: true,
        wordTarget: 150,
        content:
          'The sample study would inform academic integrity guidance and the design of transparent research tools.',
      },
      {
        id: 'scope',
        title: 'Scope and limitations',
        required: true,
        wordTarget: 150,
        content:
          'The demonstration focuses on undergraduate research projects in one faculty and does not evaluate long-term learning outcomes.',
      },
      {
        id: 'methodology',
        title: 'Research methodology',
        required: true,
        wordTarget: 260,
        content:
          'This sample proposal uses a mixed-methods design combining a small workflow observation with a structured survey. No data has been collected for this demonstration.',
      },
      {
        id: 'outcomes',
        title: 'Expected outcomes',
        required: true,
        wordTarget: 140,
        content:
          'Expected outputs include design recommendations, an evidence-tracking checklist and a small evaluation rubric.',
      },
      {
        id: 'references',
        title: 'References',
        required: true,
        wordTarget: 80,
        content:
          'Sample reference records only. Verify all metadata before use in a real proposal.',
      },
    ],
  },
];

export const researchmateProjects: ResearchProject[] = [
  {
    id: 'project-01',
    title: 'Responsible AI Reading Support for Undergraduate Researchers',
    topic: 'AI-assisted literature review workflows and source traceability',
    field: 'Education Technology',
    department: 'Computer Science',
    level: 'Undergraduate',
    description:
      'A sample research project exploring how students organise sources, notes and draft evidence while preparing a literature review.',
    objectives: [
      'Map how students currently organise literature notes.',
      'Identify interface cues that support source traceability.',
      'Propose a small rubric for evaluating research support tools.',
    ],
    researchType: 'Mixed Methods',
    methodology: 'Exploratory mixed-methods study with survey and workflow interviews.',
    scope: 'Undergraduate students completing a final-year research project in one faculty.',
    citationStyle: 'APA 7th',
    language: 'English',
    mainQuestion:
      'How can research software help students maintain traceability between sources and written claims?',
    supportingQuestions: [
      'How do students currently record reading notes?',
      'Which interface cues reduce confusion between verified and suggested sources?',
    ],
    expectedOutcomes:
      'A research workflow checklist and a set of design recommendations for transparent academic tools.',
    status: 'In Progress',
    progress: 48,
    updatedAt: '2026-11-22T08:25:00Z',
    nextMilestone: 'Complete literature matrix by Friday',
    literatureIds: ['lit-01', 'lit-02', 'lit-05'],
    researchQuestions: [
      {
        id: 'rq-01',
        text: 'How can research software help students maintain source traceability?',
        kind: 'primary',
        completed: false,
      },
      {
        id: 'rq-02',
        text: 'How do students currently record reading notes?',
        kind: 'secondary',
        completed: true,
      },
      {
        id: 'rq-03',
        text: 'Which interface cues reduce confusion between verified and suggested sources?',
        kind: 'secondary',
        completed: false,
      },
    ],
    notes: [
      {
        id: 'note-01',
        title: 'Key concepts from reading',
        body: 'Track the difference between a source record and an interpretation. Record page numbers and uncertainty in a separate field.',
        category: 'Literature',
        pinned: true,
        updatedAt: '2026-11-21T11:20:00Z',
      },
      {
        id: 'note-02',
        title: 'Interview question ideas',
        body: 'Ask participants to describe the last paper they read and how they would find it again. Avoid leading questions.',
        category: 'Methodology',
        pinned: false,
        updatedAt: '2026-11-19T15:10:00Z',
      },
    ],
    documents: [
      {
        id: 'doc-01',
        title: 'Chapter One - Introduction',
        type: 'Draft',
        status: 'Draft',
        updatedAt: '2026-11-22T08:20:00Z',
      },
      {
        id: 'doc-02',
        title: 'Literature matrix',
        type: 'Outline',
        status: 'In review',
        updatedAt: '2026-11-20T12:30:00Z',
      },
    ],
    methodologyDetails: {
      design: 'Exploratory mixed-methods design with a sequential explanatory emphasis.',
      approach: 'Survey followed by a small number of workflow interviews.',
      population: 'Final-year undergraduate students completing a supervised research project.',
      sampling: 'Purposive sample from one faculty; sample size to be agreed with supervisor.',
      dataCollection: 'Short survey and semi-structured interview guide.',
      dataAnalysis: 'Descriptive survey summaries and thematic analysis of interview notes.',
    },
  },
  {
    id: 'project-02',
    title: 'Student Perceptions of AI Feedback in Formative Assessment',
    topic: 'AI feedback, formative assessment and student agency',
    field: 'Education',
    department: 'Educational Foundations',
    level: "Master's",
    description:
      'A sample project investigating how students interpret automated feedback when preparing for assessments.',
    objectives: [
      'Describe how students use automated feedback.',
      'Identify when feedback feels useful or confusing.',
    ],
    researchType: 'Qualitative',
    methodology: 'Semi-structured interviews and thematic analysis.',
    scope: 'Postgraduate students in one school of education.',
    citationStyle: 'Harvard',
    language: 'English',
    mainQuestion: 'How do students interpret and act on AI-generated formative feedback?',
    supportingQuestions: ['What makes feedback feel trustworthy?'],
    expectedOutcomes: 'A thematic account of student feedback literacy.',
    status: 'Under Review',
    progress: 72,
    updatedAt: '2026-11-17T17:45:00Z',
    nextMilestone: 'Review coding notes with supervisor',
    literatureIds: ['lit-02', 'lit-06'],
    researchQuestions: [
      {
        id: 'rq-04',
        text: 'How do students interpret and act on AI-generated formative feedback?',
        kind: 'primary',
        completed: true,
      },
      {
        id: 'rq-05',
        text: 'What makes feedback feel trustworthy?',
        kind: 'secondary',
        completed: false,
      },
    ],
    notes: [
      {
        id: 'note-03',
        title: 'Ethics reminder',
        body: 'Use fictional participant notes only. Do not include real student messages or identifiable assessment files in this workspace.',
        category: 'To review',
        pinned: true,
        updatedAt: '2026-11-16T09:00:00Z',
      },
    ],
    documents: [
      {
        id: 'doc-03',
        title: 'Methods chapter',
        type: 'Draft',
        status: 'In review',
        updatedAt: '2026-11-17T17:40:00Z',
      },
    ],
    methodologyDetails: {
      design: 'Qualitative interview study.',
      approach: 'Interpretive thematic analysis.',
      population: 'Postgraduate students who received automated formative feedback.',
      sampling: 'Purposive sampling with maximum variation in subject area.',
      dataCollection: 'Semi-structured interviews.',
      dataAnalysis: 'Reflexive thematic analysis with an audit trail.',
    },
  },
  {
    id: 'project-03',
    title: 'Visualising Energy Use in Small Campus Laboratories',
    topic: 'Campus sustainability data and visual communication',
    field: 'Environmental Science',
    department: 'Environmental Science',
    level: 'Undergraduate',
    description:
      'A sample quantitative project exploring how simple visualisations communicate laboratory energy patterns.',
    objectives: [
      'Summarise sample laboratory energy measurements.',
      'Compare chart formats for non-specialist readers.',
    ],
    researchType: 'Quantitative',
    methodology: 'Descriptive quantitative analysis of sample measurements.',
    scope: 'Three teaching laboratories over one sample semester.',
    citationStyle: 'IEEE',
    language: 'English',
    mainQuestion:
      'Which visualisation format best communicates variation in laboratory energy use?',
    supportingQuestions: ['How do students interpret grouped bar and line charts?'],
    expectedOutcomes: 'A set of visualisation guidelines for campus reporting.',
    status: 'Completed',
    progress: 100,
    updatedAt: '2026-10-28T14:00:00Z',
    nextMilestone: 'Completed - archive or export',
    literatureIds: ['lit-04'],
    researchQuestions: [
      {
        id: 'rq-06',
        text: 'Which visualisation format best communicates variation in laboratory energy use?',
        kind: 'primary',
        completed: true,
      },
    ],
    notes: [],
    documents: [
      {
        id: 'doc-04',
        title: 'Final report outline',
        type: 'Outline',
        status: 'Final',
        updatedAt: '2026-10-28T13:50:00Z',
      },
    ],
    methodologyDetails: {
      design: 'Descriptive quantitative study.',
      approach: 'Summary statistics and small comparative chart evaluation.',
      population: 'Sample measurements from three teaching laboratories.',
      sampling: 'Convenience sample of demonstration measurements.',
      dataCollection: 'Existing sample meter readings.',
      dataAnalysis: 'Descriptive statistics and visual comparison.',
    },
  },
];

export const researchmateActivity: ResearchActivity[] = [
  {
    id: 'act-01',
    type: 'Project',
    title: 'Updated project outline',
    detail: 'Added a milestone for the literature matrix in Responsible AI Reading Support.',
    createdAt: '2026-11-22T08:25:00Z',
    href: '/dashboard/researchmate/projects/project-01',
  },
  {
    id: 'act-02',
    type: 'Literature',
    title: 'Saved a sample literature record',
    detail: 'Supporting Literature Review Planning with Structured Research Notes.',
    createdAt: '2026-11-21T14:10:00Z',
    href: '/dashboard/researchmate/literature',
  },
  {
    id: 'act-03',
    type: 'Proposal',
    title: 'Edited a proposal section',
    detail: 'Expanded the sample methodology section.',
    createdAt: '2026-11-21T10:30:00Z',
    href: '/dashboard/researchmate/proposal',
  },
  {
    id: 'act-04',
    type: 'Citation',
    title: 'Added a reference',
    detail: 'Added a sample conference paper to the citation library.',
    createdAt: '2026-11-15T16:05:00Z',
    href: '/dashboard/researchmate/citations',
  },
  {
    id: 'act-05',
    type: 'Notes',
    title: 'Pinned a research note',
    detail: 'Key concepts from reading.',
    createdAt: '2026-11-21T11:20:00Z',
    href: '/dashboard/researchmate/projects/project-01',
  },
  {
    id: 'act-06',
    type: 'Search',
    title: 'Searched sample literature',
    detail: 'Query: retrieval grounded research support.',
    createdAt: '2026-11-14T09:30:00Z',
    href: '/dashboard/researchmate/literature',
  },
];

export const researchmateFields = [
  'Artificial Intelligence',
  'Computer Science',
  'Education Technology',
  'Education',
  'Environmental Science',
  'Engineering',
  'Social Sciences',
  'Health Sciences',
  'Business and Management',
  'Research Methods',
];

export const researchmateCitationStyles = ['APA 7th', 'MLA', 'Harvard', 'IEEE', 'Chicago'] as const;
export const researchmateLevels = ['Undergraduate', "Master's", 'Postgraduate', 'PhD'] as const;
export const researchmateMethodologies = ['Qualitative', 'Quantitative', 'Mixed Methods'] as const;

export { proposalSections };
