import Link from 'next/link';
import { Monitor, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import s from './preview-notice.module.css';

export function PreviewNotice({
  children,
  workspaceLink = false,
}: {
  children?: ReactNode;
  workspaceLink?: boolean;
}) {
  return (
    <div className={s.notice} role="note" aria-label="Frontend preview">
      <Monitor size={18} aria-hidden="true" />
      <div>
        <strong>Frontend preview</strong>
        <p>Fictional example data. Changes stay in memory and reset on reload.</p>
        {workspaceLink && (
          <Link href="/dashboard">
            Open preview dashboard <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
      {children && <div className={s.actions}>{children}</div>}
    </div>
  );
}
