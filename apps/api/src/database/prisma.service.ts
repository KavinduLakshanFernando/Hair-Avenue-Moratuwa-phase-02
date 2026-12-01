import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(private readonly configService: ConfigService) {
    super();
  }

  async onModuleInit() {
    this.handleAutoMigrations();
    try {
      await this.$connect();
      this.logger.log('Prisma Client connected to PostgreSQL successfully.');
      this.handleAutoSeed();
    } catch (error) {
      this.logger.error('Failed to connect to PostgreSQL via Prisma:', error);
      throw error;
    }
  }

  private handleAutoMigrations() {
    const autoMigrate = this.configService.get<boolean>('AUTO_MIGRATE', false);
    if (!autoMigrate) {
      return;
    }

    this.logger.log('AUTO_MIGRATE is true: Checking and executing Prisma database migrations...');
    try {
      const candidates = [
        path.resolve(process.cwd(), 'apps/api/node_modules/prisma/build/index.js'),
        path.resolve(process.cwd(), 'node_modules/prisma/build/index.js'),
      ];
      const prismaCli = candidates.find((c) => fs.existsSync(c));

      const schemaCandidates = [
        path.resolve(process.cwd(), 'apps/api/prisma/schema'),
        path.resolve(process.cwd(), 'prisma/schema'),
      ];
      const schemaDir = schemaCandidates.find((s) => fs.existsSync(s));

      if (prismaCli && schemaDir) {
        this.logger.log(`Deploying migrations with ${prismaCli} --schema=${schemaDir}`);
        const output = execSync(`node "${prismaCli}" migrate deploy --schema="${schemaDir}"`, {
          env: process.env,
          stdio: 'pipe',
        });
        this.logger.log(`Prisma migrate deploy output:\n${output.toString()}`);
      } else {
        this.logger.warn(
          `Could not locate Prisma CLI (${prismaCli}) or schema directory (${schemaDir}). Skipping auto-migration.`,
        );
      }
    } catch (error: any) {
      this.logger.error('Failed to execute automatic migrations:', error.stdout ? error.stdout.toString() : error.message);
      throw error;
    }
  }

  private handleAutoSeed() {
    const autoSeed = this.configService.get<boolean>('AUTO_SEED', false);
    if (!autoSeed) {
      return;
    }

    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');
    this.logger.log('AUTO_SEED is true: Checking and executing database seed...');
    try {
      const seedCandidates = [
        path.resolve(process.cwd(), 'apps/api/dist/prisma/seed.js'),
        path.resolve(process.cwd(), 'dist/prisma/seed.js'),
      ];
      const seedFile = seedCandidates.find((s) => fs.existsSync(s));

      if (seedFile) {
        this.logger.log(`Running seed script from ${seedFile}`);
        const output = execSync(`node "${seedFile}"`, {
          env: process.env,
          stdio: 'pipe',
        });
        this.logger.log(`Prisma seed output:\n${output.toString()}`);
        return;
      }

      if (nodeEnv === 'production') {
        this.logger.log(
          'Compiled seed file is not present in the production image. Skipping AUTO_SEED (role/permission updates are applied via Prisma migrations). Set AUTO_SEED=false to silence this message.',
        );
        return;
      }

      const prismaCliCandidates = [
        path.resolve(process.cwd(), 'apps/api/node_modules/prisma/build/index.js'),
        path.resolve(process.cwd(), 'node_modules/prisma/build/index.js'),
      ];
      const prismaCli = prismaCliCandidates.find((c) => fs.existsSync(c));
      const schemaCandidates = [
        path.resolve(process.cwd(), 'apps/api/prisma/schema'),
        path.resolve(process.cwd(), 'prisma/schema'),
      ];
      const schemaDir = schemaCandidates.find((s) => fs.existsSync(s));

      if (prismaCli && schemaDir) {
        this.logger.log('Compiled seed missing; running `prisma db seed` for non-production bootstrap...');
        const output = execSync(
          `node "${prismaCli}" db seed --schema="${schemaDir}"`,
          { env: process.env, stdio: 'pipe' },
        );
        this.logger.log(`Prisma db seed output:\n${output.toString()}`);
      } else {
        this.logger.warn(
          'Could not locate compiled seed file or Prisma CLI. Skipping auto-seed.',
        );
      }
    } catch (error: any) {
      this.logger.warn(`Auto-seed note / notice: ${error.stdout ? error.stdout.toString() : error.message}`);
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Prisma Client disconnected.');
  }
}

