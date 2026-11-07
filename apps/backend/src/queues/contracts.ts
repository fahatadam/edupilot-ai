export type JobKind = 'document-ingestion' | 'notification-delivery';
export interface StudentJob {
  kind: JobKind;
  studentId: string;
  requestId: string;
  resourceId: string;
}
export interface JobDispatcher {
  enqueue(job: StudentJob): Promise<void>;
}
// No worker runs yet. Add a durable queue and retry/idempotency policy with the first background workflow.
