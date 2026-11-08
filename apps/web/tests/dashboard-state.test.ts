import { describe, expect, it } from 'vitest';
import {
  courseProgress,
  dashboardReducer,
  initialDashboardState,
  portfolioCompleteness,
  profileCompleteness,
} from '../lib/dashboard/state';
import { chatSchema, optionalWebUrl, profileSchema } from '../lib/dashboard/validation';

describe('Local student dashboard state', () => {
  it('creates isolated fixtures and resets edits without persisting them', () => {
    const first = initialDashboardState(),
      second = initialDashboardState();
    first.portfolio.projects[0]!.title = 'Local edit';
    expect(second.portfolio.projects[0]!.title).toBe('Campus Study Planner');
    const reset = dashboardReducer(first, { type: 'reset' });
    expect(reset.portfolio.projects[0]!.title).toBe('Campus Study Planner');
    expect(reset).not.toBe(second);
  });

  it('derives profile and portfolio completion from populated fields', () => {
    const state = initialDashboardState();
    const incomplete = profileCompleteness(state.student);
    expect(incomplete).toBeLessThan(100);
    expect(profileCompleteness({ ...state.student, phone: '+234 800 000 0000' })).toBe(100);
    expect(portfolioCompleteness({ ...state.portfolio, projects: [] })).toBeLessThan(
      portfolioCompleteness(state.portfolio),
    );
  });

  it('enrols only once and rejects unknown courses', () => {
    const state = initialDashboardState();
    const action = {
      type: 'enroll' as const,
      courseId: 'data-storytelling',
      timestamp: new Date().toISOString(),
    };
    const enrolled = dashboardReducer(state, action);
    expect(enrolled.enrollments).toHaveLength(state.enrollments.length + 1);
    expect(dashboardReducer(enrolled, action)).toBe(enrolled);
    expect(dashboardReducer(state, { ...action, courseId: 'unknown' })).toBe(state);
  });

  it('keeps completion idempotent and reversible, with progress shared across pages', () => {
    const state = initialDashboardState();
    const action = {
      type: 'lesson' as const,
      courseId: 'python-foundations',
      lessonId: 'python-foundations-3',
      complete: true,
      timestamp: new Date().toISOString(),
    };
    const complete = dashboardReducer(dashboardReducer(state, action), action);
    expect(courseProgress('python-foundations', state)).toBe(50);
    expect(courseProgress('python-foundations', complete)).toBe(75);
    expect(
      courseProgress(
        'python-foundations',
        dashboardReducer(complete, { ...action, complete: false }),
      ),
    ).toBe(50);
    expect(dashboardReducer(state, { ...action, lessonId: 'not-a-lesson' })).toBe(state);
  });

  it('advances the roadmap in order and never skips ahead', () => {
    const state = initialDashboardState();
    expect(dashboardReducer(state, { type: 'roadmap-complete', id: 'portfolio' })).toBe(state);
    const next = dashboardReducer(state, { type: 'roadmap-complete', id: 'skills' });
    expect(next.roadmap.find((item) => !item.completed)?.id).toBe('projects');
  });

  it('marks and deletes notifications independently', () => {
    const state = initialDashboardState();
    const read = dashboardReducer(state, { type: 'notification-read', id: 'notification-1' });
    expect(read.notifications.find((item) => item.id === 'notification-1')?.read).toBe(true);
    expect(read.notifications.find((item) => item.id === 'notification-2')?.read).toBe(false);
    expect(
      dashboardReducer(read, { type: 'notification-read' }).notifications.every(
        (item) => item.read,
      ),
    ).toBe(true);
    expect(
      dashboardReducer(state, { type: 'notification-delete', id: 'notification-1' }).notifications,
    ).toHaveLength(3);
  });

  it('does not recreate a deleted conversation when a delayed reply arrives', () => {
    const state = initialDashboardState();
    const deleted = dashboardReducer(state, { type: 'conversation-delete', id: 'chat-recursion' });
    const replied = dashboardReducer(deleted, {
      type: 'message',
      conversationId: 'chat-recursion',
      value: {
        id: 'delayed',
        role: 'assistant',
        content: 'Prepared example',
        createdAt: new Date().toISOString(),
      },
    });
    expect(replied.conversations.some((item) => item.id === 'chat-recursion')).toBe(false);
  });

  it('validates optional URLs, chat length and academic dates', () => {
    expect(optionalWebUrl.safeParse('').success).toBe(true);
    expect(optionalWebUrl.safeParse('https://example.test/project').success).toBe(true);
    expect(optionalWebUrl.safeParse('javascript:alert(1)').success).toBe(false);
    expect(chatSchema.safeParse('  ').success).toBe(false);
    expect(chatSchema.safeParse('a'.repeat(4001)).success).toBe(false);
    const state = initialDashboardState();
    expect(profileSchema.safeParse(state.student).success).toBe(true);
    expect(profileSchema.safeParse({ ...state.student, phone: '+-------' }).success).toBe(false);
    expect(profileSchema.safeParse({ ...state.student, graduationYear: 2020 }).success).toBe(false);
  });
});
