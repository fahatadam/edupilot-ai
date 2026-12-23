'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  datalabActivity,
  datalabAnalysisRecords,
  datalabConversations,
  datalabDatasets,
  datalabReports,
  datalabVisualizations,
  initialReportSections,
} from '@/data/datalab';
import type {
  DataLabActivity,
  DataLabAnalysisRecord,
  DataLabChatConversation,
  DataLabChatMessage,
  DataLabDataset,
  DataLabReport,
  DataLabVisualization,
} from '@/types/datalab';

export const DATALAB_STORAGE_KEY = 'edupilot.datalab.sample.v1';

export interface DataLabState {
  datasets: DataLabDataset[];
  visualizations: DataLabVisualization[];
  analyses: DataLabAnalysisRecord[];
  reports: DataLabReport[];
  conversations: DataLabChatConversation[];
  activity: DataLabActivity[];
  activeDatasetId: string;
}

interface DataLabWorkspace {
  ready: boolean;
  state: DataLabState;
  addDataset: (dataset: DataLabDataset) => void;
  updateDataset: (dataset: DataLabDataset) => void;
  deleteDataset: (id: string) => void;
  renameDataset: (id: string, name: string) => void;
  addVisualization: (visualization: DataLabVisualization) => void;
  updateVisualization: (visualization: DataLabVisualization) => void;
  deleteVisualization: (id: string) => void;
  saveAnalysis: (analysis: DataLabAnalysisRecord) => void;
  deleteAnalysis: (id: string) => void;
  addReport: (report: DataLabReport) => void;
  updateReport: (report: DataLabReport) => void;
  deleteReport: (id: string) => void;
  createReport: (title: string, datasetId: string) => DataLabReport;
  createConversation: (title: string, datasetId: string) => DataLabChatConversation;
  addMessage: (conversationId: string, message: DataLabChatMessage) => void;
  deleteConversation: (id: string) => void;
  addActivity: (activity: Omit<DataLabActivity, 'id' | 'createdAt'>) => void;
  setActiveDataset: (id: string) => void;
  resetSample: () => void;
}

function initialSampleState(): DataLabState {
  return {
    datasets: structuredClone(datalabDatasets),
    visualizations: structuredClone(datalabVisualizations),
    analyses: structuredClone(datalabAnalysisRecords),
    reports: structuredClone(datalabReports),
    conversations: structuredClone(datalabConversations),
    activity: structuredClone(datalabActivity),
    activeDatasetId: 'dataset-performance',
  };
}

const DataLabContext = createContext<DataLabWorkspace | null>(null);

export function datalabIdentifier(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

export function DataLabProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DataLabState>(() => initialSampleState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DATALAB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DataLabState>;
        if (Array.isArray(parsed.datasets) && Array.isArray(parsed.reports)) {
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
      window.localStorage.setItem(DATALAB_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage may be unavailable in private browsing; in-memory state remains valid.
    }
  }, [ready, state]);

  const value = useMemo<DataLabWorkspace>(() => {
    function addActivity(activity: Omit<DataLabActivity, 'id' | 'createdAt'>) {
      setState((current) => ({
        ...current,
        activity: [
          { ...activity, id: datalabIdentifier('activity'), createdAt: now() },
          ...current.activity,
        ].slice(0, 100),
      }));
    }

    return {
      ready,
      state,
      addDataset(dataset) {
        setState((current) => ({
          ...current,
          datasets: [dataset, ...current.datasets],
          activeDatasetId: dataset.id,
        }));
        addActivity({
          type: 'Import',
          title: 'Imported a dataset locally',
          detail: dataset.name,
          href: `/dashboard/datalab/datasets/${dataset.id}`,
        });
      },
      updateDataset(dataset) {
        setState((current) => ({
          ...current,
          datasets: current.datasets.map((item) =>
            item.id === dataset.id ? { ...dataset, updatedAt: now() } : item,
          ),
        }));
      },
      deleteDataset(id) {
        setState((current) => ({
          ...current,
          datasets: current.datasets.filter((item) => item.id !== id),
          visualizations: current.visualizations.filter((item) => item.datasetId !== id),
          reports: current.reports.filter((item) => item.datasetId !== id),
          activeDatasetId:
            current.activeDatasetId === id
              ? (current.datasets.find((item) => item.id !== id)?.id ?? '')
              : current.activeDatasetId,
        }));
      },
      renameDataset(id, name) {
        setState((current) => ({
          ...current,
          datasets: current.datasets.map((item) =>
            item.id === id ? { ...item, name, updatedAt: now() } : item,
          ),
        }));
        addActivity({
          type: 'Dataset',
          title: 'Renamed a dataset',
          detail: name,
          href: `/dashboard/datalab/datasets/${id}`,
        });
      },
      addVisualization(visualization) {
        setState((current) => ({
          ...current,
          visualizations: [visualization, ...current.visualizations],
        }));
        addActivity({
          type: 'Visualization',
          title: 'Saved a visualization',
          detail: visualization.title,
          href: '/dashboard/datalab/visualizations',
        });
      },
      updateVisualization(visualization) {
        setState((current) => ({
          ...current,
          visualizations: current.visualizations.map((item) =>
            item.id === visualization.id ? { ...visualization, updatedAt: now() } : item,
          ),
        }));
      },
      deleteVisualization(id) {
        setState((current) => ({
          ...current,
          visualizations: current.visualizations.filter((item) => item.id !== id),
        }));
      },
      saveAnalysis(analysis) {
        setState((current) => ({
          ...current,
          analyses: [analysis, ...current.analyses.filter((item) => item.id !== analysis.id)],
        }));
        addActivity({
          type: 'Analysis',
          title: 'Saved an analysis',
          detail: analysis.title,
          href: '/dashboard/datalab/analysis',
        });
      },
      deleteAnalysis(id) {
        setState((current) => ({
          ...current,
          analyses: current.analyses.filter((item) => item.id !== id),
        }));
      },
      addReport(report) {
        setState((current) => ({ ...current, reports: [report, ...current.reports] }));
        addActivity({
          type: 'Report',
          title: 'Created a report',
          detail: report.title,
          href: '/dashboard/datalab/reports',
        });
      },
      updateReport(report) {
        setState((current) => ({
          ...current,
          reports: current.reports.map((item) =>
            item.id === report.id ? { ...report, updatedAt: now() } : item,
          ),
        }));
      },
      deleteReport(id) {
        setState((current) => ({
          ...current,
          reports: current.reports.filter((item) => item.id !== id),
        }));
      },
      createReport(title, datasetId) {
        const dataset = state.datasets.find((item) => item.id === datasetId);
        const report: DataLabReport = {
          id: datalabIdentifier('report'),
          title,
          datasetId,
          category: dataset?.category ?? 'General',
          status: 'Draft',
          updatedAt: now(),
          owner: 'Preview student',
          sections: initialReportSections(dataset?.description ?? 'Describe the dataset here.'),
        };
        setState((current) => ({ ...current, reports: [report, ...current.reports] }));
        addActivity({
          type: 'Report',
          title: 'Created a report',
          detail: title,
          href: '/dashboard/datalab/reports',
        });
        return report;
      },
      createConversation(title, datasetId) {
        const conversation: DataLabChatConversation = {
          id: datalabIdentifier('conversation'),
          title,
          datasetId,
          updatedAt: now(),
          messages: [],
        };
        setState((current) => ({
          ...current,
          conversations: [conversation, ...current.conversations],
        }));
        return conversation;
      },
      addMessage(conversationId, message) {
        setState((current) => ({
          ...current,
          conversations: current.conversations.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  updatedAt: now(),
                  messages: [...conversation.messages, message],
                }
              : conversation,
          ),
        }));
      },
      deleteConversation(id) {
        setState((current) => ({
          ...current,
          conversations: current.conversations.filter((item) => item.id !== id),
        }));
      },
      addActivity,
      setActiveDataset(id) {
        setState((current) => ({ ...current, activeDatasetId: id }));
      },
      resetSample() {
        setState(initialSampleState());
      },
    };
  }, [ready, state]);

  return <DataLabContext.Provider value={value}>{children}</DataLabContext.Provider>;
}

export function useDataLab() {
  const value = useContext(DataLabContext);
  if (!value) throw new Error('useDataLab must be used inside DataLabProvider');
  return value;
}
