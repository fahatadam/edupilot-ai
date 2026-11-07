import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/auth.decorators';
@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Public() @Get() health() {
    return { status: 'ok', service: 'edupilot-backend' } as const;
  }
}
