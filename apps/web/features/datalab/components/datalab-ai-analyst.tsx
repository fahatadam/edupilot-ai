'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Copy,
  Database,
  Info,
  MessageSquareText,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button, Select, Textarea } from '@edupilot/ui';
import { Chip, Empty, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { datalabIdentifier, useDataLab } from '@/features/datalab/datalab-context';
import {
  frequencyDistribution,
  numericValues,
  pearsonCorrelation,
  summarize,
} from '@/features/datalab/statistics';

const suggestedPrompts = [
  'Summarise this dataset.',
  'Identify unusual patterns.',
  'Explain the correlation between these variables.',
  'Recommend a suitable statistical test.',
  'Interpret my regression results.',
  'Create an academic explanation of these findings.',
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export function DataLabAiAnalyst() {
  const workspace = useDataLab();
  const datasets = workspace.state.datasets;
  const conversations = workspace.state.conversations;
  const [datasetId, setDatasetId] = useState(
    workspace.state.activeDatasetId || datasets[0]?.id || '',
  );
  const dataset = datasets.find((item) => item.id === datasetId);
  const [conversationId, setConversationId] = useState(conversations[0]?.id ?? '');
  const conversation = conversations.find((item) => item.id === conversationId);
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const datasetSummary = useMemo(() => {
    if (!dataset) return [];
    return dataset.columns
      .filter((column) => column.type === 'number' || column.type === 'integer')
      .map((column) => {
        const numeric = numericValues(dataset.records, column.name);
        const summary = summarize(numeric.values, numeric.missing);
        return {
          name: column.name,
          mean: summary.mean,
          min: summary.min,
          max: summary.max,
          count: summary.count,
        };
      });
  }, [dataset]);

  const correlationPreview = useMemo(() => {
    if (!dataset) return null;
    const numeric = dataset.columns.filter(
      (column) => column.type === 'number' || column.type === 'integer',
    );
    if (numeric.length < 2) return null;
    const first = numeric[0]!.name;
    const second = numeric[1]!.name;
    const result = pearsonCorrelation(
      numericValues(dataset.records, first).values,
      numericValues(dataset.records, second).values,
    );
    return { first, second, result };
  }, [dataset]);

  const textDistribution = useMemo(() => {
    if (!dataset) return null;
    const column = dataset.columns.find((item) => item.type === 'text');
    if (!column) return null;
    return {
      column: column.name,
      bins: frequencyDistribution(
        dataset.records.map((record) => record[column.name] ?? null),
        5,
      ),
    };
  }, [dataset]);

  function startConversation() {
    if (!dataset) return;
    const next = workspace.createConversation(`New analysis · ${dataset.name}`, dataset.id);
    setConversationId(next.id);
    setFeedback('Started a new local conversation. No AI response has been generated.');
    setError('');
  }

  function sendMessage() {
    const content = draft.trim();
    if (!content) {
      setError('Type a question about the selected dataset first.');
      return;
    }
    if (!dataset) {
      setError('Choose a dataset before asking a question.');
      return;
    }
    let target = conversation;
    if (!target) {
      target = workspace.createConversation(`Analysis · ${dataset.name}`, dataset.id);
      setConversationId(target.id);
    }
    workspace.addMessage(target.id, {
      id: datalabIdentifier('message'),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
      datasetId: dataset.id,
    });
    workspace.addMessage(target.id, {
      id: datalabIdentifier('message'),
      role: 'system',
      content:
        'AI Data Analyst is not connected in this frontend preview, so no answer was generated. Your question was saved locally. The right panel shows deterministic dataset facts computed in your browser; connect the NestJS gateway and FastAPI intelligence service to generate real explanations.',
      createdAt: new Date().toISOString(),
      datasetId: dataset.id,
      kind: 'limitation',
    });
    setDraft('');
    setError('');
    setFeedback('Saved your question locally. AI interpretation is not connected yet.');
  }

  function deleteConversation(id: string) {
    workspace.deleteConversation(id);
    if (conversationId === id) {
      setConversationId(conversations.find((item) => item.id !== id)?.id ?? '');
    }
    setFeedback('Deleted the local conversation.');
  }

  async function copyAnswer(content: string) {
    try {
      await window.navigator.clipboard.writeText(content);
      setFeedback('Copied the message text.');
    } catch {
      setFeedback('Clipboard access was unavailable in this browser.');
    }
  }

  return (
    <DataLabLayout
      eyebrow="DATALAB · AI DATA ANALYST"
      title="AI Data Analyst"
      description="Meet your AI Data Analyst. Explore datasets through conversation once the EduPilot intelligence layer is connected. In this preview, questions are stored locally and deterministic facts are calculated from the sample data."
      breadcrumb="AI Data Analyst"
      actions={
        <Button type="button" onClick={startConversation}>
          <Plus size={15} aria-hidden="true" />
          New conversation
        </Button>
      }
    >
      <div className="dl-analyst-banner" role="note">
        <Info size={16} aria-hidden="true" />
        <p>
          AI interpretation is not connected in this preview. Nothing in this conversation is
          generated by a language model. Deterministic statistics in the context panel are
          calculated from the fictional sample rows in your browser.
        </p>
      </div>

      {error && (
        <div className="dl-alert dl-alert-warning" role="alert">
          <Info size={16} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}
      {feedback && (
        <div className="dl-alert dl-alert-success" role="status">
          <Info size={16} aria-hidden="true" />
          <p>{feedback}</p>
        </div>
      )}

      <div className="dl-analyst-layout">
        <aside className="dl-analyst-side">
          <Panel>
            <SectionHeader title="Dataset context" description="Choose what to discuss." />
            <Select
              aria-label="Analyst dataset"
              value={datasetId}
              onChange={(event) => setDatasetId(event.target.value)}
            >
              {datasets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Panel>
          <Panel>
            <SectionHeader title="Conversations" description="Stored in this browser." />
            {conversations.length ? (
              <ul className="dl-saved-list">
                {conversations.map((item) => (
                  <li key={item.id} className={item.id === conversationId ? 'dl-saved-active' : ''}>
                    <button type="button" onClick={() => setConversationId(item.id)}>
                      <strong>{item.title}</strong>
                      <p>{formatDate(item.updatedAt)}</p>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete conversation ${item.title}`}
                      onClick={() => deleteConversation(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dl-inline-note">No local conversations yet.</p>
            )}
          </Panel>
        </aside>

        <div className="dl-analyst-main">
          <Panel className="dl-chat-panel">
            <SectionHeader
              title={conversation?.title ?? 'Start a conversation'}
              description="Questions are saved locally; AI responses are pending backend connection."
            />
            <div className="dl-chat-messages" aria-live="polite">
              {conversation?.messages.length ? (
                conversation.messages.map((message) => (
                  <article
                    className={`dl-chat-message dl-chat-${message.role} ${message.kind === 'limitation' ? 'dl-chat-limitation' : ''}`}
                    key={message.id}
                  >
                    <div className="dl-chat-message-head">
                      <strong>{message.role === 'user' ? 'You' : 'DataLab preview notice'}</strong>
                      <span>{formatDate(message.createdAt)}</span>
                    </div>
                    <p>{message.content}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="small"
                      onClick={() => void copyAnswer(message.content)}
                    >
                      <Copy size={13} aria-hidden="true" />
                      Copy
                    </Button>
                  </article>
                ))
              ) : (
                <Empty
                  title="Meet your AI Data Analyst"
                  description="Explore your data, understand statistical results and discover meaningful patterns through natural conversation once the intelligence layer is connected."
                />
              )}
            </div>

            <div className="dl-suggested-prompts">
              <span>Suggested prompts</span>
              <div>
                {suggestedPrompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => setDraft(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            <div className="dl-chat-input">
              <label htmlFor="analyst-message" className="sr-only">
                Ask a question about the selected dataset
              </label>
              <Textarea
                id="analyst-message"
                rows={2}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask about the selected dataset…"
              />
              <Button type="button" onClick={sendMessage}>
                <Send size={15} aria-hidden="true" />
                Save question
              </Button>
            </div>
          </Panel>
        </div>

        <aside className="dl-analyst-side">
          <Panel>
            <SectionHeader
              title="Active dataset"
              description="Deterministic context computed locally."
            />
            {dataset ? (
              <>
                <div className="dl-context-meta">
                  <Chip tone="blue">{dataset.fileType}</Chip>
                  <Chip tone="neutral">{dataset.records.length} rows</Chip>
                  <Chip tone="neutral">{dataset.columns.length} columns</Chip>
                </div>
                <div className="dl-context-columns">
                  {dataset.columns.map((column) => (
                    <span key={column.name}>
                      {column.name}
                      <small>{column.type}</small>
                    </span>
                  ))}
                </div>
                {datasetSummary.length > 0 && (
                  <div className="dl-context-stats">
                    {datasetSummary.map((item) => (
                      <div key={item.name}>
                        <strong>{item.name}</strong>
                        <span>
                          mean {item.mean === null ? '—' : item.mean.toFixed(2)} · range{' '}
                          {item.min ?? '—'}–{item.max ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {correlationPreview && correlationPreview.result.r !== null && (
                  <p className="dl-inline-note">
                    Pearson r between {correlationPreview.first} and {correlationPreview.second}:{' '}
                    <strong>{correlationPreview.result.r.toFixed(3)}</strong> (
                    {correlationPreview.result.strength.toLowerCase()},{' '}
                    {correlationPreview.result.direction.toLowerCase()}).
                  </p>
                )}
                {textDistribution && (
                  <div className="dl-context-distribution">
                    <strong>{textDistribution.column} counts</strong>
                    {textDistribution.bins.map((bin) => (
                      <span key={bin.label}>
                        {bin.label}: {bin.count}
                      </span>
                    ))}
                  </div>
                )}
                <Button asChild variant="secondary" size="small">
                  <Link href={`/dashboard/datalab/datasets/${dataset.id}`}>
                    <Database size={14} aria-hidden="true" />
                    Open dataset explorer
                  </Link>
                </Button>
              </>
            ) : (
              <p className="dl-inline-note">Choose a dataset to see computed context.</p>
            )}
          </Panel>
          <Panel>
            <SectionHeader title="Connection path" description="Future integration flow." />
            <ol className="dl-connection-list">
              <li>DataLab frontend</li>
              <li>Existing Next.js session gateway</li>
              <li>Existing NestJS backend</li>
              <li>Existing FastAPI intelligence gateway with computed context</li>
            </ol>
            <p className="dl-inline-note">
              <Sparkles size={14} aria-hidden="true" /> Statistical calculations remain in the
              analysis service; language-model interpretation will receive only the computed results
              it needs.
            </p>
          </Panel>
          <Panel>
            <SectionHeader title="Quick links" description="Run real sample calculations." />
            <div className="dl-quick-link-list">
              <Link href="/dashboard/datalab/analysis">
                <BarChart3 size={15} aria-hidden="true" /> Statistical analysis
              </Link>
              <Link href="/dashboard/datalab/visualizations">
                <MessageSquareText size={15} aria-hidden="true" /> Visualization studio
              </Link>
            </div>
          </Panel>
        </aside>
      </div>
    </DataLabLayout>
  );
}
