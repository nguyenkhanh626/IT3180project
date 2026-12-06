import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SwaggerConfig } from './configuration';

/**
 * Swagger UI: /api/docs - OpenAPI JSON: /api/docs-json
 */
export function setupSwagger(app: INestApplication, apiPrefix = 'api'): void {
  const configService = app.get(ConfigService);
  const swagger = configService.getOrThrow<SwaggerConfig>('swagger');

  if (!swagger.enabled) {
    Logger.warn('Swagger dang bi tat (SWAGGER_ENABLED=false)', 'Swagger');
    return;
  }

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle(swagger.title)
      .setDescription(swagger.description)
      .setVersion(swagger.version)
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
        'access-token',
      )
      .addTag('health', 'Kiem tra trang thai he thong')
      .build(),
    { deepScanRoutes: true },
  );

  SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
    customSiteTitle: 'IT3180 - API Docs',
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      docExpansion: 'none',
    },
  });
}
