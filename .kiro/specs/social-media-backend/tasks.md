# Implementation Plan: Social Media Backend Platform

## Overview

This plan converts the design into an incremental, test-driven implementation sequence for a microservices social media backend.

**Chosen tech stack** (selected from the design's Technology Stack Summary):

- **Language/Runtime:** Node.js + TypeScript
- **Service framework:** NestJS (HTTP/REST + GraphQL), gRPC (`@grpc/grpc-js`) for inter-service calls
- **Primary DB:** PostgreSQL 15 (access via Knex migrations + repository layer)
- **Cache/Realtime:** Redis Cluster (`ioredis`)
- **Event bus:** Apache Kafka (`kafkajs`)
- **Search:** Elasticsearch 8 (`@elastic/elasticsearch`)
- **Object store:** S3 / MinIO (`@aws-sdk/client-s3`)
- **WebSocket:** `ws` with Redis pub/sub fan-out
- **Media transcoding:** `fluent-ffmpeg` (HLS via FFmpeg)
- **E2E encryption:** `@signalapp/libsignal-client` (X3DH + Double Ratchet)
- **Testing:** Jest (unit/integration), `fast-check` (property-based, min 100 runs per design), Testcontainers for Postgres/Redis/Kafka

**Build order** (foundation first, then user-prioritized features): scaffolding → data layer → event bus → auth/user → API gateway → **followers (incl. follower counts)** → content/posts/feed → realtime infra → **messaging (real-time chat)** → media pipeline → **reels** → supporting services (stories, notifications, search, moderation, analytics) → cross-cutting security/observability/CI-CD → integration & wiring.

The three explicitly requested features — **real-time chat, reels, and follower counts** — each receive a dedicated service epic with full property-test coverage.

## Tasks

- [ ] 1. Project foundation and shared libraries
  - [ ] 1.1 Initialize TypeScript monorepo and build tooling
    - Create workspace (pnpm/turborepo) with `packages/shared` and per-service `services/*` directories
    - Configure TypeScript, ESLint, Prettier, Jest, and `fast-check` test harness
    - Define base Dockerfile template and docker-compose for local Postgres/Redis/Kafka/Elasticsearch/MinIO
    - _Requirements: 20.1, 20.7_

  - [x] 1.2 Implement shared config, structured logging, and error taxonomy library
    - Implement env-based config loader and typed config schema
    - Implement structured JSON logger with correlation ID, service name, level (Req 19.3)
    - Implement the error code taxonomy and consistent error response envelope from the design
    - _Requirements: 19.3, 13.6, 18.5_

  - [x] * 1.3 Write unit tests for config loader and error taxonomy
    - Test error envelope serialization and code ranges
    - Test config validation failure paths
    - _Requirements: 19.3_

- [ ] 2. Data layer foundation
  - [x] 2.1 Implement PostgreSQL schema migrations
    - Create migrations for users, follows, blocks, follow_requests, posts, conversations, conversation_participants, messages, reels, stories, notifications, user_key_bundles, one_time_prekeys
    - Add indexes defined in the design; configure row-level security hooks
    - _Requirements: 16.1, 16.8, 16.9_

  - [x] 2.2 Implement database access layer with connection pooling and base repository
    - Implement pooled client (max 500 conns/instance, recycling) and transaction helper
    - Implement generic repository base with read-replica routing
    - _Requirements: 16.1, 16.2, 16.10_

  - [ ] 2.3 Implement Redis cache-aside client library
    - Implement cache-aside helper with per-type TTLs (session 24h, profile 5m, feed 1m, counters 30/60s)
    - Implement counter primitives and pub/sub wrappers
    - _Requirements: 16.3, 16.4, 16.5_

  - [ ]* 2.4 Write integration tests for DB and cache layer
    - Use Testcontainers; verify pooling, transactions, and cache-miss population within latency budget
    - _Requirements: 16.2, 16.5_

- [ ] 3. Event bus library (Kafka)