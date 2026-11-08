'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  LifeBuoy,
  ArrowUpRight,
  RotateCcw,
  LogOut,
  Settings2,
  UserRound,
  CheckCheck,
  Compass,
  Command,
  X,
} from 'lucide-react';
import {
  Button,
  Input,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Tooltip,
} from '@edupilot/ui';
import { BrandMark } from '@/components/brand-mark';
import {
  dashboardNavigation,
  navigationGroups,
  canonicalDashboardPath,
} from '@/data/dashboardNavigation';
import { mockCourses } from '@/data/mockCourses';
import { useDashboard } from './dashboard-provider';
import { Avatar, Chip, Empty, Modal, Toasts } from './primitives';

function StudentNavigation({
  collapsed = false,
  close,
}: {
  collapsed?: boolean;
  close?: () => void;
}) {
  const path = usePathname();
  const current = canonicalDashboardPath(path);
  return (
    <nav className="d-sidebar-nav" aria-label="Student navigation">
      {navigationGroups.map((group) => (
        <div className="d-nav-group" key={group.title}>
          <span className="d-nav-label">{group.title}</span>
          {group.items.map((item) => {
            const active =
              item.href === '/dashboard'
                ? current === item.href
                : current === item.href || current.startsWith(`${item.href}/`);
            const link = (
              <Link
                key={item.href}
                href={item.href}
                onClick={close}
                className={item.soon ? 'd-nav-soon' : ''}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  collapsed ? `${item.title}${item.soon ? ' — Coming Soon' : ''}` : undefined
                }
              >
                <item.icon size={18} strokeWidth={1.7} />
                <span className="d-nav-title">{item.title}</span>
                {item.soon && <span className="d-soon-badge">Soon</span>}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={item.href} text={`${item.title}${item.soon ? ' · Coming Soon' : ''}`}>
                {link}
              </Tooltip>
            ) : (
              link
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function WorkspaceSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const { state } = useDashboard();
  const query = search.trim().toLowerCase();
  const results = [
    ...dashboardNavigation.map((item) => ({
      title: item.title,
      type: item.soon ? 'Coming Soon' : 'Page',
      href: item.href,
      icon: item.icon,
    })),
    ...mockCourses.map((course) => ({
      title: course.title,
      type: 'Sample course',
      href: `/dashboard/academy/courses/${course.id}`,
      icon: Compass,
    })),
    ...state.portfolio.projects.map((project) => ({
      title: project.title,
      type: 'Sample project',
      href: '/dashboard/portfolio',
      icon: ArrowUpRight,
    })),
  ]
    .filter((item) =>
      !query ? item.type === 'Page' : `${item.title} ${item.type}`.toLowerCase().includes(query),
    )
    .slice(0, 12);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Search your workspace"
      description="Find pages, sample courses and your demonstration projects."
    >
      <div className="d-search-input">
        <Search size={19} />
        <Input
          autoFocus
          aria-label="Search workspace"
          placeholder="What would you like to explore?"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <button aria-label="Clear search" onClick={() => setSearch('')}>
            <X size={16} />
          </button>
        )}
      </div>
      <div className="d-search-results">
        {results.length ? (
          results.map((item) => (
            <Link
              key={`${item.type}-${item.title}`}
              href={item.href}
              onClick={() => onOpenChange(false)}
            >
              <span className="d-search-symbol">
                <item.icon size={18} />
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.type}</small>
              </span>
              <ChevronRight size={16} />
            </Link>
          ))
        ) : (
          <Empty
            title="No matches yet"
            description="Try a tool name, course topic or project title."
          />
        )}
      </div>
      <p className="d-caption">Use Tab to move through results. Press Escape to close.</p>
    </Modal>
  );
}

function NotificationMenu() {
  const { state, theme, readNotification } = useDashboard();
  const unread = state.notifications.filter((item) => !item.read).length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="d-bell"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        >
          <Bell size={20} />
          {unread > 0 && <span className="d-notification-count">{unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="dropdown-content d-portal d-notification-menu"
        data-theme={theme}
        align="end"
      >
        <div className="d-dropdown-heading">
          <strong>Notifications</strong>
          <Chip tone="neutral">Sample data</Chip>
        </div>
        {unread > 0 && (
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              readNotification();
            }}
          >
            <CheckCheck size={15} />
            Mark all as read
          </DropdownMenuItem>
        )}
        {state.notifications.length ? (
          state.notifications.slice(0, 4).map((item) => (
            <DropdownMenuItem asChild key={item.id}>
              <Link
                className="d-notification-mini"
                href={item.href}
                onClick={() => readNotification(item.id)}
              >
                <span className={`d-unread-dot ${item.read ? 'd-read-dot' : ''}`} />
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.message}</small>
                </span>
              </Link>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="d-dropdown-empty">You’re all caught up. No sample notifications left.</p>
        )}
        <DropdownMenuItem asChild>
          <Link className="d-dropdown-footer" href="/dashboard/notifications">
            View notification centre
            <ArrowUpRight size={15} />
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { state, theme, revision, reset, toast } = useDashboard();
  const path = usePathname();
  const current = canonicalDashboardPath(path);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const nav = dashboardNavigation.find(
    (item) =>
      item.href === current || (item.href !== '/dashboard' && current.startsWith(`${item.href}/`)),
  );
  const title = current.includes('/notifications')
    ? 'Notifications'
    : (nav?.title ?? 'Student workspace');

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  return (
    <div className={`student-app ${collapsed ? 'd-collapsed' : ''}`} data-theme={theme}>
      <aside className="d-sidebar" aria-label="Workspace sidebar">
        <div className="d-sidebar-brand">
          <Link href="/dashboard" aria-label="EduPilot AI dashboard">
            <span className="d-logo">
              <BrandMark />
            </span>
            <span className="d-brand-name">
              EduPilot <b>AI</b>
            </span>
          </Link>
          <Tooltip text={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <button
              className="d-collapse-button"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          </Tooltip>
        </div>
        <StudentNavigation collapsed={collapsed} />
        <Link className="d-sidebar-growth" href="/dashboard/mentor">
          <span className="d-growth-icon">
            <Compass size={21} />
          </span>
          <div>
            <strong>A future worth building.</strong>
            <p>One thoughtful step at a time.</p>
            <span>
              Explore your roadmap <ArrowUpRight size={13} />
            </span>
          </div>
        </Link>
        <div className="d-sidebar-bottom">
          <span className="d-status-light" />
          <span>Frontend design workspace</span>
        </div>
      </aside>
      <div className="d-app-body">
        <header className="d-topbar">
          <Button
            variant="ghost"
            size="icon"
            className="d-mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={21} />
          </Button>
          <div className="d-breadcrumb">
            <Link href="/dashboard">Workspace</Link>
            <ChevronRight size={13} />
            <strong>{title}</strong>
          </div>
          <button
            className="d-global-search"
            onClick={() => setSearchOpen(true)}
            aria-label="Search your workspace"
          >
            <Search size={17} />
            <span>Search anything…</span>
            <kbd>
              <Command size={11} /> K
            </kbd>
          </button>
          <div className="d-topbar-actions">
            <Button
              variant="ghost"
              size="icon"
              className="d-mobile-search"
              aria-label="Search workspace"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={19} />
            </Button>
            <Tooltip text="Help and support">
              <Button asChild variant="ghost" size="icon" className="d-top-help">
                <Link href="/dashboard/support" aria-label="Help and support">
                  <LifeBuoy size={20} />
                </Link>
              </Button>
            </Tooltip>
            <NotificationMenu />
            <span className="d-topbar-divider" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="d-profile-trigger" aria-label="Open profile menu">
                  <Avatar name={state.student.firstName} src={state.student.avatar} size={35} />
                  <span>
                    <strong>{state.preferences.displayName || state.student.firstName}</strong>
                    <small>Student workspace</small>
                  </span>
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="dropdown-content d-portal"
                data-theme={theme}
                align="end"
              >
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/profile">
                    <UserRound size={16} />
                    My Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/settings">
                    <Settings2 size={16} />
                    Account Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/support">
                    <LifeBuoy size={16} />
                    Help Centre
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setExitOpen(true)}>
                  <LogOut size={16} />
                  Sign Out · demo
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="d-main" id="main">
          <div className="d-preview-notice" role="note" aria-label="Frontend preview">
            <span className="d-preview-dot" />
            <p>
              <strong>Frontend preview</strong>
              <span>Fictional data. Local changes reset on reload.</span>
            </p>
            <button onClick={() => setResetOpen(true)}>
              <RotateCcw size={13} />
              Reset preview
            </button>
          </div>
          <div key={revision} className="d-page-content">
            {children}
          </div>
        </main>
        <footer className="d-footer">
          <span>Learn smarter. Build your future.</span>
          <span>
            Frontend demonstration<Link href="/dashboard/support">Need a hand?</Link>
          </span>
        </footer>
      </div>
      <Modal
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        title="Your workspace"
        description="Explore your learning and development tools."
      >
        <div className="d-mobile-navigation">
          <StudentNavigation close={() => setMobileOpen(false)} />
        </div>
      </Modal>
      <WorkspaceSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <Modal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset the demonstration?"
        description="Your local edits, notes and conversations will be replaced by the original fictional examples."
      >
        <div className="d-modal-actions">
          <Button variant="secondary" onClick={() => setResetOpen(false)}>
            Keep exploring
          </Button>
          <Button
            onClick={() => {
              reset();
              setResetOpen(false);
              toast('The frontend demonstration has been reset.', 'info');
            }}
          >
            Reset preview
          </Button>
        </div>
      </Modal>
      <Modal
        open={exitOpen}
        onOpenChange={setExitOpen}
        title="Sign out — interface preview"
        description="This workspace has no authenticated session. You can return to the landing page or continue exploring."
      >
        <div className="d-modal-actions">
          <Button variant="secondary" onClick={() => setExitOpen(false)}>
            Keep exploring
          </Button>
          <Button asChild>
            <Link href="/">Return to home</Link>
          </Button>
        </div>
      </Modal>
      <Toasts />
    </div>
  );
}
