import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { AppLogger } from '../common/logging/logger';
@Global()
@Module({ providers: [DatabaseService, AppLogger], exports: [DatabaseService, AppLogger] })
export class DatabaseModule {}
