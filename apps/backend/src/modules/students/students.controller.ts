import { profileBody } from '../../common/validation/openapi';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import { profileSchema, onboardingSchema } from '@edupilot/validators';
import { ZodPipe } from '../../common/validation/zod.pipe';
import { Student } from '../auth/auth.decorators';
import type { StudentIdentity } from '../../common/http/request';
import { StudentsService } from './students.service';
@ApiTags('Students')
@ApiBearerAuth()
@Controller('students/me')
export class StudentsController {
  constructor(private service: StudentsService) {}
  @Get() @ApiOperation({ summary: 'Read your private academic profile' }) profile(
    @Student() student: StudentIdentity,
  ) {
    return this.service.profile(student);
  }
  @Patch() @ApiBody(profileBody) save(
    @Student() student: StudentIdentity,
    @Body(new ZodPipe(profileSchema)) data: z.infer<typeof profileSchema>,
  ) {
    return this.service.save(student, data, false);
  }
  @Patch('onboarding') @ApiBody(profileBody) onboard(
    @Student() student: StudentIdentity,
    @Body(new ZodPipe(onboardingSchema)) data: z.infer<typeof profileSchema>,
  ) {
    return this.service.save(student, data, true);
  }
  @Get('dashboard') dashboard(@Student() student: StudentIdentity) {
    return this.service.dashboard(student);
  }
}
