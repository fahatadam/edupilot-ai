import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiEngineClient } from '../../integrations/ai-engine/ai-engine.client';
import { StudentsModule } from '../students/students.module';
@Module({
  imports: [StudentsModule],
  controllers: [AiController],
  providers: [AiService, AiEngineClient],
})
export class AiModule {}
