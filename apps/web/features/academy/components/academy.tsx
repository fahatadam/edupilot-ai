'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Search } from 'lucide-react';
import { Card, Input, Select, Button, EmptyState, Alert, Badge } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { LoadingState, ErrorState } from '@/components/query-state';
import { useWorkspace } from '@/hooks/use-api';
export function Academy() {
  const { api, previewApi } = useWorkspace();
  const client = useQueryClient();
  const [search, setSearch] = useState(''),
    [level, setLevel] = useState('all'),
    [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['courses'], queryFn: api.courses });
  const selected = useQuery({
    queryKey: ['preview-enrollments'],
    queryFn: () => previewApi?.enrollments() ?? Promise.resolve([]),
    enabled: !!previewApi,
  });
  const enroll = useMutation({
    mutationFn: api.enroll,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['dashboard'] });
      if (previewApi) await client.invalidateQueries({ queryKey: ['preview-enrollments'] });
    },
  });
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const filtered = q.data.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) &&
      (level === 'all' || c.skill_level === level),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  return (
    <>
      <PageHeading
        eyebrow="SKILLS THAT OPEN DOORS"
        title="Learning Academy."
        description={
          previewApi
            ? 'Explore fictional course examples. Try search, filters and local course selection.'
            : 'Build practical skills, one lesson and one project at a time.'
        }
      />
      <div className="filter-bar">
        <Search size={18} />
        <Input
          aria-label="Search courses"
          placeholder="Search courses"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter by course level"
          value={level}
          onChange={(e) => {
            setLevel(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
      </div>
      {enroll.isError && <Alert variant="error">{enroll.error.message}</Alert>}
      {enroll.isSuccess && (
        <Alert variant="success">
          {previewApi
            ? 'Course selected in this preview only. No enrolment has been created.'
            : 'You’re enrolled. Lesson delivery is coming soon.'}
        </Alert>
      )}
      {!filtered.length ? (
        <EmptyState
          title={
            q.data.length ? 'No matching courses.' : 'Your next learning opportunity is on its way.'
          }
          description={
            q.data.length
              ? 'Try a different search or skill level.'
              : 'The pilot course catalogue is being prepared. Published courses will appear here.'
          }
        />
      ) : (
        <div className="tool-grid">
          {filtered.slice((page - 1) * 6, page * 6).map((c) => (
            <Card className="tool-card" key={c.id}>
              <span className="tool-icon">
                <GraduationCap />
              </span>
              <Badge>{c.skill_level}</Badge>
              <h3>{c.title}</h3>
              <p>{c.description}</p>
              <Button
                disabled={enroll.isPending || !!selected.data?.includes(c.id)}
                onClick={() => enroll.mutate(c.id)}
              >
                {selected.data?.includes(c.id)
                  ? 'Selected in preview'
                  : enroll.isPending
                    ? previewApi
                      ? 'Selecting…'
                      : 'Enrolling…'
                    : 'Enrol in course'}
              </Button>
            </Card>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button variant="secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
      <p className="fine-print">
        {previewApi
          ? 'Example course catalogue for design review. Lessons, quizzes and progress tracking are coming soon.'
          : 'Course enrolment is available. Lessons, quizzes and progress tracking are coming soon.'}
      </p>
    </>
  );
}
