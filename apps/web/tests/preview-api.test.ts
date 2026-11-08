import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreviewApi } from '../lib/preview/student-api';
import { previewCourses, previewProfile } from '../lib/preview/fixtures';

const fetchMock = vi.fn();
const profileInput = {
  full_name: previewProfile.full_name,
  university_id: previewProfile.university_id,
  programme_id: previewProfile.programme_id,
  study_level: previewProfile.study_level,
  career_goal: previewProfile.career_goal,
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  expect(fetchMock).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe('Local frontend workspace', () => {
  it('keeps profile changes and snapshots isolated between workspaces', async () => {
    const first = createPreviewApi();
    const second = createPreviewApi();
    await first.saveProfile({ ...profileInput, full_name: 'Preview Student' });
    expect((await first.dashboard()).profile.full_name).toBe('Preview Student');
    expect((await second.profile()).full_name).toBe('Amina Yusuf');
    const snapshot = await first.profile();
    snapshot.full_name = 'Mutated snapshot';
    expect((await first.profile()).full_name).toBe('Preview Student');
  });

  it('validates local profile fields and university/programme relationships', async () => {
    const api = createPreviewApi();
    await expect(api.saveProfile({ ...profileInput, full_name: '' })).rejects.toThrow();
    await expect(
      api.saveProfile({ ...profileInput, university_id: '10000000-0000-4000-8000-000000000004' }),
    ).rejects.toThrow('selected university');
    expect((await api.profile()).full_name).toBe('Amina Yusuf');
  });

  it('selects courses locally without duplicate counts or unknown courses', async () => {
    const api = createPreviewApi();
    const course = previewCourses[0]!;
    await Promise.all([api.enroll(course.id), api.enroll(course.id)]);
    expect((await api.dashboard()).enrolledCourses).toBe(1);
    expect(await api.enrollments()).toEqual([course.id]);
    await expect(api.enroll('20000000-0000-4000-8000-000000000099')).rejects.toMatchObject({
      status: 404,
    });
    expect((await createPreviewApi().dashboard()).enrolledCourses).toBe(0);
  });

  it('supports validated local portfolio creation, visibility and deletion', async () => {
    const api = createPreviewApi();
    const initial = (await api.portfolio()).length;
    await expect(
      api.createPortfolio({
        title: 'Unsafe project',
        description: 'Example description',
        project_url: 'javascript:alert(1)',
        visibility: 'public',
      }),
    ).rejects.toThrow();
    const item = await api.createPortfolio({
      title: 'Preview project',
      description: 'A fictional project for testing the form.',
      project_url: null,
      visibility: 'public',
    });
    expect((await api.portfolio())[0]).toMatchObject({ id: item.id, visibility: 'public' });
    expect((await api.dashboard()).portfolioItems).toBe(initial + 1);
    await api.deletePortfolio(item.id);
    expect((await api.dashboard()).portfolioItems).toBe(initial);
    await expect(api.deletePortfolio(item.id)).rejects.toMatchObject({ status: 404 });
  });

  it('stores only locally entered user messages and never generates AI output', async () => {
    const api = createPreviewApi();
    expect(await api.conversations('edututor')).toEqual([]);
    await expect(api.ask({ agent: 'edututor', message: 'Explain a topic' })).rejects.toMatchObject({
      code: 'AI_DISCONNECTED',
    });
    const first = await api.saveMessage({ agent: 'edututor', message: '  My example question  ' });
    await api.saveMessage({
      agent: 'edututor',
      message: 'A follow-up question',
      conversationId: first.conversationId,
    });
    expect((await api.messages(first.conversationId)).map((message) => message.role)).toEqual([
      'user',
      'user',
    ]);
    expect((await api.messages(first.conversationId))[0]?.content).toBe('My example question');
    expect((await api.dashboard()).conversations).toBe(1);
    expect(await api.conversations('mentor')).toEqual([]);
    await expect(
      api.saveMessage({
        agent: 'mentor',
        message: 'Another question',
        conversationId: first.conversationId,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(api.saveMessage({ agent: 'edututor', message: '   ' })).rejects.toThrow();
  });
});
