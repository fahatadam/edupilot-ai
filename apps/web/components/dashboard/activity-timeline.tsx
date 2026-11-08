'use client';

import Link from 'next/link';
import { BookOpen, Sparkles, FolderKanban, UserRound, ArrowUpRight } from 'lucide-react';
import type { Activity } from '@/types/dashboard';
import { useDashboard } from './dashboard-provider';
import { displayDate } from '@/lib/dashboard/state';

const icons = {
  Learning: BookOpen,
  'AI Assistance': Sparkles,
  Projects: FolderKanban,
  'Profile Updates': UserRound,
};
export function ActivityTimeline({
  activities,
  compact = false,
}: {
  activities: Activity[];
  compact?: boolean;
}) {
  const { state } = useDashboard();
  return (
    <ol className={`d-activity-timeline ${compact ? 'd-timeline-compact' : ''}`}>
      {activities.map((item) => {
        const Icon = icons[item.category];
        return (
          <li key={item.id}>
            <span
              className={`d-activity-icon d-activity-${item.category.toLowerCase().replace(/ .*/, '')}`}
            >
              <Icon size={16} />
            </span>
            <div>
              <Link href={item.href}>
                <strong>{item.title}</strong>
                <ArrowUpRight size={12} />
              </Link>
              {!compact && <p>{item.description}</p>}
              <span>
                {item.category} ·{' '}
                <time dateTime={item.createdAt}>
                  {displayDate(item.createdAt, state.preferences)}
                </time>{' '}
                · Demo
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
