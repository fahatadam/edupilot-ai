'use client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { EmptyState } from '@edupilot/ui';
export interface LearningProgressDatum {
  label: string;
  completedLessons: number;
}
export function LearningProgressChart({ data }: { data: LearningProgressDatum[] }) {
  if (!data.length)
    return (
      <EmptyState
        title="Your progress will appear here."
        description="Learning activity charts become available when lesson tracking is introduced."
      />
    );
  return (
    <figure aria-label="Completed lessons by course">
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="#E4EAF2" />
          <XAxis dataKey="label" tick={{ fill: '#62738A', fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fill: '#62738A', fontSize: 11 }} />
          <Tooltip />
          <Bar
            dataKey="completedLessons"
            name="Completed lessons"
            fill="#2864DC"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
      <figcaption className="sr-only">
        {data.map((d) => d.label + ': ' + d.completedLessons + ' completed lessons').join('; ')}
      </figcaption>
    </figure>
  );
}
