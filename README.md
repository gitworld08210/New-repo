# Social Media Backend Platform

A production-grade, microservices social media backend (Instagram / Twitter-X /
WhatsApp class) built with **Node.js + TypeScript**. This repository is a
**pnpm + Turborepo monorepo** containing a shared library and one package per
microservice.

> Status: **foundation scaffold** (spec task 1.1). Service packages currently
> contain placeholder entry points; domain behavior is implemented in subsequent
> tasks. See `.kiro/specs/social-media-backend/tasks.md` for the full plan.

## Tech stack

| Concern            | Technology                                            |
| ------------------ | ----------------------------------------------------- |
| Language / runtime | Node.js 20 + TypeScript 5                             |
| Monorepo tooling   | pnpm workspaces + Turborepo                           |
| Service framework  | NestJS (HTTP/REST + GraphQL), gRPC for inter-service  |
| Primary database   | PostgreSQL 15 (Knex migrations + repository layer)    |
| Cache / realtime   | Redis (ioredis)                                       |
| Event bus          | Apache Kafka (kafkajs)                                |
| Search             | Elasticsearch 8                                       |
| Object store       | S3 / MinIO                                            |
| Realtime transport | `ws` WebSocket gateway with Redis pub/sub fan-out     |
| Media transcoding  | FFmpeg (HLS adaptive bitrate)                         |
| E2E encryption     | Signal Protocol (`@signalapp/libsignal-client`)       |
| Testing            | Jest (unit/integration) + fast-check (property-based) |

## Repository structure

```
.
├── package.json              # Root workspace + shared dev tooling
├── pnpm-workspace.yaml       # Workspace globs (packages/*, services/*)
├── turbo.json                # Turborepo task pipeline (build/lint/test/...)
├── tsconfig.base.json        # Shared strict TypeScript compiler options
├── tsconfig.json             # Solution-style project references
├── .eslintrc.cjs             # ESLint (typescript-eslint + prettier)
├── .prettierrc.json          # Prettier formatting rules
├── jest.config.base.js       # Shared Jest config (80% coverage gate)
├── jest.setup.ts             # fast-check global config (>= 100 runs/property)
├── docker/Dockerfile         # Base multi-stage Dockerfile template per service
├── docker-compose.yml        # Local infra: Postgres, Redis, Kafka, ES, MinIO
├── .github/workflows/ci.yml  # CI: lint, typecheck, build, test, dep scan
├── packages/
│   └── shared/               # @social/shared — cross-service types & utilities
└── services/
    ├── api-gateway/          # Routing, JWT validation, rate limiting
    ├── websocket-gateway/    # Persistent WebSocket connections & presence
    ├── auth-service/         # Registration, login, JWT, OAuth, MFA
    ├── user-service/         # Profiles, settings, lifecycle
    ├── follower-service/     # Social graph & follower counts
    ├── content-service/      # Posts, comments, likes
    ├── feed-service/         # Personalized & chronological feeds
    ├── messaging-service/    # E2E encrypted real-time chat
    ├── reels-service/        # Short-form video & For You feed
    ├── stories-service/      # Ephemeral 24h stories
    ├── notification-service/ # Push + in-app notifications
    ├── search-service/       # Full-text search & discovery
    ├── moderation-service/   # Reporting, bans, appeals
    ├── analytics-service/    # Insights & engagement metrics
    └── media-pipeline/       # Uploads, transcoding, CDN
```

Every service package follows the same layout: a `package.json` (depending on
`@social/shared` via `workspace:*`), a `tsconfig.json` extending the base config
with a project reference to the shared package, a `jest.config.js`, and a
`src/main.ts` entry point.

## Prerequisites

- [Node.js](https://nodejs.org) 20+ (`nvm use` reads `.nvmrc`)
- [pnpm](https://pnpm.io) 9+ (`corepack enable` activates the pinned version)
- [Docker](https://www.docker.com) + Docker Compose (for local infrastructure)

## Getting started

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Copy the example environment file and adjust as needed
cp .env.example .env

# 3. Start local backing services (Postgres, Redis, Kafka, Elasticsearch, MinIO)
pnpm run infra:up

# 4. Build everything
pnpm run build
```

### Local infrastructure ports

| Service       | Port(s)     | Notes                                  |
| ------------- | ----------- | -------------------------------------- |
| PostgreSQL    | 5432        | user/db from `.env`                    |
| Redis         | 6379        | append-only persistence enabled        |
| Kafka         | 9092        | KRaft single-node, auto-create topics  |
| Elasticsearch | 9200        | single-node, security disabled (local) |
| MinIO         | 9000 / 9001 | API / web console; bucket auto-created |

Stop everything with `pnpm run infra:down` (add `-v` via Docker to drop volumes).

## Common scripts

All scripts are orchestrated by Turborepo and run across every workspace package:

| Command                 | Description                              |
| ----------------------- | ---------------------------------------- |
| `pnpm run build`        | Compile all packages/services (`tsc -b`) |
| `pnpm run dev`          | Run all services in watch mode           |
| `pnpm run lint`         | ESLint across the workspace              |
| `pnpm run typecheck`    | Type-only checks (`tsc --noEmit`)        |
| `pnpm run test`         | Run all Jest test suites                 |
| `pnpm run test:ci`      | Run tests with coverage (CI mode)        |
| `pnpm run format`       | Apply Prettier formatting                |
| `pnpm run format:check` | Verify formatting (used in CI)           |

## Testing strategy

- **Unit tests** verify specific examples and edge cases (`*.test.ts`).
- **Property-based tests** use [`fast-check`](https://github.com/dubzzz/fast-check)
  to assert universal properties across many generated inputs. The global
  harness (`jest.setup.ts`) runs a **minimum of 100 cases per property** and
  pins the seed in CI for reproducible counterexamples.
- A working example lives in `packages/shared/src/pagination.test.ts`
  (cursor round-trip + page-size clamping), combining both styles.

## Building a service image

```bash
docker build \
  --build-arg SERVICE=auth-service \
  -f docker/Dockerfile \
  -t social/auth-service .
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

1. Install dependencies (frozen lockfile)
2. Prettier format check, ESLint, TypeScript typecheck
3. Build the whole workspace
4. Run unit + integration tests with coverage
5. Dependency vulnerability audit (fails on high/critical)

This covers the CI foundation for requirements **20.1** and **20.7**; canary
deployment, coverage gating, and image scanning are added in later tasks.
