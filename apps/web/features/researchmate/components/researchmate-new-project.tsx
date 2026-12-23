'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Save,
  Settings2,
  Target,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
  Textarea,
} from '@edupilot/ui';
import { Chip, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import {
  researchmateCitationStyles,
  researchmateFields,
  researchmateLevels,
  researchmateMethodologies,
} from '@/data/researchmate';
import {
  researchmateIdentifier,
  useResearchMate,
} from '@/features/researchmate/researchmate-context';
import { ResearchMateLayout } from '@/features/researchmate/components/researchmate-shell';
import type {
  CitationStyle,
  ResearchLevel,
  ResearchMethodology,
  ResearchProject,
} from '@/types/researchmate';

const steps = [
  { id: 1, title: 'Project information', icon: FileText },
  { id: 2, title: 'Research configuration', icon: Settings2 },
  { id: 3, title: 'Research goals', icon: Target },
  { id: 4, title: 'Review and create', icon: ClipboardCheck },
];

interface ProjectForm {
  title: string;
  topic: string;
  field: string;
  department: string;
  level: ResearchLevel;
  description: string;
  objectives: string;
  researchType: ResearchMethodology;
  methodology: string;
  scope: string;
  citationStyle: CitationStyle;
  language: string;
  mainQuestion: string;
  supportingQuestions: string;
  expectedOutcomes: string;
}

function initialForm(): ProjectForm {
  return {
    title: '',
    topic: '',
    field: researchmateFields[0] ?? 'Artificial Intelligence',
    department: '',
    level: 'Undergraduate',
    description: '',
    objectives: '',
    researchType: 'Qualitative',
    methodology: '',
    scope: '',
    citationStyle: 'APA 7th',
    language: 'English',
    mainQuestion: '',
    supportingQuestions: '',
    expectedOutcomes: '',
  };
}

function lines(value: string) {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function ResearchMateNewProject() {
  const router = useRouter();
  const { createProject } = useResearchMate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<ProjectForm>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState('');

  function update<K extends keyof ProjectForm>(key: K, value: ProjectForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function validate(targetStep = step) {
    const next: Record<string, string> = {};
    if (targetStep === 1) {
      if (!form.title.trim()) next.title = 'Enter a research title.';
      if (!form.topic.trim()) next.topic = 'Enter the research topic.';
      if (!form.field.trim()) next.field = 'Choose an academic field.';
      if (!form.department.trim()) next.department = 'Enter your department or school.';
      if (!form.description.trim()) next.description = 'Add a short research description.';
      if (!lines(form.objectives).length) next.objectives = 'Add at least one research objective.';
    }
    if (targetStep === 2) {
      if (!form.methodology.trim()) next.methodology = 'Describe the proposed methodology.';
      if (!form.scope.trim()) next.scope = 'Describe the research scope.';
    }
    if (targetStep === 3) {
      if (!form.mainQuestion.trim()) next.mainQuestion = 'Enter the main research question.';
      if (!form.expectedOutcomes.trim()) next.expectedOutcomes = 'Describe the expected outcomes.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goToStep(nextStep: number) {
    if (nextStep > step) {
      for (let current = step; current < nextStep; current += 1) {
        if (!validate(current)) return;
      }
    }
    setStep(nextStep);
    setNotice('');
  }

  function buildProject(status: ResearchProject['status']): ResearchProject {
    const objectives = lines(form.objectives);
    const supportingQuestions = lines(form.supportingQuestions);
    const now = new Date().toISOString();
    return {
      id: researchmateIdentifier('project'),
      title: form.title.trim(),
      topic: form.topic.trim(),
      field: form.field,
      department: form.department.trim(),
      level: form.level,
      description: form.description.trim(),
      objectives,
      researchType: form.researchType,
      methodology: form.methodology.trim(),
      scope: form.scope.trim(),
      citationStyle: form.citationStyle,
      language: form.language.trim() || 'English',
      mainQuestion: form.mainQuestion.trim(),
      supportingQuestions,
      expectedOutcomes: form.expectedOutcomes.trim(),
      status,
      progress: 0,
      updatedAt: now,
      nextMilestone: 'Define the literature search plan',
      literatureIds: [],
      researchQuestions: [
        {
          id: researchmateIdentifier('rq'),
          text: form.mainQuestion.trim(),
          kind: 'primary',
          completed: false,
        },
        ...supportingQuestions.map((question) => ({
          id: researchmateIdentifier('rq'),
          text: question,
          kind: 'secondary' as const,
          completed: false,
        })),
      ],
      notes: [],
      documents: [],
      methodologyDetails: {
        design: `${form.researchType} research design.`,
        approach: form.methodology.trim(),
        population: 'To be defined with your supervisor.',
        sampling: 'To be defined.',
        dataCollection: 'To be defined.',
        dataAnalysis: 'To be defined.',
      },
    };
  }

  function saveDraft() {
    if (!validate(1)) {
      setStep(1);
      return;
    }
    const project = createProject(buildProject('Draft'));
    setNotice(`Draft saved in this browser as "${project.title}". No server record was created.`);
  }

  function createConfirmed() {
    if (!validate(1) || !validate(2) || !validate(3)) return;
    const project = createProject(buildProject('Draft'));
    setConfirmOpen(false);
    router.push(`/dashboard/researchmate/projects/${project.id}`);
  }

  const completion = Math.round(((step - 1) / (steps.length - 1)) * 100);
  const summary = useMemo(
    () => [
      ['Title', form.title],
      ['Topic', form.topic],
      ['Academic field', form.field],
      ['Department', form.department],
      ['Academic level', form.level],
      ['Research type', form.researchType],
      ['Methodology', form.methodology],
      ['Scope', form.scope],
      ['Citation style', form.citationStyle],
      ['Language', form.language],
      ['Main research question', form.mainQuestion],
      ['Expected outcomes', form.expectedOutcomes],
    ],
    [form],
  );

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE Â· NEW PROJECT"
      title="Create a research project"
      description="Set up your research question, methodology and goals in a guided workflow. Everything stays in this browser as sample data until backend integration is connected."
      breadcrumb="New Project"
      actions={
        <Button variant="secondary" onClick={saveDraft}>
          <Save size={15} aria-hidden="true" />
          Save as draft
        </Button>
      }
    >
      <div className="rm-wizard-layout">
        <aside className="rm-wizard-steps" aria-label="Project creation steps">
          <div className="rm-wizard-progress">
            <span>
              Step {step} of {steps.length}
            </span>
            <div className="d-progress" aria-hidden="true">
              <span style={{ width: `${Math.max(12, completion)}%` }} />
            </div>
          </div>
          <ol>
            {steps.map((item) => {
              const active = item.id === step;
              const complete = item.id < step;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={
                      active ? 'rm-wizard-step-active' : complete ? 'rm-wizard-step-complete' : ''
                    }
                    aria-current={active ? 'step' : undefined}
                    onClick={() => goToStep(item.id)}
                  >
                    <span>
                      {complete ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <item.icon size={15} aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <small>Step {item.id}</small>
                      <strong>{item.title}</strong>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="rm-wizard-main">
          {notice && (
            <div className="rm-success-banner" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              {notice}
            </div>
          )}

          {step === 1 && (
            <Panel>
              <SectionHeader
                title="Project information"
                description="Give your project a clear academic identity and purpose."
              />
              <div className="rm-form-grid">
                <FormField label="Research title *" htmlFor="rm-title" error={errors.title}>
                  <Input
                    id="rm-title"
                    value={form.title}
                    aria-invalid={Boolean(errors.title)}
                    placeholder="e.g. Transparent Citation Cues in Student Research Tools"
                    onChange={(event) => update('title', event.target.value)}
                  />
                </FormField>
                <FormField label="Research topic *" htmlFor="rm-topic" error={errors.topic}>
                  <Input
                    id="rm-topic"
                    value={form.topic}
                    aria-invalid={Boolean(errors.topic)}
                    placeholder="The topic or problem area you are investigating"
                    onChange={(event) => update('topic', event.target.value)}
                  />
                </FormField>
                <FormField label="Academic field *" htmlFor="rm-field" error={errors.field}>
                  <Select
                    id="rm-field"
                    value={form.field}
                    aria-invalid={Boolean(errors.field)}
                    onChange={(event) => update('field', event.target.value)}
                  >
                    {researchmateFields.map((field) => (
                      <option key={field}>{field}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Department *" htmlFor="rm-department" error={errors.department}>
                  <Input
                    id="rm-department"
                    value={form.department}
                    aria-invalid={Boolean(errors.department)}
                    placeholder="e.g. Computer Science"
                    onChange={(event) => update('department', event.target.value)}
                  />
                </FormField>
                <FormField label="Academic level" htmlFor="rm-level">
                  <Select
                    id="rm-level"
                    value={form.level}
                    onChange={(event) => update('level', event.target.value as ResearchLevel)}
                  >
                    {researchmateLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField
                  label="Research description *"
                  htmlFor="rm-description"
                  error={errors.description}
                >
                  <Textarea
                    id="rm-description"
                    rows={4}
                    value={form.description}
                    aria-invalid={Boolean(errors.description)}
                    placeholder="Summarise the research problem and why it matters."
                    onChange={(event) => update('description', event.target.value)}
                  />
                </FormField>
                <FormField
                  label="Research objectives *"
                  htmlFor="rm-objectives"
                  error={errors.objectives}
                >
                  <Textarea
                    id="rm-objectives"
                    rows={4}
                    value={form.objectives}
                    aria-invalid={Boolean(errors.objectives)}
                    placeholder="Add one objective per line"
                    onChange={(event) => update('objectives', event.target.value)}
                  />
                </FormField>
              </div>
            </Panel>
          )}

          {step === 2 && (
            <Panel>
              <SectionHeader
                title="Research configuration"
                description="Define how the study will be approached and documented."
              />
              <div className="rm-form-grid">
                <FormField label="Research type" htmlFor="rm-type">
                  <Select
                    id="rm-type"
                    value={form.researchType}
                    onChange={(event) =>
                      update('researchType', event.target.value as ResearchMethodology)
                    }
                  >
                    {researchmateMethodologies.map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Preferred citation style" htmlFor="rm-style">
                  <Select
                    id="rm-style"
                    value={form.citationStyle}
                    onChange={(event) =>
                      update('citationStyle', event.target.value as CitationStyle)
                    }
                  >
                    {researchmateCitationStyles.map((style) => (
                      <option key={style}>{style}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField
                  label="Research methodology *"
                  htmlFor="rm-methodology"
                  error={errors.methodology}
                >
                  <Textarea
                    id="rm-methodology"
                    rows={4}
                    value={form.methodology}
                    aria-invalid={Boolean(errors.methodology)}
                    placeholder="Describe the design, data collection and analysis approach."
                    onChange={(event) => update('methodology', event.target.value)}
                  />
                </FormField>
                <FormField label="Research scope *" htmlFor="rm-scope" error={errors.scope}>
                  <Textarea
                    id="rm-scope"
                    rows={4}
                    value={form.scope}
                    aria-invalid={Boolean(errors.scope)}
                    placeholder="Describe the population, setting and boundaries."
                    onChange={(event) => update('scope', event.target.value)}
                  />
                </FormField>
                <FormField label="Research language" htmlFor="rm-language">
                  <Input
                    id="rm-language"
                    value={form.language}
                    onChange={(event) => update('language', event.target.value)}
                  />
                </FormField>
              </div>
            </Panel>
          )}

          {step === 3 && (
            <Panel>
              <SectionHeader
                title="Research goals"
                description="Capture the questions your project will answer and what you expect to produce."
              />
              <div className="rm-form-grid">
                <FormField
                  label="Main research question *"
                  htmlFor="rm-main-question"
                  error={errors.mainQuestion}
                >
                  <Textarea
                    id="rm-main-question"
                    rows={3}
                    value={form.mainQuestion}
                    aria-invalid={Boolean(errors.mainQuestion)}
                    placeholder="What is the central question your project addresses?"
                    onChange={(event) => update('mainQuestion', event.target.value)}
                  />
                </FormField>
                <FormField
                  label="Supporting research questions"
                  htmlFor="rm-supporting-questions"
                  optional
                >
                  <Textarea
                    id="rm-supporting-questions"
                    rows={4}
                    value={form.supportingQuestions}
                    placeholder="Add one supporting question per line"
                    onChange={(event) => update('supportingQuestions', event.target.value)}
                  />
                </FormField>
                <FormField
                  label="Expected outcomes *"
                  htmlFor="rm-outcomes"
                  error={errors.expectedOutcomes}
                >
                  <Textarea
                    id="rm-outcomes"
                    rows={4}
                    value={form.expectedOutcomes}
                    aria-invalid={Boolean(errors.expectedOutcomes)}
                    placeholder="Describe the outputs, contribution or recommendations you expect."
                    onChange={(event) => update('expectedOutcomes', event.target.value)}
                  />
                </FormField>
              </div>
            </Panel>
          )}

          {step === 4 && (
            <Panel>
              <SectionHeader
                title="Review and create"
                description="Check your sample project details before creating the local workspace."
              />
              <dl className="rm-review-list">
                {summary.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || 'Not provided'}</dd>
                  </div>
                ))}
                <div>
                  <dt>Objectives</dt>
                  <dd>
                    {lines(form.objectives).length ? (
                      <ul>
                        {lines(form.objectives).map((objective) => (
                          <li key={objective}>{objective}</li>
                        ))}
                      </ul>
                    ) : (
                      'Not provided'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Supporting questions</dt>
                  <dd>
                    {lines(form.supportingQuestions).length
                      ? lines(form.supportingQuestions).join(' ')
                      : 'Not provided'}
                  </dd>
                </div>
              </dl>
              <div className="rm-review-note">
                <Chip tone="amber">Sample project</Chip>
                <p>
                  Creating this project stores a fictional record in this browser. It is not saved
                  to EduPilot AI or shared with a supervisor.
                </p>
              </div>
            </Panel>
          )}

          <div className="rm-wizard-actions">
            <Button
              variant="secondary"
              disabled={step === 1}
              onClick={() => setStep((current) => Math.max(1, current - 1))}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Previous
            </Button>
            <div>
              <Button variant="ghost" onClick={saveDraft}>
                Save as draft
              </Button>
              {step < steps.length ? (
                <Button onClick={() => goToStep(step + 1)}>
                  Next step
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              ) : (
                <Button onClick={() => setConfirmOpen(true)}>
                  <Check size={15} aria-hidden="true" />
                  Create research project
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Create this sample research project?</DialogTitle>
          <DialogDescription>
            A local project workspace will be created in this browser. No backend record or AI
            generation occurs.
          </DialogDescription>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep editing
            </Button>
            <Button onClick={createConfirmed}>Create project</Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResearchMateLayout>
  );
}
