'use client';

import Link from 'next/link';
import { Check, ArrowRight, Flag, CircleCheck, ChevronRight } from 'lucide-react';
import { Button } from '@edupilot/ui';
import { useDashboard } from './dashboard-provider';
import { Chip, ProgressBar, SectionHeader } from './primitives';

export function Roadmap({ detailed = false }: { detailed?: boolean }) {
  const { state, completeMilestone } = useDashboard();
  const completed = state.roadmap.filter((item) => item.completed).length;
  const current = state.roadmap.find((item) => !item.completed);
  const progress = Math.round((completed / state.roadmap.length) * 100);
  return (
    <div className={`d-roadmap ${detailed ? 'd-roadmap-detailed' : ''}`} id="roadmap">
      <SectionHeader
        title="Your Personal Development Roadmap"
        description="A sample direction, shaped one milestone at a time."
        href={detailed ? undefined : '/dashboard/mentor#roadmap'}
        action="View My Roadmap"
      >
        <Chip tone="blue">
          {completed} of {state.roadmap.length} milestones
        </Chip>
      </SectionHeader>
      <ol className="d-roadmap-steps">
        {state.roadmap.map((item, index) => (
          <li
            key={item.id}
            className={
              item.completed
                ? 'd-milestone-complete'
                : item.id === current?.id
                  ? 'd-milestone-current'
                  : ''
            }
          >
            <span className="d-milestone-marker">
              {item.completed ? <Check size={15} /> : index + 1}
            </span>
            <div>
              <span className="d-milestone-state">
                {item.completed
                  ? 'Completed · sample'
                  : item.id === current?.id
                    ? 'Your current focus'
                    : 'Coming up'}
              </span>
              <h3>{item.title}</h3>
              {detailed && <p>{item.description}</p>}
              {detailed && (
                <Link className="d-text-link" href={item.href}>
                  {item.action}
                  <ChevronRight size={14} />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="d-roadmap-next">
        <span className="d-roadmap-next-icon">
          {current ? <Flag size={19} /> : <CircleCheck size={19} />}
        </span>
        <div>
          <strong>{current ? 'A good next step' : 'You explored every sample milestone'}</strong>
          <p>
            {current?.description ??
              'Review your roadmap and choose what you want to practise next.'}
          </p>
        </div>
        {current && (
          <Button asChild variant="secondary" size="small">
            <Link href={current.href}>
              {current.action}
              <ArrowRight size={14} />
            </Link>
          </Button>
        )}
      </div>
      {detailed && (
        <div className="d-roadmap-completion">
          <div>
            <ProgressBar value={progress} label="Demonstration roadmap progress" />
            <p>
              {progress}% sample progress · No skills assessment or real milestone verification.
            </p>
          </div>
          {current && (
            <Button variant="secondary" size="small" onClick={() => completeMilestone(current.id)}>
              <Check size={14} />
              Mark demo milestone complete
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
