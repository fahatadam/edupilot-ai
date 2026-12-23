'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  BookOpenText,
  ChevronRight,
  ClipboardList,
  Compass,
  FilePenLine,
  FolderKanban,
  History,
  Library,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { Chip, DemoLabel, Empty, PageHeader, Panel } from '@/components/dashboard/primitives';

const researchmateNav = [
  { title: 'Overview', href: '/dashboard/researchmate', icon: Compass },
  { title: 'New Project', href: '/dashboard/researchmate/new', icon: Plus },
  { title: 'Literature', href: '/dashboard/researchmate/literature', icon: Library },
  { title: 'Citations', href: '/dashboard/researchmate/citations', icon: BookOpenText },
  { title: 'Proposal', href: '/dashboard/researchmate/proposal', icon: FilePenLine },
  { title: 'History', href: '/dashboard/researchmate/history', icon: History },
];

export function ResearchMateBreadcrumbs({ current }: { current: string }) {
  return (
    <nav className="rm-breadcrumbs" aria-label="ResearchMate breadcrumbs">
      <Link href="/dashboard">Workspace</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <Link href="/dashboard/researchmate">ResearchMate</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <span aria-current="page">{current}</span>
    </nav>
  );
}

export function ResearchMateLayout({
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
    <div className="rm-page">
      <ResearchMateBreadcrumbs current={breadcrumb} />
      <PageHeader
        eyebrow={eyebrow ?? 'RESEARCHMATE Â· ACADEMIC RESEARCH WORKSPACE'}
        title={title}
        description={description}
      >
        {actions}
      </PageHeader>
      <nav className="rm-subnav" aria-label="ResearchMate sections">
        {researchmateNav.map((item) => {
          const active =
            item.href === '/dashboard/researchmate'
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
      <div className="rm-sample-banner" role="note">
        <Chip tone="amber">Sample workspace</Chip>
        <p>
          ResearchMate is in frontend preview. Projects, sample sources, references and drafts are
          fictional and stored in this browser only. No AI, DOI lookup or database service is
          connected yet.
        </p>
      </div>
      <div className="rm-content">{children}</div>
    </div>
  );
}

export function ResearchMatePrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild>
      <Link href={href}>
        <Plus size={15} aria-hidden="true" />
        {children}
      </Link>
    </Button>
  );
}

export function ResearchMateEmpty({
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

export function ResearchMateAssistantPanel({
  contextLabel,
  suggestions,
}: {
  contextLabel: string;
  suggestions: string[];
}) {
  return (
    <Panel className="rm-assistant-panel">
      <div className="rm-assistant-heading">
        <span className="rm-assistant-icon">
          <Sparkles size={18} aria-hidden="true" />
        </span>
        <div>
          <h2>ResearchMate AI Assistant</h2>
          <p>Interface prepared for the future EduPilot intelligence layer.</p>
        </div>
      </div>
      <div className="rm-assistant-context">
        <ClipboardList size={14} aria-hidden="true" />
        <span>Context: {contextLabel}</span>
      </div>
      <div className="rm-assistant-suggestions">
        <span>Suggested starting points</span>
        {suggestions.map((suggestion) => (
          <button type="button" key={suggestion} disabled>
            {suggestion}
          </button>
        ))}
      </div>
      <p className="rm-assistant-disclaimer">
        AI assistance is not connected in this frontend preview. Suggestions above are interface
        examples only and do not generate answers or sources.
      </p>
      <DemoLabel>AI connection pending Â· no responses are generated</DemoLabel>
    </Panel>
  );
}

export function ResearchMateSectionLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="d-text-link" href={href}>
      {label}
      <ChevronRight size={14} aria-hidden="true" />
    </Link>
  );
}

export function ResearchMateProjectIcon() {
  return <FolderKanban size={17} aria-hidden="true" />;
}
