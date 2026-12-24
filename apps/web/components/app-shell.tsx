'use client';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  GraduationCap,
  FolderOpen,
  UserRound,
  Settings,
  Bell,
  Menu,
  Search,
  LogOut,
  ChevronDown,
  ArrowUpRight,
  RotateCcw,
  FlaskConical,
  ChartNoAxesCombined,
  PanelsTopLeft,
} from 'lucide-react';
import { Brand } from './brand';
import { PreviewNotice } from './preview-notice';
import { frontendPreview } from '@/lib/app-mode';
import { DashboardProvider } from './dashboard/dashboard-provider';
import { DashboardShell } from './dashboard/dashboard-shell';
import { useWorkspace } from '@/hooks/use-api';
import {
  Button,
  Input,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Alert,
} from '@edupilot/ui';
const navigation = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/researchmate', label: 'ResearchMate', icon: FlaskConical },
  { href: '/dashboard/datalab', label: 'DataLab', icon: ChartNoAxesCombined },
  { href: '/dashboard/workspace', label: 'EduWorkspace', icon: PanelsTopLeft },
  { href: '/edututor', label: 'EduTutor', icon: BookOpen },
  { href: '/mentor', label: 'My Mentor', icon: Compass },
  { href: '/academy', label: 'Learning Academy', icon: GraduationCap },
  { href: '/portfolio', label: 'My portfolio', icon: FolderOpen },
  { href: '/profile', label: 'My profile', icon: UserRound },
];
function Navigation({ close }: { close?: () => void }) {
  const path = usePathname();
  return (
    <nav className="side-nav" aria-label="Student navigation">
      <span className="nav-caption">YOUR WORKSPACE</span>
      {navigation.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? 'page' : undefined}
          onClick={close}
        >
          <Icon size={19} />
          {label}
        </Link>
      ))}
      <span className="nav-caption nav-section">EXPLORE</span>
      <Link href="/modules/eduworkspace" onClick={close}>
        <ArrowUpRight size={19} />
        The ecosystem
      </Link>
      <Link
        className="settings-link"
        href="/settings"
        onClick={close}
        aria-current={path === '/settings' ? 'page' : undefined}
      >
        <Settings size={19} />
        Settings
      </Link>
    </nav>
  );
}
export function AppShell({ children, name }: { children: React.ReactNode; name: string }) {
  return (
    <DashboardProvider>
      {frontendPreview() ? (
        <DashboardShell>{children}</DashboardShell>
      ) : (
        <ConnectedAppShell name={name}>{children}</ConnectedAppShell>
      )}
    </DashboardProvider>
  );
}
function ConnectedAppShell({ children, name }: { children: React.ReactNode; name: string }) {
  const { api, previewApi, resetPreview } = useWorkspace();
  const profile = useQuery({ queryKey: ['profile'], queryFn: api.profile, enabled: !!previewApi });
  const displayName =
    previewApi && profile.data ? (profile.data.full_name.split(' ')[0] ?? name) : name;
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState(''),
    [error, setError] = useState('');
  const router = useRouter(),
    client = useQueryClient();
  const results = navigation.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase()),
  );
  async function logout() {
    if (previewApi) {
      resetPreview();
      router.push('/login');
      return;
    }
    try {
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) throw new Error();
      client.clear();
      router.push('/login');
      router.refresh();
    } catch {
      setError('Unable to sign out. Please try again.');
    }
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <Navigation />
        <div className="sidebar-note">
          <Compass size={24} />
          <strong>Your space to grow.</strong>
          <p>Learning and career guidance, at your own pace.</p>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="mobile-nav"
                aria-label="Open navigation"
              >
                <Menu />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Navigation</DialogTitle>
              <DialogDescription>Explore your student workspace.</DialogDescription>
              <Navigation close={() => setOpen(false)} />
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" className="search-trigger">
                <Search size={18} />
                <span>Find your next step…</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Search your workspace</DialogTitle>
              <DialogDescription>Find EduPilot tools and pages.</DialogDescription>
              <Input
                autoFocus
                placeholder="Search pages"
                aria-label="Search pages"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="search-results">
                {results.length ? (
                  results.map((r) => (
                    <DialogClose asChild key={r.href}>
                      <Link href={r.href}>
                        {r.label}
                        <ArrowUpRight size={16} />
                      </Link>
                    </DialogClose>
                  ))
                ) : (
                  <p>No pages match your search.</p>
                )}
              </div>
            </DialogContent>
          </Dialog>
          <div className="topbar-actions">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Notifications">
                  <Bell size={20} />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>Notifications</DialogTitle>
                <DialogDescription>Updates about your learning journey.</DialogDescription>
                <p>
                  Notifications are coming soon. Learning updates will appear here when delivery is
                  available.
                </p>
              </DialogContent>
            </Dialog>
            <span className="topbar-divider" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="profile-trigger">
                  <span className="avatar">{displayName.slice(0, 1).toUpperCase()}</span>
                  <span>{displayName}</span>
                  <ChevronDown size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/profile">My profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">Account settings</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void logout()}>
                  <LogOut size={16} />
                  {previewApi ? 'Leave preview' : 'Sign out'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" className="app-main">
          {previewApi && (
            <PreviewNotice>
              <Button variant="ghost" size="small" onClick={resetPreview}>
                <RotateCcw size={14} aria-hidden="true" />
                Reset preview
              </Button>
            </PreviewNotice>
          )}
          {error && <Alert variant="error">{error}</Alert>}
          {children}
        </main>
        <footer className="app-footer">
          {previewApi
            ? 'Preview workspace · changes are stored only in memory.'
            : 'Your learning journey is private.'}{' '}
          <Link href="/settings">Privacy & account</Link>
        </footer>
      </div>
    </div>
  );
}
