import { Controller, Get, Post, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Student } from '../auth/auth.decorators';
import type { StudentIdentity } from '../../common/http/request';
import { AcademyService } from './academy.service';
@ApiTags('Academy')
@ApiBearerAuth()
@Controller('academy/courses')
export class AcademyController {
  constructor(private service: AcademyService) {}
  @Get() courses(@Student() s: StudentIdentity) {
    return this.service.courses(s);
  }
  @Post(':id/enroll') enroll(
    @Student() s: StudentIdentity,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.enroll(s, id);
  }
}
