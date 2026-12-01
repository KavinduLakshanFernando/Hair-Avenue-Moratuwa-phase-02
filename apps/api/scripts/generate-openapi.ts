import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from '../src/app.module';

async function generateOpenApi() {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ||
    'postgresql://postgres:Ijse@1234@localhost:5432/hair_avenue_dev?schema=public';

  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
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

  const document = SwaggerModule.createDocument(app, config);
  const outputPath = path.resolve(__dirname, '../openapi.json');
  fs.writeFileSync(outputPath, JSON.stringify(document, null, 2), 'utf8');

  console.log(`OpenAPI JSON specification generated successfully at: ${outputPath}`);
  await app.close();
}

generateOpenApi().catch((err) => {
  console.error('Error generating OpenAPI spec:', err);
  process.exit(1);
});
