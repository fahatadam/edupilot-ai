'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Send, Plus, BookOpen, Compass, ShieldCheck, Paperclip } from 'lucide-react';
import type { AgentId } from '@edupilot/types';
import { Button, Textarea, Card, Alert, Badge, EmptyState } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { LoadingState, ErrorState } from '@/components/query-state';
import { useWorkspace } from '@/hooks/use-api';
export function Conversation({ agent }: { agent: AgentId }) {
  const { api, previewApi } = useWorkspace();
  const client = useQueryClient();
  const [active, setActive] = useState<string>(),
    [draft, setDraft] = useState('');
  const tutor = agent === 'edututor';
  const threads = useQuery({
    queryKey: ['conversations', agent],
    queryFn: () => api.conversations(agent),
  });
  const history = useQuery({
    queryKey: ['messages', active],
    queryFn: () => api.messages(active!),
    enabled: !!active,
  });
  const send = useMutation({
    mutationFn: () =>
      (previewApi ? previewApi.saveMessage : api.ask)({
        agent,
        message: draft,
        conversationId: active,
      }),
    onSuccess: async (response) => {
      setDraft('');
      setActive(response.conversationId);
      await client.invalidateQueries({ queryKey: ['messages', response.conversationId] });
      await client.invalidateQueries({ queryKey: ['conversations', agent] });
      await client.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const valid = draft.trim().length > 0 && draft.length <= 8000;
  return (
    <>
      <PageHeading
        eyebrow={tutor ? 'MAKE LEARNING CLICK' : 'FIND YOUR DIRECTION'}
        title={tutor ? 'EduTutor.' : 'Your EduPilot Mentor.'}
        description={
          tutor
            ? 'Ask questions, work through ideas and deepen your understanding.'
            : 'Connect your academic goals with a practical path forward.'
        }
      >
        <Badge>
          <ShieldCheck size={13} />
          {previewApi ? 'Local conversation preview' : 'Private conversation'}
        </Badge>
      </PageHeading>
      {previewApi && (
        <Alert>
          Try the conversation layout and composer. Messages stay in this preview; AI responses are
          disconnected.
        </Alert>
      )}
      <div className="conversation-layout">
        <Card className="thread-list">
          <Button
            variant="secondary"
            disabled={send.isPending}
            onClick={() => {
              setActive(undefined);
              send.reset();
              setDraft('');
            }}
          >
            <Plus size={16} />
            New conversation
          </Button>
          <h3>Your conversations</h3>
          {threads.isPending ? (
            <p role="status">Loading conversations…</p>
          ) : threads.isError ? (
            <ErrorState error={threads.error} retry={() => void threads.refetch()} />
          ) : threads.data.length ? (
            threads.data.map((t) => (
              <button
                className={'thread-item ' + (active === t.id ? 'active' : '')}
                key={t.id}
                disabled={send.isPending}
                onClick={() => {
                  setActive(t.id);
                  send.reset();
                }}
              >
                {t.title}
              </button>
            ))
          ) : (
            <p className="muted">Your conversations will appear here.</p>
          )}
        </Card>
        <Card className="chat-panel">
          <div className="chat-content" aria-live="polite">
            {!active ? (
              <div className="chat-welcome">
                <span className="tool-icon">{tutor ? <BookOpen /> : <Compass />}</span>
                <h2>
                  {tutor
                    ? 'What would you like to understand?'
                    : 'What would you like to work towards?'}
                </h2>
                <p>
                  {previewApi
                    ? 'Choose a suggested question or write a message to explore the interface.'
                    : tutor
                      ? 'Bring a concept or a question. We’ll take it one step at a time.'
                      : 'Tell your Mentor about your interests, studies or career goals.'}
                </p>
                <div className="suggestion-grid">
                  {(tutor
                    ? [
                        'Help me understand a difficult concept',
                        'How can I revise more effectively?',
                      ]
                    : ['Help me plan my semester', 'How can I explore a career direction?']
                  ).map((text) => (
                    <Button key={text} variant="secondary" onClick={() => setDraft(text)}>
                      {text}
                    </Button>
                  ))}
                </div>
              </div>
            ) : history.isPending ? (
              <LoadingState />
            ) : history.isError ? (
              <ErrorState error={history.error} retry={() => void history.refetch()} />
            ) : history.data.length ? (
              history.data.map((m) => (
                <div key={m.id} className={'message message-' + m.role}>
                  <small>{m.role === 'user' ? 'You' : tutor ? 'EduTutor' : 'Mentor'}</small>
                  <p>{m.content}</p>
                </div>
              ))
            ) : (
              <EmptyState title="No messages yet." description="Send your first question below." />
            )}
            {send.isPending && (
              <p role="status" className="muted">
                {previewApi ? 'Adding your preview message…' : 'Preparing your response…'}
              </p>
            )}
          </div>
          {send.isError && <Alert variant="error">{send.error.message}</Alert>}
          {previewApi && send.isSuccess && (
            <Alert>Message added to this preview only. No AI response is generated.</Alert>
          )}
          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid && !send.isPending) send.mutate();
            }}
          >
            <Textarea
              aria-label={tutor ? 'Message EduTutor' : 'Message your Mentor'}
              placeholder={
                tutor ? 'Ask a question about your studies…' : 'Tell me about your goals…'
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={8000}
              disabled={send.isPending}
            />
            <div className="composer-actions">
              <span className="muted">{draft.length}/8,000</span>
              <Button
                disabled
                title="Document uploads and retrieval are coming soon."
                variant="ghost"
                size="small"
              >
                <Paperclip size={16} />
                Materials: coming soon
              </Button>
              <Button type="submit" size="small" disabled={!valid || send.isPending}>
                <Send size={16} />
                {send.isPending ? 'Sending…' : 'Send'}
              </Button>
            </div>
          </form>
          <p className="chat-disclaimer">
            {previewApi
              ? 'AI responses, document retrieval, generated quizzes and roadmap tools are unavailable in this frontend preview.'
              : 'AI can make mistakes. Verify important information. Document retrieval, generated quizzes and roadmap tools are coming soon.'}
          </p>
        </Card>
      </div>
    </>
  );
}
