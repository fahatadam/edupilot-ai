'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  proposalSections as buildProposalSections,
  researchmateActivity,
  researchmateLiterature,
  researchmateProjects,
  researchmateProposals,
  researchmateReferences,
} from '@/data/researchmate';
import type {
  LiteratureRecord,
  ProposalDraft,
  ReferenceRecord,
  ResearchActivity,
  ResearchNote,
  ResearchProject,
  ResearchQuestion,
} from '@/types/researchmate';

const STORAGE_KEY = 'edupilot.researchmate.sample.v1';

export interface ResearchMateState {
  projects: ResearchProject[];
  literature: LiteratureRecord[];
  savedLiteratureIds: string[];
  references: ReferenceRecord[];
  proposals: ProposalDraft[];
  activity: ResearchActivity[];
  searches: string[];
}

interface ResearchMateWorkspace {
  ready: boolean;
  state: ResearchMateState;
  createProject: (input: ResearchProject) => ResearchProject;
  updateProject: (project: ResearchProject) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => ResearchProject | null;
  archiveProject: (id: string) => void;
  restoreProject: (id: string) => void;
  addQuestion: (projectId: string, question: ResearchQuestion) => void;
  updateQuestion: (projectId: string, question: ResearchQuestion) => void;
  deleteQuestion: (projectId: string, questionId: string) => void;
  addNote: (projectId: string, note: ResearchNote) => void;
  updateNote: (projectId: string, note: ResearchNote) => void;
  deleteNote: (projectId: string, noteId: string) => void;
  toggleSavedLiterature: (id: string) => void;
  addLiteratureToProject: (literatureId: string, projectId: string) => void;
  removeLiteratureFromProject: (literatureId: string, projectId: string) => void;
  addReference: (reference: ReferenceRecord) => void;
  updateReference: (reference: ReferenceRecord) => void;
  deleteReference: (id: string) => void;
  saveProposal: (proposal: ProposalDraft) => void;
  createProposal: (title: string) => ProposalDraft;
  recordSearch: (query: string) => void;
  addActivity: (activity: Omit<ResearchActivity, 'id' | 'createdAt'>) => void;
  clearHistory: () => void;
  resetSample: () => void;
}

function initialSampleState(): ResearchMateState {
  return {
    projects: structuredClone(researchmateProjects),
    literature: structuredClone(researchmateLiterature),
    savedLiteratureIds: ['lit-01', 'lit-02', 'lit-05'],
    references: structuredClone(researchmateReferences),
    proposals: structuredClone(researchmateProposals),
    activity: structuredClone(researchmateActivity),
    searches: ['retrieval grounded research support', 'mixed methods computing education'],
  };
}

const ResearchMateContext = createContext<ResearchMateWorkspace | null>(null);

function identifier(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

export function ResearchMateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ResearchMateState>(() => initialSampleState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ResearchMateState>;
        if (Array.isArray(parsed.projects) && Array.isArray(parsed.references)) {
          setState((current) => ({ ...current, ...parsed }));
        }
      }
    } catch {
      // Local sample persistence is best-effort only; never block the workspace.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage may be unavailable in private browsing; the in-memory state remains valid.
    }
  }, [ready, state]);

  const value = useMemo<ResearchMateWorkspace>(() => {
    function addActivity(activity: Omit<ResearchActivity, 'id' | 'createdAt'>) {
      setState((current) => ({
        ...current,
        activity: [
          { ...activity, id: identifier('activity'), createdAt: now() },
          ...current.activity,
        ].slice(0, 80),
      }));
    }

    return {
      ready,
      state,
      createProject(input) {
        const project = { ...input, id: input.id || identifier('project'), updatedAt: now() };
        setState((current) => ({ ...current, projects: [project, ...current.projects] }));
        addActivity({
          type: 'Project',
          title: 'Created a research project',
          detail: project.title,
          href: `/dashboard/researchmate/projects/${project.id}`,
        });
        return project;
      },
      updateProject(project) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((item) =>
            item.id === project.id ? { ...project, updatedAt: now() } : item,
          ),
        }));
      },
      deleteProject(id) {
        setState((current) => ({
          ...current,
          projects: current.projects.filter((item) => item.id !== id),
        }));
      },
      duplicateProject(id) {
        const original = state.projects.find((item) => item.id === id);
        if (!original) return null;
        const copy: ResearchProject = {
          ...structuredClone(original),
          id: identifier('project'),
          title: `${original.title} (copy)`,
          status: 'Draft',
          updatedAt: now(),
        };
        setState((current) => ({ ...current, projects: [copy, ...current.projects] }));
        addActivity({
          type: 'Project',
          title: 'Duplicated a research project',
          detail: original.title,
          href: `/dashboard/researchmate/projects/${copy.id}`,
        });
        return copy;
      },
      archiveProject(id) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((item) =>
            item.id === id ? { ...item, status: 'Completed', updatedAt: now() } : item,
          ),
        }));
        addActivity({
          type: 'Project',
          title: 'Archived a research project',
          detail: 'Moved to completed projects in this sample workspace.',
          href: '/dashboard/researchmate/history',
        });
      },
      restoreProject(id) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((item) =>
            item.id === id ? { ...item, status: 'In Progress', updatedAt: now() } : item,
          ),
        }));
        addActivity({
          type: 'Project',
          title: 'Restored a research project',
          detail: 'Moved back to active projects in this sample workspace.',
          href: `/dashboard/researchmate/projects/${id}`,
        });
      },
      addQuestion(projectId, question) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? { ...project, researchQuestions: [...project.researchQuestions, question] }
              : project,
          ),
        }));
      },
      updateQuestion(projectId, question) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  researchQuestions: project.researchQuestions.map((item) =>
                    item.id === question.id ? question : item,
                  ),
                }
              : project,
          ),
        }));
      },
      deleteQuestion(projectId, questionId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  researchQuestions: project.researchQuestions.filter(
                    (item) => item.id !== questionId,
                  ),
                }
              : project,
          ),
        }));
      },
      addNote(projectId, note) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId ? { ...project, notes: [note, ...project.notes] } : project,
          ),
        }));
        addActivity({
          type: 'Notes',
          title: 'Added a research note',
          detail: note.title,
          href: `/dashboard/researchmate/projects/${projectId}`,
        });
      },
      updateNote(projectId, note) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  notes: project.notes.map((item) => (item.id === note.id ? note : item)),
                }
              : project,
          ),
        }));
      },
      deleteNote(projectId, noteId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? { ...project, notes: project.notes.filter((item) => item.id !== noteId) }
              : project,
          ),
        }));
      },
      toggleSavedLiterature(id) {
        setState((current) => ({
          ...current,
          savedLiteratureIds: current.savedLiteratureIds.includes(id)
            ? current.savedLiteratureIds.filter((item) => item !== id)
            : [...current.savedLiteratureIds, id],
        }));
      },
      addLiteratureToProject(literatureId, projectId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId && !project.literatureIds.includes(literatureId)
              ? { ...project, literatureIds: [...project.literatureIds, literatureId] }
              : project,
          ),
          savedLiteratureIds: current.savedLiteratureIds.includes(literatureId)
            ? current.savedLiteratureIds
            : [...current.savedLiteratureIds, literatureId],
        }));
        const record = state.literature.find((item) => item.id === literatureId);
        addActivity({
          type: 'Literature',
          title: 'Added a sample source to a project',
          detail: record?.title ?? 'Sample literature record',
          href: `/dashboard/researchmate/projects/${projectId}`,
        });
      },
      removeLiteratureFromProject(literatureId, projectId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  literatureIds: project.literatureIds.filter((item) => item !== literatureId),
                }
              : project,
          ),
        }));
      },
      addReference(reference) {
        setState((current) => ({ ...current, references: [reference, ...current.references] }));
        addActivity({
          type: 'Citation',
          title: 'Added a sample reference',
          detail: reference.title,
          href: '/dashboard/researchmate/citations',
        });
      },
      updateReference(reference) {
        setState((current) => ({
          ...current,
          references: current.references.map((item) =>
            item.id === reference.id ? reference : item,
          ),
        }));
      },
      deleteReference(id) {
        setState((current) => ({
          ...current,
          references: current.references.filter((item) => item.id !== id),
        }));
      },
      saveProposal(proposal) {
        setState((current) => ({
          ...current,
          proposals: current.proposals.some((item) => item.id === proposal.id)
            ? current.proposals.map((item) => (item.id === proposal.id ? proposal : item))
            : [proposal, ...current.proposals],
        }));
      },
      createProposal(title) {
        const draft: ProposalDraft = {
          id: identifier('proposal'),
          title: title.trim() || 'Untitled research proposal',
          status: 'Draft',
          updatedAt: now(),
          sections: buildProposalSections().map((section) => ({ ...section })),
        };
        setState((current) => ({ ...current, proposals: [draft, ...current.proposals] }));
        addActivity({
          type: 'Proposal',
          title: 'Created a research proposal draft',
          detail: draft.title,
          href: `/dashboard/researchmate/proposal?draft=${draft.id}`,
        });
        return draft;
      },
      recordSearch(query) {
        const cleaned = query.trim();
        if (!cleaned) return;
        setState((current) => ({
          ...current,
          searches: [cleaned, ...current.searches.filter((item) => item !== cleaned)].slice(0, 8),
        }));
        addActivity({
          type: 'Search',
          title: 'Searched sample literature',
          detail: `Query: ${cleaned}`,
          href: '/dashboard/researchmate/literature',
        });
      },
      addActivity(activity) {
        addActivity(activity);
      },
      clearHistory() {
        setState((current) => ({ ...current, activity: [], searches: [] }));
      },
      resetSample() {
        setState(initialSampleState());
      },
    };
  }, [ready, state]);

  return <ResearchMateContext.Provider value={value}>{children}</ResearchMateContext.Provider>;
}

export function useResearchMate() {
  const context = useContext(ResearchMateContext);
  if (!context) throw new Error('ResearchMate pages require the ResearchMateProvider.');
  return context;
}

export { identifier as researchmateIdentifier };
