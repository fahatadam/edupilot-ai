import { EduWorkspaceDocumentEditor } from '@/features/eduworkspace/components/eduworkspace-document-editor';

export const metadata = { title: 'Document Editor - EduWorkspace' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EduWorkspaceDocumentEditor documentId={id} />;
}
