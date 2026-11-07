export interface StudentProfileCompleted {
  type: 'student.profile.completed';
  studentId: string;
  occurredAt: string;
}
// Event payloads must contain identifiers, not private prompts, grades or document text.
