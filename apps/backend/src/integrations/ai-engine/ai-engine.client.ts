import {
  Injectable,
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { internalAiRequestSchema, internalAiResponseSchema } from '@edupilot/validators';
import { parseSseStream, type StreamingEvent } from './streaming';

const internalAiStreamRequestSchema = internalAiRequestSchema
  .extend({
    conversationId: z.uuid().optional(),
  })
  .strict();

@Injectable()
export class AiEngineClient {
  constructor(private config: ConfigService) {}
  async respond(input: z.infer<typeof internalAiRequestSchema>, requestId: string) {
    const body = internalAiRequestSchema.parse(input);
    const url = this.config.get<string>('AI_ENGINE_URL'),
      secret = this.config.get<string>('AI_ENGINE_SHARED_SECRET');
    if (!url || !secret) throw new ServiceUnavailableException('AI service is not configured.');
    let response: Response;
    try {
      response = await fetch(url + '/v1/agents/respond', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.get<number>('AI_TIMEOUT_MS') ?? 55000),
      });
    } catch (error) {
      if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
        throw new GatewayTimeoutException('AI response timed out. Please try again.');
      throw new BadGatewayException('AI service is temporarily unavailable.');
    }
    if (response.status === 503)
      throw new ServiceUnavailableException(
        'AI generation is not available. The model provider or conversation storage needs configuration.',
      );
    if (!response.ok) throw new BadGatewayException('AI service could not complete the request.');
    const raw: unknown = await response.json().catch(() => null);
    const result = internalAiResponseSchema.safeParse(raw);
    if (!result.success) throw new BadGatewayException('AI service returned an invalid response.');
    return result.data;
  }

  /**
   * Opens an authenticated SSE stream to FastAPI `POST /v1/agents/stream` and yields
   * normalized `StreamingEvent` items incrementally without buffering the full response.
   * Caller-supplied `signal` propagates downstream disconnects directly to FastAPI.
   */
  async *stream(
    input: z.infer<typeof internalAiStreamRequestSchema>,
    requestId: string,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamingEvent> {
    const body = internalAiStreamRequestSchema.parse(input);
    const url = this.config.get<string>('AI_ENGINE_URL'),
      secret = this.config.get<string>('AI_ENGINE_SHARED_SECRET');
    if (!url || !secret) throw new ServiceUnavailableException('AI service is not configured.');

    const timeoutSignal = AbortSignal.timeout(this.config.get<number>('AI_TIMEOUT_MS') ?? 55000);
    const combinedSignal = signal ? AbortSignal.any([timeoutSignal, signal]) : timeoutSignal;

    let response: Response;
    try {
      response = await fetch(url + '/v1/agents/stream', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + secret,
          Accept: 'text/event-stream',
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        },
        body: JSON.stringify(body),
        signal: combinedSignal,
      });
    } catch (error) {
      if (signal?.aborted) return;
      if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
        throw new GatewayTimeoutException('AI streaming request timed out. Please try again.');
      throw new BadGatewayException('AI service is temporarily unavailable.');
    }

    if (response.status === 503)
      throw new ServiceUnavailableException(
        'AI streaming is not available. The model provider needs configuration.',
      );
    if (!response.ok) throw new BadGatewayException('AI service could not start the stream.');
    if (!response.body)
      throw new BadGatewayException('AI service returned an empty streaming response.');

    for await (const event of parseSseStream(response.body, combinedSignal)) {
      yield event;
    }
  }
}
