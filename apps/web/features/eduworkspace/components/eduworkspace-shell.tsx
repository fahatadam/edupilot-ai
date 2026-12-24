'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  BookOpenText,
  CalendarDays,
  ChevronRight,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Library,
  ListTodo,
  PanelsTopLeft,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from '@edupilot/ui';
import { Chip, DemoLabel, Empty, PageHeader, Panel } from '@/components/dashboard/primitives';

const workspaceNavigation = [
  {
    group: 'Overview',
    items: [{ title: 'Workspace Dashboard', href: '/dashboard/workspace', icon: LayoutDashboard }],
  },
  {
    group: 'Create and Manage',
    items: [
      { title: 'Documents', href: '/dashboard/workspace/documents', icon: FileText },
      { title: 'Notes', href: '/dashboard/workspace/notes', icon: StickyNote },
      { title: 'Tasks and Assignments', href: '/dashboard/workspace/tasks', icon: ListTodo },
      { title: 'Academic Projects', href: '/dashboard/workspace/projects', icon: FolderKanban },
    ],
  },
  {
    group: 'Planning',
    items: [
      {
        title: 'Calendar and Study Planner',
        href: '/dashboard/workspace/calendar',
        icon: CalendarDays,
      },
    ],
  },
  {
    group: 'Resources',
    items: [
      {
        title: 'File and Resource Library',
        href: '/dashboard/workspace/library',
        icon: Library,
      },
    ],
  },
];

export function EduWorkspaceBreadcrumbs({ current }: { current: string }) {
  return (
    <nav className="ew-breadcrumbs" aria-label="EduWorkspace breadcrumbs">
      <Link href="/dashboard">Workspace</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <Link href="/dashboard/workspace">EduWorkspace</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <span aria-current="page">{current}</span>
    </nav>
  );
}

export function EduWorkspaceLayout({
  eyebrow,
  title,
  description,
  breadcrumb,
  actions,
  children,
  hideSubnav = false,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  breadcrumb: string;
  actions?: ReactNode;
  children: ReactNode;
  hideSubnav?: boolean;
}) {
  const pathname = usePathname();
  return (
    <div className="ew-page">
      <EduWorkspaceBreadcrumbs current={breadcrumb} />
      <PageHeader
        eyebrow={eyebrow ?? 'EDUWORKSPACE - ACADEMIC PRODUCTIVITY'}
        title={title}
        description={description}
      >
        {actions}
      </PageHeader>
      {!hideSubnav && (
        <nav className="ew-subnav" aria-label="EduWorkspace sections">
          {workspaceNavigation.flatMap((group) =>
            group.items.map((item) => {
              const active =
                item.href === '/dashboard/workspace'
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  title={item.title}
                >
                  <item.icon size={15} aria-hidden="true" />
                  <span>{item.title}</span>
                </Link>
              );
            }),
          )}
        </nav>
      )}
      <div className="ew-sample-banner" role="note">
        <Chip tone="amber">Sample workspace</Chip>
        <p>
          EduWorkspace is in frontend preview. Documents, notes, tasks, projects, events and files
          use fictional sample data stored in this browser only. No database, cloud file storage or
          AI service is connected yet.
        </p>
      </div>
      <div className="ew-content">{children}</div>
    </div>
  );
}

export function EduWorkspacePrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild>
      <Link href={href}>{children}</Link>
    </Button>
  );
}

export function EduWorkspaceEmpty({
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

export function EduWorkspaceDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`dialog-content ew-dialog ${wide ? 'ew-dialog-wide' : ''}`}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function EduWorkspaceConfirm({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Delete',
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <EduWorkspaceDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
    >
      <div className="ew-dialog-actions">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            onConfirm();
            onOpenChange(false);
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </EduWorkspaceDialog>
  );
}

export function EduWorkspaceAssistantPanel({
  contextLabel,
  suggestions,
  title = 'EduWorkspace AI Assistant',
}: {
  contextLabel: string;
  suggestions: string[];
  title?: string;
}) {
  return (
    <Panel className="ew-assistant-panel">
      <div className="ew-assistant-heading">
        <span className="ew-assistant-icon">
          <Sparkles size={18} aria-hidden="true" />
        </span>
        <div>
          <h2>{title}</h2>
          <p>Interface prepared for the future EduPilot intelligence layer.</p>
        </div>
      </div>
      <div className="ew-assistant-context">
        <BookOpenText size={14} aria-hidden="true" />
        <span>Context: {contextLabel}</span>
      </div>
      <div className="ew-assistant-suggestions">
        <span>Suggested starting points</span>
        {suggestions.map((suggestion) => (
          <button type="button" key={suggestion} disabled>
            {suggestion}
          </button>
        ))}
      </div>
      <p className="ew-assistant-disclaimer">
        AI assistance is not connected in this frontend preview. Suggestions are interface examples
        only and do not generate answers, edits or study plans.
      </p>
      <DemoLabel>AI connection pending - no responses are generated</DemoLabel>
    </Panel>
  );
}

export function EduWorkspaceIcon() {
  return <PanelsTopLeft size={17} aria-hidden="true" />;
}
