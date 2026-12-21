import { aiBody } from '../../common/validation/openapi';
import { Body, Controller, Get, Post, Param, Query, Req, Res, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { aiRequestSchema } from '@edupilot/validators';
import { Student } from '../auth/auth.decorators';
import { ZodPipe } from '../../common/validation/zod.pipe';
import type { StudentIdentity, AppRequest } from '../../common/http/request';
import {
  SSE_FORWARD_HEADERS,
  formatSseFrame,
  isTerminalStreamEvent,
} from '../../integrations/ai-engine/streaming';
import { AiService } from './ai.service';
@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private service: AiService) {}
  @Get('conversations') threads(
    @Student() s: StudentIdentity,
    @Query('agent', new ZodPipe(z.enum(['edututor', 'mentor']))) agent: 'edututor' | 'mentor',
  ) {
    return this.service.conversations(s, agent);
  }
  @Get('conversations/:id/messages') messages(
    @Student() s: StudentIdentity,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.messages(s, id);
  }
  @Post('messages') @ApiBody(aiBody) @Throttle({ default: { limit: 10, ttl: 60000 } }) ask(
    @Student() s: StudentIdentity,
    @Body(new ZodPipe(aiRequestSchema)) data: z.infer<typeof aiRequestSchema>,
    @Req() req: AppRequest,
  ) {
    return this.service.ask(s, data, req.requestId);
  }
  @Post('messages/stream')
  @ApiBody(aiBody)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async stream(
    @Student() s: StudentIdentity,
    @Body(new ZodPipe(aiRequestSchema)) data: z.infer<typeof aiRequestSchema>,
    @Req() req: AppRequest,
    @Res() res: Response,
  ) {
    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) abortController.abort();
    };
    res.on('close', onClose);

    try {
      const eventStream = await this.service.prepareAndStream(
        s,
        data,
        req.requestId,
        abortController.signal,
      );
      res.status(200);
      for (const [name, value] of Object.entries(SSE_FORWARD_HEADERS)) {
        res.setHeader(name, value);
      }
      res.setHeader('X-Request-Id', req.requestId);
      res.flushHeaders();

      let nextSequence = 0;
      let sawTerminal = false;
      try {
        for await (const event of eventStream) {
          if (abortController.signal.aborted || res.writableEnded) break;
          nextSequence = event.sequence + 1;
          if (isTerminalStreamEvent(event)) sawTerminal = true;
          res.write(formatSseFrame(event));
        }
      } catch {
        if (!abortController.signal.aborted && !res.writableEnded && !sawTerminal) {
          res.write(
            formatSseFrame({
              event: 'stream_error',
              request_id: req.requestId,
              conversation_id: data.conversationId ?? null,
              sequence: nextSequence,
              data: {
                code: 'upstream_stream_error',
                message: 'AI streaming was interrupted.',
                retryable: true,
                partial: nextSequence > 1,
              },
              timestamp: new Date().toISOString(),
            }),
          );
        }
      } finally {
        if (!res.writableEnded) res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  }
}
