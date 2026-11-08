'use client';

import { useMemo, useState } from 'react';
import { Activity, Search, ArrowLeft, ArrowRight } from 'lucide-react';
import { Button, Input, Select } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Chip,
  DemoLabel,
  Empty,
  PageHeader,
  Panel,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { ActivityTimeline } from '@/components/dashboard/activity-timeline';
import { activityFilters } from '@/data/mockActivities';

export function StudentActivity() {
  const { state } = useDashboard();
  const [filter, setFilter] = useState<string>('All'),
    [search, setSearch] = useState(''),
    [sort, setSort] = useState('newest'),
    [page, setPage] = useState(1);
  const filtered = useMemo(
    () =>
      state.activities
        .filter(
          (item) =>
            (filter === 'All' || item.category === filter) &&
            `${item.title} ${item.description}`.toLowerCase().includes(search.toLowerCase()),
        )
        .sort((a, b) =>
          sort === 'newest'
            ? b.createdAt.localeCompare(a.createdAt)
            : a.createdAt.localeCompare(b.createdAt),
        ),
    [state.activities, filter, search, sort],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  return (
    <div className="d-activity-page">
      <PageHeader
        eyebrow="THE STEPS ADD UP"
        title="My Activity"
        description="A timeline of your sample learning, project work and local frontend interactions."
      >
        <Chip tone="neutral">
          <Activity size={13} />
          {state.activities.length} demonstration activities
        </Chip>
      </PageHeader>
      <div className="d-activity-summary">
        {activityFilters.slice(1).map((category) => (
          <button
            key={category}
            onClick={() => {
              setFilter(category);
              setPage(1);
            }}
            aria-pressed={filter === category}
          >
            <strong>{state.activities.filter((item) => item.category === category).length}</strong>
            <span>{category}</span>
            <small>Sample activity</small>
          </button>
        ))}
      </div>
      <Panel>
        <SectionHeader title="Your journey, one step at a time" />
        <div className="d-activity-filter-row">
          <fieldset>
            <legend className="sr-only">Filter activity</legend>
            {activityFilters.map((category) => (
              <button
                key={category}
                aria-pressed={filter === category}
                onClick={() => {
                  setFilter(category);
                  setPage(1);
                }}
              >
                {category}
              </button>
            ))}
          </fieldset>
          <Select
            aria-label="Sort activity"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
        </div>
        <div className="d-search-input d-activity-search">
          <Search size={16} />
          <Input
            aria-label="Search activity"
            placeholder="Search your sample timeline"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {filtered.length ? (
          <ActivityTimeline activities={filtered.slice((page - 1) * 6, page * 6)} />
        ) : (
          <Empty title="No activity matches" description="Try another category or search term.">
            <Button
              variant="secondary"
              onClick={() => {
                setFilter('All');
                setSearch('');
                setPage(1);
              }}
            >
              Reset activity filters
            </Button>
          </Empty>
        )}
        {pages > 1 && (
          <nav className="d-pagination" aria-label="Activity pagination">
            <Button
              variant="secondary"
              size="small"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ArrowLeft size={13} />
              Previous
            </Button>
            <span>
              Page {page} of {pages}
            </span>
            <Button
              variant="secondary"
              size="small"
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
            >
              Next
              <ArrowRight size={13} />
            </Button>
          </nav>
        )}
      </Panel>
      <DemoLabel>
        Fictional historical activity and local interactions. No real AI sessions or account
        workflows.
      </DemoLabel>
    </div>
  );
}
