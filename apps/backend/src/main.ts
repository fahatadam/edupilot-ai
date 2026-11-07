import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppLogger } from './common/logging/logger';
import { configureApplication } from './bootstrap';
async function main() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, bodyParser: false });
  app.useLogger(app.get(AppLogger));
  configureApplication(app);
  const config = app.get(ConfigService);
  if (config.get('NODE_ENV') !== 'production') {
    const spec = new DocumentBuilder()
      .setTitle('EduPilot AI API')
      .setDescription('Student MVP REST API. Access tokens are independently verified.')
      .setVersion('1')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, spec));
  }
  await app.listen(config.get<number>('PORT') ?? 4000, '0.0.0.0');
}
void main();
