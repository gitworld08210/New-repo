# @social/shared

Shared types, constants, and utilities used across all microservices.

## Installation

```bash
pnpm add @social/shared
```

## Usage

### Config

Load and validate environment configuration using Zod schemas:

```typescript
import { loadConfig, getConfig } from '@social/shared/config';

// Load configuration (throws if validation fails)
const config = loadConfig();

// Or use the singleton pattern
const config = getConfig();

// Access configuration values
console.log(config.DATABASE_URL);
console.log(config.PORT);
```

### Logger

Structured JSON logging with correlation ID support:

```typescript
import { logger, generateCorrelationId, createRequestLogger } from '@social/shared/logger';

// Basic logging
logger.info('Request received', { path: '/api/users' });
logger.warn('Slow response', { duration: 500 });
logger.error('Database connection failed', { error: 'timeout' });

// With correlation ID
const correlationId = generateCorrelationId();
logger.withCorrelationId(correlationId).info('Processing request');

// Request logging middleware
app.use(createRequestLogger());
```

### Errors

Standardized error taxonomy with consistent response envelopes:

```typescript
import {
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ResourceError,
  RateLimitError,
  BusinessLogicError,
  SystemError,
  createErrorResponse,
  isErrorResponse,
} from '@social/shared/errors';

// Create validation error
throw new ValidationError(
  ValidationErrorCodes.INVALID_EMAIL,
  'Invalid email format'
);

// Create authentication error
throw new AuthenticationError(
  AuthenticationErrorCodes.INVALID_CREDENTIALS,
  'Invalid username or password'
);

// Create error response
const response = createErrorResponse(error);
// Returns: { success: false, error: { code, message, status, ... } }

// Check response type
if (isErrorResponse(response)) {
  // Handle error response
}
```

## Error Codes

- **Validation (1000-1999)**: Input validation errors
- **Authentication (2000-2999)**: Authn errors (invalid credentials, expired tokens, etc.)
- **Authorization (3000-3999)**: Authz errors (insufficient permissions, resource not owned, etc.)
- **Resource (4000-4999)**: Resource not found, conflicts, expired resources, etc.
- **Rate Limiting (5000-5999)**: Rate limit exceeded, blocked, etc.
- **Business Logic (6000-6999)**: Invalid state transitions, business rules, etc.
- **System (7000-7999)**: Internal errors, service unavailable, etc.

## Database Migrations

The shared package includes Knex-based migrations for PostgreSQL:

```typescript
import { runMigrations, rollbackMigrations, getMigrationStatus } from '@social/shared/db/migrate';

// Run pending migrations
await runMigrations({
  databaseUrl: process.env.DATABASE_URL!,
});

// Rollback last migration
await rollbackMigrations({
  databaseUrl: process.env.DATABASE_URL!,
});

// Get migration status
const status = await getMigrationStatus({
  databaseUrl: process.env.DATABASE_URL!,
});
```

## Pagination

Cursor-based pagination utilities:

```typescript
import { encodeCursor, decodeCursor, clampPageSize } from '@social/shared/pagination';

// Encode cursor
const cursor = encodeCursor({ timestamp: Date.now(), id: '123' });

// Decode cursor
const decoded = decodeCursor(cursor);

// Clamp page size
const size = clampPageSize(requestedSize, 50);
```
