import { aiBody } from '../../common/validation/openapi';
import { Body, Controller, Get, Post, Param, Query, Req, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { aiRequestSchema } from '@edupilot/validators';
import { Student } from '../auth/auth.decorators';
import { ZodPipe } from '../../common/validation/zod.pipe';
import type { StudentIdentity, AppRequest } from '../../common/http/request';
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
}
