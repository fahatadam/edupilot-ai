'use client';
import { Button } from '@edupilot/ui';
import { Empty, PageHeader, Panel } from '@/components/dashboard/primitives';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeader
        eyebrow="LET’S TRY THAT AGAIN"
        title="This view needs another moment."
        description="The frontend workspace couldn’t display this page."
      />
      <Panel>
        <Empty
          title="A small interruption"
          description="Try loading the view again. Your local workspace state stays in memory."
        >
          <Button onClick={reset}>Try again</Button>
        </Empty>
      </Panel>
    </>
  );
}
