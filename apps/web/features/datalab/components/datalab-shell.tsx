'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  BarChart3,
  ChevronRight,
  Database,
  FileBarChart,
  FlaskConical,
  Gauge,
  LineChart,
  MessageSquareText,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { Chip, DemoLabel, Empty, PageHeader, Panel } from '@/components/dashboard/primitives';

const datalabNav = [
  { title: 'Overview', href: '/dashboard/datalab', icon: Gauge },
  { title: 'Upload', href: '/dashboard/datalab/upload', icon: Upload },
  { title: 'Analysis', href: '/dashboard/datalab/analysis', icon: FlaskConical },
  { title: 'Visualizations', href: '/dashboard/datalab/visualizations', icon: LineChart },
  { title: 'AI Data Analyst', href: '/dashboard/datalab/ai-analyst', icon: MessageSquareText },
  { title: 'Reports', href: '/dashboard/datalab/reports', icon: FileBarChart },
];

export function DataLabBreadcrumbs({ current }: { current: string }) {
  return (
    <nav className="dl-breadcrumbs" aria-label="DataLab breadcrumbs">
      <Link href="/dashboard">Workspace</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <Link href="/dashboard/datalab">DataLab</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <span aria-current="page">{current}</span>
    </nav>
  );
}

export function DataLabLayout({
  eyebrow,
  title,
  description,
  breadcrumb,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  breadcrumb: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="dl-page">
      <DataLabBreadcrumbs current={breadcrumb} />
      <PageHeader
        eyebrow={eyebrow ?? 'DATALAB · ACADEMIC DATA WORKSPACE'}
        title={title}
        description={description}
      >
        {actions}
      </PageHeader>
      <nav className="dl-subnav" aria-label="DataLab sections">
        {datalabNav.map((item) => {
          const active =
            item.href === '/dashboard/datalab'
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}>
              <item.icon size={15} aria-hidden="true" />
              {item.title}
            </Link>
          );
        })}
      </nav>
      <div className="dl-sample-banner" role="note">
        <Chip tone="amber">Sample workspace</Chip>
        <p>
          DataLab is in frontend preview. Datasets, calculations, charts and reports use fictional
          sample data stored in this browser only. No AI, upload, database or report-export service
          is connected yet.
        </p>
      </div>
      <div className="dl-content">{children}</div>
    </div>
  );
}

export function DataLabPrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild>
      <Link href={href}>
        <Plus size={15} aria-hidden="true" />
        {children}
      </Link>
    </Button>
  );
}

export function DataLabEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Panel>
      <Empty title={title} description={description}>
        {action}
      </Empty>
    </Panel>
  );
}

export function DataLabAssistantPanel({
  contextLabel,
  suggestions,
}: {
  contextLabel: string;
  suggestions: string[];
}) {
  return (
    <Panel className="dl-assistant-panel">
      <div className="dl-assistant-heading">
        <span className="dl-assistant-icon">
          <Sparkles size={18} aria-hidden="true" />
        </span>
        <div>
          <h2>DataLab AI Analyst</h2>
          <p>Interface prepared for the future EduPilot intelligence layer.</p>
        </div>
      </div>
      <div className="dl-assistant-context">
        <Database size={14} aria-hidden="true" />
        <span>Context: {contextLabel}</span>
      </div>
      <div className="dl-assistant-suggestions">
        <span>Suggested starting points</span>
        {suggestions.map((suggestion) => (
          <button type="button" key={suggestion} disabled>
            {suggestion}
          </button>
        ))}
      </div>
      <p className="dl-assistant-disclaimer">
        AI analysis is not connected in this frontend preview. Suggestions above are interface
        examples only and do not generate answers. Use the Analysis workspace for deterministic
        sample calculations.
      </p>
      <DemoLabel>AI connection pending · no responses are generated</DemoLabel>
    </Panel>
  );
}

export function DataLabIcon() {
  return <BarChart3 size={17} aria-hidden="true" />;
}
