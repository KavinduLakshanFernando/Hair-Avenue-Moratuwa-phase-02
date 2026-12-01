# Hair Avenue — Salon Management System

A centralized, enterprise-grade salon management system for **Hair Avenue**, covering Gents, Ladies, Weddings, and Retail business sections.

The repository is organized as a **modular monolith** with a React frontend, NestJS backend, and PostgreSQL database, managed with `pnpm` workspaces.

---

## Architecture Overview

- **Frontend (`apps/web`):** React 18 + Vite, Tailwind CSS + shadcn/ui, TanStack Query v5, TanStack Table v8, Zustand, React Hook Form + Zod, Axios + Orval-generated API clients.
- **Backend (`apps/api`):** NestJS 11 modular monolith, REST APIs under `/api/v1`, Swagger/OpenAPI 3.0, Prisma ORM 6, PostgreSQL, structured Pino logging, global DTO validation, and structured error envelopes.
- **Testing:** Vitest (frontend unit), Jest (backend unit & E2E integration), Playwright (browser E2E).
- **Deployment & Infrastructure:** Dockerfiles for `web` and `api`, local Docker Compose for PostgreSQL, CapRover-ready deployment layout.

---

## Repository Structure

```text
hair-avenue/
├── AGENTS.md                       # Always-on AI agent rules & non-negotiables
├── package.json                    # Workspace scripts
├── pnpm-workspace.yaml             # Monorepo workspace configuration
├── apps/
│   ├── web/                        # React SPA (Vite + Tailwind + shadcn/ui)
│   │   ├── src/
│   │   │   ├── app/                # App bootstrap, Router, Providers
│   │   │   ├── components/         # ui/ (primitives) and shared/ widgets
│   │   │   ├── features/           # Domain features (health, auth, pos, etc.)
│   │   │   ├── generated/api/      # Orval-generated typed React Query hooks
│   │   │   └── lib/                # Axios instance, query client, utilities
│   │   ├── test/                   # Vitest unit test suite
│   │   └── e2e/                    # Playwright browser E2E tests
│   └── api/                        # NestJS Modular Monolith
│       ├── src/
│       │   ├── common/             # Filters, interceptors, DTOs
│       │   ├── config/             # Zod environment validation & config
│       │   ├── database/           # PrismaService & DatabaseModule
│       │   └── modules/            # Feature modules (health, auth, etc.)
│       ├── prisma/
│       │   ├── schema/             # Multi-file Prisma schemas by domain
│       │   ├── migrations/         # Centralized PostgreSQL migration history
│       │   └── seed.ts             # Baseline seed script
│       └── test/                   # Jest E2E integration test suite
├── docs/                           # Specifications, architecture, and ADRs
│   ├── srs/HAIR_AVENUE_SRS.md      # Customer-approved SRS v2.0
│   ├── architecture/               # Technical Architecture & Design (HA-TDD v1.0)
│   └── reviews/                    # Audit and milestone verification reports
├── tasks/                          # Scope-limited implementation task briefs
└── infrastructure/                 # Dockerfiles and local Docker Compose
```

---

## Getting Started

### Prerequisites

- **Node.js:** v20+ (v22 LTS recommended)
- **pnpm:** v9+ / v12+
- **PostgreSQL:** v16+ running on port `5432`

### 1. Installation

```bash
# Clone and enter workspace
pnpm install
```

### 2. Environment Configuration

Copy `.env.example` to `.env` in both `apps/api` and `apps/web`:

```bash
# Backend
cp apps/api/.env.example apps/api/.env

# Frontend
cp apps/web/.env.example apps/web/.env
```

Ensure `DATABASE_URL` in `apps/api/.env` points to your PostgreSQL development database.

### 3. Database Migration & Seeding

```bash
# Validate schema
pnpm prisma:validate

# Apply migrations
pnpm prisma:migrate

# Seed baseline record
pnpm prisma:seed
```

### 4. Running Locally

```bash
# Run both frontend and backend concurrently
pnpm dev

# Or run separately:
pnpm dev:api    # NestJS API: http://localhost:4000/api/v1 (Swagger at /api/docs)
pnpm dev:web    # React App:  http://localhost:5173
```

---

## Available Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Run `apps/web` and `apps/api` concurrently |
| `pnpm build` | Compile TypeScript and build production artifacts for web and api |
| `pnpm typecheck` | Run strict TypeScript checks across all workspace apps |
| `pnpm lint` | Run ESLint across all TypeScript and React files |
| `pnpm test` | Run all test suites across the monorepo |
| `pnpm test:unit` | Run Vitest unit tests (web) and Jest unit tests (api) |
| `pnpm test:e2e` | Run Playwright browser E2E tests |
| `pnpm --filter api test:e2e` | Run backend Jest E2E integration tests against PostgreSQL |
| `pnpm prisma:validate` | Validate multi-file Prisma schemas |
| `pnpm prisma:generate` | Generate typed Prisma Client |
| `pnpm prisma:migrate` | Create and apply database migrations in dev |
| `pnpm openapi:generate` | Generate `openapi.json` from NestJS Swagger metadata |
| `pnpm api:client:generate` | Generate typed React Query hooks and schemas using Orval |

---

## Project Status

- **Foundation (Phase 01):** `DONE_VERIFIED` — Monorepo, NestJS modular monolith, Swagger OpenAPI, multi-file Prisma 6, React SPA, Orval client generation, and all test runners operational.
- **Current Task:** `tasks/002-auth-roles.md` (Authentication & Role Permissions).
- **Progress Tracking:** See [`docs/PROGRESS.md`](./docs/PROGRESS.md).
