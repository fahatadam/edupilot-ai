import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { aiRequestSchema } from '@edupilot/validators';
import type { AgentId, AiConversation, AiMessage, AiReply } from '@edupilot/types';
import type { StudentIdentity } from '../../common/http/request';
import { DatabaseService } from '../../database/database.service';
import { AiEngineClient } from '../../integrations/ai-engine/ai-engine.client';
import { StudentsService } from '../students/students.service';
@Injectable()
export class AiService {
  constructor(
    private db: DatabaseService,
    private engine: AiEngineClient,
    private students: StudentsService,
  ) {}
  conversations(s: StudentIdentity, agent: AgentId) {
    return this.db
      .forStudent(s)
      .request<AiConversation[]>(
        'ai_conversations?student_id=eq.' +
          s.id +
          '&agent=eq.' +
          agent +
          '&select=id,agent,title,created_at&order=created_at.desc&limit=100',
      );
  }
  private async owned(s: StudentIdentity, id: string) {
    const rows = await this.db
      .forStudent(s)
      .request<AiConversation[]>(
        'ai_conversations?id=eq.' +
          id +
          '&student_id=eq.' +
          s.id +
          '&select=id,agent,title,created_at',
      );
    if (!rows[0]) throw new NotFoundException('Conversation not found.');
    return rows[0];
  }
  async messages(s: StudentIdentity, id: string) {
    await this.owned(s, id);
    const rows = await this.db
      .forStudent(s)
      .request<AiMessage[]>(
        'ai_messages?conversation_id=eq.' +
          id +
          '&select=id,role,content,created_at&order=sequence.desc&limit=200',
      );
    return rows.reverse();
  }
  async ask(
    s: StudentIdentity,
    data: z.infer<typeof aiRequestSchema>,
    requestId: string,
  ): Promise<AiReply> {
    const writer = this.db.forAiWrites();
    let history: AiMessage[] = [];
    if (data.conversationId) {
      const thread = await this.owned(s, data.conversationId);
      if (thread.agent !== data.agent) throw new NotFoundException('Conversation not found.');
      history = (await this.messages(s, data.conversationId)).slice(-20);
    }
    const profile = await this.students.profile(s);
    const response = await this.engine.respond(
      {
        studentId: s.id,
        agent: data.agent,
        message: data.message,
        history: history.map((m) => ({ role: m.role, content: m.content })),
        context: { studyLevel: profile.study_level, careerGoal: profile.career_goal },
      },
      requestId,
    );
    return writer.request<AiReply>('rpc/append_ai_turn', 'POST', {
      p_student_id: s.id,
      p_conversation_id: data.conversationId ?? null,
      p_agent: data.agent,
      p_user_content: data.message,
      p_assistant_content: response.content,
      p_provider: response.provider,
      p_model: response.model,
    });
  }

  /**
   * Authenticates conversation ownership and returns an incremental stream of
   * normalized AI events from FastAPI without buffering the full response.
   * Aborting `signal` cancels the upstream FastAPI stream immediately.
   */
  async prepareAndStream(
    s: StudentIdentity,
    data: z.infer<typeof aiRequestSchema>,
    requestId: string,
    signal?: AbortSignal,
  ) {
    let history: AiMessage[] = [];
    if (data.conversationId) {
      const thread = await this.owned(s, data.conversationId);
      if (thread.agent !== data.agent) throw new NotFoundException('Conversation not found.');
      history = (await this.messages(s, data.conversationId)).slice(-20);
    }
    const profile = await this.students.profile(s);
    return this.engine.stream(
      {
        studentId: s.id,
        agent: data.agent,
        message: data.message,
        conversationId: data.conversationId,
        history: history.map((m) => ({ role: m.role, content: m.content })),
        context: { studyLevel: profile.study_level, careerGoal: profile.career_goal },
      },
      requestId,
      signal,
    );
  }
}
