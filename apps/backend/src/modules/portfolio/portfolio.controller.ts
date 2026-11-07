import { portfolioBody } from '../../common/validation/openapi';
import { Body, Controller, Get, Post, Delete, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import { portfolioSchema } from '@edupilot/validators';
import { ZodPipe } from '../../common/validation/zod.pipe';
import type { StudentIdentity } from '../../common/http/request';
import { Student } from '../auth/auth.decorators';
import { PortfolioService } from './portfolio.service';
@ApiTags('Portfolio')
@ApiBearerAuth()
@Controller('portfolio')
export class PortfolioController {
  constructor(private service: PortfolioService) {}
  @Get() list(@Student() s: StudentIdentity) {
    return this.service.list(s);
  }
  @Post() @ApiBody(portfolioBody) create(
    @Student() s: StudentIdentity,
    @Body(new ZodPipe(portfolioSchema)) data: z.infer<typeof portfolioSchema>,
  ) {
    return this.service.create(s, data);
  }
  @Delete(':id') remove(
    @Student() s: StudentIdentity,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.remove(s, id);
  }
}
