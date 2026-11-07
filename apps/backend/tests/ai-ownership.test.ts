import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const { AiService } =
  require('../dist/modules/ai/ai.service.js') as typeof import('../dist/modules/ai/ai.service');
type Dependencies = ConstructorParameters<typeof AiService>;
const student = {
  id: '20000000-0000-4000-8000-000000000001',
  token: 'test-only-access-token',
  role: 'student' as const,
};
const conversationId = '40000000-0000-4000-8000-000000000001';

function fixture() {
  const read = vi.fn().mockResolvedValue([]),
    write = vi.fn();
  const db = {
    forStudent: vi.fn().mockReturnValue({ request: read }),
    forAiWrites: vi.fn().mockReturnValue({ request: write }),
  };
  const engine = { respond: vi.fn() };
  const students = { profile: vi.fn().mockResolvedValue({ study_level: 300, career_goal: null }) };
  const service = new AiService(
    db as unknown as Dependencies[0],
    engine as unknown as Dependencies[1],
    students as unknown as Dependencies[2],
  );
  return { service, read, write, engine, students };
}

describe('Private student AI orchestration', () => {
  it('rejects unavailable or foreign conversations before calling a model', async () => {
    const { service, read, engine } = fixture();
    await expect(
      service.ask(
        student,
        { agent: 'edututor', message: 'Test question', conversationId },
        'test-request',
      ),
    ).rejects.toThrow('Conversation not found');
    expect(read).toHaveBeenCalledWith(expect.stringContaining('student_id=eq.' + student.id));
    expect(engine.respond).not.toHaveBeenCalled();
  });

  it('rejects a conversation belonging to a different agent', async () => {
    const { service, read, engine } = fixture();
    read.mockResolvedValue([
      {
        id: conversationId,
        agent: 'mentor',
        title: 'Test fixture',
        created_at: '2026-11-07T12:00:00Z',
      },
    ]);
    await expect(
      service.ask(
        student,
        { agent: 'edututor', message: 'Test question', conversationId },
        'test-request',
      ),
    ).rejects.toThrow('Conversation not found');
    expect(engine.respond).not.toHaveBeenCalled();
  });

  it('does not persist an apparent completed turn when generation fails', async () => {
    const { service, write, engine, students } = fixture();
    engine.respond.mockRejectedValue(new Error('Test provider failure'));
    await expect(
      service.ask(student, { agent: 'mentor', message: 'Test question' }, 'test-request'),
    ).rejects.toThrow('Test provider failure');
    expect(students.profile).toHaveBeenCalledWith(student);
    expect(engine.respond).toHaveBeenCalledWith(
      expect.objectContaining({ studentId: student.id }),
      'test-request',
    );
    expect(write).not.toHaveBeenCalled();
  });
});
