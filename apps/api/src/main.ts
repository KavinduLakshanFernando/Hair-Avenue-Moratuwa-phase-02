import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 4000);
  const corsOrigin = configService.get<string>('CORS_ORIGIN', 'http://localhost:5173');

  // Cookie Parser
  app.use(cookieParser());

  // Configure reverse proxy trust if in production
  if (configService.get<string>('NODE_ENV') === 'production') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  // Enable CORS with Credentials for HttpOnly Cookies
  app.enableCors({
    origin: corsOrigin.split(','),
    credentials: true,
  });

  // API Version Prefix
  app.setGlobalPrefix('api/v1');

  // Global DTO Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global Exception Filter and Response Interceptor
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  // Swagger / OpenAPI Setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Hair Avenue Salon Management System API')
    .setDescription(
      'REST API documentation for the Hair Avenue Salon Management System modular monolith.',
    )
    .setVersion('1.0.0')
    .addTag('Health', 'System and database health probes')
    .addTag('Authentication', 'Session, token, and credential lifecycle operations')
    .addTag('Users', 'Staff and operational user management')
    .addTag('Roles & Permissions', 'Configurable role and permission mappings')
    .addTag('Security Audit', 'Traceable security events and access audit log')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token',
      },
      'bearer',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
  });

  await app.listen(port);
  logger.log(`Hair Avenue API is running on: http://localhost:${port}/api/v1`);
  logger.log(`Swagger UI is available at: http://localhost:${port}/api/docs`);
  logger.log(`OpenAPI JSON is available at: http://localhost:${port}/api/docs-json`);
}

bootstrap().catch((err) => {
  console.error('Fatal error during application bootstrap:', err);
  process.exit(1);
});
