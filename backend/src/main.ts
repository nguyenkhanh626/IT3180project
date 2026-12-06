import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { setupSwagger } from './config/swagger.config';

// Mui gio nghiep vu thong nhat cho toan bo backend.
process.env.TZ = process.env.TZ ?? 'Asia/Ho_Chi_Minh';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const port = configService.get<number>('port', 3000);
  const apiPrefix = configService.get<string>('apiPrefix', 'api');
  const corsOrigin = configService.get<boolean | string[]>('corsOrigin', true);

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({ origin: corsOrigin, credentials: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  app.enableShutdownHooks();

  setupSwagger(app, apiPrefix);

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`API chay tai http://localhost:${port}/${apiPrefix}`);
  if (configService.get<boolean>('swagger.enabled', true)) {
    logger.log(`Swagger UI: http://localhost:${port}/${apiPrefix}/docs`);
  }
}

void bootstrap();
