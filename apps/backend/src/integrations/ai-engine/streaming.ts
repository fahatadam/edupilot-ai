import { z } from 'zod';

export const STREAM_EVENT_TYPES = [
  'stream_start',
  'content_delta',
  'tool_call_start',
  'tool_call_delta',
  'tool_call_ready',
  'tool_execution_pending',
  'tool_execution_complete',
  'tool_execution_error',
  'stream_metadata',
  'stream_error',
  'stream_complete',
  'stream_cancelled',
] as const;

export const TERMINAL_STREAM_EVENT_TYPES = new Set<string>([
  'stream_complete',
  'stream_error',
  'stream_cancelled',
]);

export const streamingEventSchema = z
  .object({
    event: z.enum(STREAM_EVENT_TYPES),
    request_id: z.string().min(1).max(128),
    conversation_id: z.string().min(1).max(128).nullable().optional(),
    sequence: z.number().int().nonnegative(),
    data: z.record(z.string(), z.unknown()),
    timestamp: z.string().min(1),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type StreamingEvent = z.infer<typeof streamingEventSchema>;

export function isTerminalStreamEvent(event: StreamingEvent): boolean {
  return TERMINAL_STREAM_EVENT_TYPES.has(event.event);
}

/**
 * Formats a normalized StreamingEvent as a standards-compliant SSE wire frame.
 */
export function formatSseFrame(event: StreamingEvent): string {
  const safeName = event.event.replace(/[\r\n]+/g, '');
  const safeJson = JSON.stringify(event).replace(/\r/g, '\\r').replace(/\n/g, '\\n');
  return `id: ${event.sequence}\nevent: ${safeName}\ndata: ${safeJson}\n\n`;
}

export const SSE_FORWARD_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
  'X-Content-Type-Options': 'nosniff',
};

function parseSseBlock(block: string): StreamingEvent | null {
  const lines = block.split(/\r?\n/);
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) continue;
    const colonIdx = line.indexOf(':');
    const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
    const rawValue = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
    const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;
    if (field === 'data') dataLines.push(value);
  }

  if (dataLines.length === 0) return null;

  let decoded: unknown;
  try {
    decoded = JSON.parse(dataLines.join('\n'));
  } catch {
    throw new Error('Upstream AI stream emitted malformed JSON event data.');
  }

  const parsed = streamingEventSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new Error('Upstream AI stream emitted an invalid streaming event contract.');
  }
  return parsed.data;
}

/**
 * Incrementally parses an SSE byte stream into validated `StreamingEvent` records
 * without buffering the full response in memory.
 */
export async function* parseSseStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<StreamingEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const onAbort = () => {
    void reader.cancel('downstream_aborted').catch(() => undefined);
  };
  if (signal) {
    if (signal.aborted) {
      await reader.cancel('downstream_aborted').catch(() => undefined);
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    while (true) {
      if (signal?.aborted) return;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      while (true) {
        const boundaryMatch = /\r?\n\r?\n/.exec(buffer);
        if (!boundaryMatch) break;
        const block = buffer.slice(0, boundaryMatch.index);
        buffer = buffer.slice(boundaryMatch.index + boundaryMatch[0].length);
        const event = parseSseBlock(block);
        if (event !== null) yield event;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const trailing = parseSseBlock(buffer);
      if (trailing !== null) yield trailing;
    }
  } finally {
    if (signal) signal.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}
