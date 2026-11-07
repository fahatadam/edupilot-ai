import { Module } from '@nestjs/common';
import { StudentThrottlerGuard } from './common/http/student-throttler.guard';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnvironment } from './config/environment';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { AuthGuard } from './modules/auth/auth.guard';
import { HealthController } from './modules/health/health.controller';
import { StudentsModule } from './modules/students/students.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { AcademyModule } from './modules/academy/academy.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { AiModule } from './modules/ai/ai.module';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    DatabaseModule,
    AuthModule,
    StudentsModule,
    CatalogueModule,
    AcademyModule,
    PortfolioModule,
    AiModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: StudentThrottlerGuard },
  ],
})
export class AppModule {}
