import { describe, it, expect } from 'vitest';
import { aiRequestSchema, portfolioSchema, validateUpload, onboardingSchema } from '../src';
describe('Untrusted browser input', () => {
  it('rejects browser-supplied student identity', () => {
    expect(
      aiRequestSchema.safeParse({
        agent: 'edututor',
        message: 'Hello',
        studentId: '20000000-0000-4000-8000-000000000001',
      }).success,
    ).toBe(false);
  });
  it('rejects empty prompts and unknown agents', () => {
    expect(aiRequestSchema.safeParse({ agent: 'unknown', message: '' }).success).toBe(false);
  });
  it('rejects executable links in public portfolios', () => {
    expect(
      portfolioSchema.safeParse({
        title: 'Test project',
        description: 'A useful description',
        project_url: 'javascript:alert(1)',
        visibility: 'public',
      }).success,
    ).toBe(false);
  });
  it('requires academic details before completing onboarding', () => {
    expect(
      onboardingSchema.safeParse({
        full_name: 'Test Student',
        university_id: null,
        programme_id: null,
        study_level: null,
        career_goal: null,
      }).success,
    ).toBe(false);
  });
  it('rejects unsupported files and oversized documents', () => {
    expect(
      validateUpload({ name: 'code.exe', type: 'application/octet-stream', size: 100 }),
    ).not.toBeNull();
    expect(
      validateUpload({ name: 'notes.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 }),
    ).not.toBeNull();
  });
});
