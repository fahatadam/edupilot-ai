import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Student } from '../auth/auth.decorators';
import type { StudentIdentity } from '../../common/http/request';
import { CatalogueService } from './catalogue.service';
@ApiTags('Catalogue')
@ApiBearerAuth()
@Controller('catalogue')
export class CatalogueController {
  constructor(private service: CatalogueService) {}
  @Get() list(@Student() student: StudentIdentity) {
    return this.service.list(student);
  }
}
