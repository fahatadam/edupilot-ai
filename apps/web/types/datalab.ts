export interface DataLabColumn {
  name: string;
  type: 'text' | 'number' | 'integer' | 'date' | 'boolean';
  description?: string;
}

export interface DataLabDataset {
  id: string;
  name: string;
  description: string;
  category: string;
  fileType: 'CSV' | 'XLSX' | 'JSON';
  rows: number;
  columns: DataLabColumn[];
  records: Record<string, string | number | boolean | null>[];
  updatedAt: string;
  status: 'Demo dataset' | 'Imported locally';
  isSample: true;
  sourceNote: string;
}

export type DataLabChartType =
  'bar' | 'line' | 'pie' | 'area' | 'scatter' | 'histogram' | 'box' | 'heatmap' | 'correlation';

export interface DataLabVisualization {
  id: string;
  title: string;
  datasetId: string;
  chartType: DataLabChartType;
  xKey: string;
  yKey: string;
  aggregation: 'None' | 'Mean' | 'Sum' | 'Count';
  updatedAt: string;
}

export interface DataLabAnalysisRecord {
  id: string;
  title: string;
  datasetId: string;
  type: string;
  variables: string[];
  summary: string;
  createdAt: string;
  status: 'Saved' | 'Draft';
}

export interface DataLabReportSection {
  id: string;
  title: string;
  content: string;
  included: boolean;
}

export interface DataLabReport {
  id: string;
  title: string;
  datasetId: string;
  category: string;
  status: 'Draft' | 'Completed';
  updatedAt: string;
  owner: string;
  sections: DataLabReportSection[];
}

export interface DataLabActivity {
  id: string;
  type: 'Dataset' | 'Analysis' | 'Visualization' | 'Report' | 'Import';
  title: string;
  detail: string;
  createdAt: string;
  href: string;
}

export interface DataLabChatMessage {
  id: string;
  role: 'user' | 'system';
  content: string;
  createdAt: string;
  datasetId?: string;
  kind?: 'answer' | 'limitation';
}

export interface DataLabChatConversation {
  id: string;
  title: string;
  datasetId: string;
  updatedAt: string;
  messages: DataLabChatMessage[];
}
