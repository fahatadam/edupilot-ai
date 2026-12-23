import { DataLabExplorer } from '@/features/datalab/components/datalab-explorer';

export const metadata = { title: 'Dataset Explorer - DataLab' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DataLabExplorer datasetId={id} />;
}
