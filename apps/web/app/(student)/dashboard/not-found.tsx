import Link from 'next/link';
import { Button } from '@edupilot/ui';
import { Empty, PageHeader, Panel } from '@/components/dashboard/primitives';
export default function NotFound() {
  return (
    <>
      <PageHeader
        eyebrow="A DIFFERENT DIRECTION"
        title="This page isn’t in your workspace."
        description="The course, lesson or module you’re looking for could not be found."
      />
      <Panel>
        <Empty
          title="Let’s get you back on track"
          description="Explore the dashboard or choose another sample course."
        >
          <Button asChild>
            <Link href="/dashboard">Back to Dashboard</Link>
          </Button>
        </Empty>
      </Panel>
    </>
  );
}
