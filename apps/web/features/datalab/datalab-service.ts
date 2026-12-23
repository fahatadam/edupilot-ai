import type {
  DataLabAnalysisRecord,
  DataLabChartType,
  DataLabDataset,
  DataLabReport,
  DataLabVisualization,
} from '@/types/datalab';

export const DATALAB_ENDPOINTS = {
  datasets: '/v1/datalab/datasets',
  dataset: (id: string) => `/v1/datalab/datasets/${encodeURIComponent(id)}`,
  datasetImport: '/v1/datalab/datasets/import',
  analyses: '/v1/datalab/analyses',
  analysisRun: '/v1/datalab/analyses/run',
  visualizations: '/v1/datalab/visualizations',
  visualization: (id: string) => `/v1/datalab/visualizations/${encodeURIComponent(id)}`,
  reports: '/v1/datalab/reports',
  report: (id: string) => `/v1/datalab/reports/${encodeURIComponent(id)}`,
  reportExport: (id: string, format: 'pdf' | 'docx' | 'xlsx' | 'csv') =>
    `/v1/datalab/reports/${encodeURIComponent(id)}/export?format=${format}`,
  analystChat: '/v1/datalab/analyst/chat',
} as const;

export interface DataLabDatasetInput {
  name: string;
  description: string;
  category: string;
  file: File;
}

export interface DataLabAnalysisRequest {
  datasetId: string;
  analysisType: string;
  variables: string[];
  options?: Record<string, string | number>;
}

export interface DataLabVisualizationRequest {
  datasetId: string;
  chartType: DataLabChartType;
  xKey: string;
  yKey: string;
  aggregation: DataLabVisualization['aggregation'];
}

/**
 * Future NestJS transport boundary for DataLab.
 *
 * The preview implementation keeps fictional data in DataLabProvider and runs
 * deterministic calculations in statistics.ts. A connected implementation can
 * satisfy this interface through the authenticated session gateway without
 * changing DataLab presentation components.
 *
 * Statistical computation and language-model interpretation must remain
 * separate: analysis endpoints return computed results, while the analyst
 * endpoint receives computed context for explanation.
 */
export interface DataLabService {
  listDatasets(): Promise<DataLabDataset[]>;
  getDataset(id: string): Promise<DataLabDataset>;
  importDataset(input: DataLabDatasetInput): Promise<DataLabDataset>;
  deleteDataset(id: string): Promise<void>;
  runAnalysis(request: DataLabAnalysisRequest): Promise<DataLabAnalysisRecord>;
  listAnalyses(): Promise<DataLabAnalysisRecord[]>;
  createVisualization(request: DataLabVisualizationRequest): Promise<DataLabVisualization>;
  listVisualizations(): Promise<DataLabVisualization[]>;
  listReports(): Promise<DataLabReport[]>;
  saveReport(report: DataLabReport): Promise<DataLabReport>;
  exportReport(id: string, format: 'pdf' | 'docx' | 'xlsx' | 'csv'): Promise<Blob>;
  sendAnalystMessage(conversationId: string, datasetId: string, message: string): Promise<string>;
}
