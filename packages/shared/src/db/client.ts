import { Knex, knex } from 'knex';
import { randomUUID } from 'crypto';
import { LoggerService } from '../logger';
import { SystemError, SystemErrorCodes } from '../errors';
import { getConfig } from '../config';

/**
 * Database connection pool statistics
 */
export interface ConnectionPoolStats {
  totalConnections: number;
  idleConnections: number;
  pendingQueries: number;
  maxConnections: number;
}

/**
 * Database query metrics
 */
export interface QueryMetrics {
  query: string;
  durationMs: number;
  success: boolean;
  readReplica: boolean;
  connectionPool: string;
}

/**
 * Database client configuration
 */
export interface DatabaseClientConfig {
  primaryUrl: string;
  readReplicaUrl?: string;
  maxConnections?: number; // Max connections per pool (default: 500 per service instance)
  minConnections?: number;
  acquireTimeout?: number;
  idleTimeout?: number; // Connection recycling timeout in ms
  healthCheckInterval?: number; // Health check interval in ms
}

/**
 * Database operation type
 */
export type DatabaseOperation = 'read' | 'write';

/**
 * Database client with connection pooling and read replica routing
 * 
 * Design requirements:
 * - PostgreSQL with read replicas (Requirement 16.1)
 * - Connection pooling with max 500 connections per service instance (Requirement 16.2)
 * - Automatic connection recycling
 * - Read replica routing for SELECT queries
 * - Eventual consistency within 100ms replication delay (Requirement 16.10)
 */
export class DatabaseClient {
  private primaryKnex: Knex;
  private readReplicaKnex?: Knex;
  private readonly config: DatabaseClientConfig;
  private readonly logger: LoggerService;
  private isShuttingDown = false;
  private healthCheckInterval?: NodeJS.Timeout;
  private lastHealthCheck = new Date();

  /**
   * Create a new database client with connection pooling
   */
  constructor(config: DatabaseClientConfig, logger?: LoggerService) {
    this.config = {
      maxConnections: 500,
      minConnections: 2,
      acquireTimeout: 30000, // 30 seconds
      idleTimeout: 60000, // 60 seconds - connection recycling
      healthCheckInterval: 30000, // 30 seconds
      ...config,
    };

    this.logger = logger || new LoggerService({ serviceName: 'database-client' });

    // Validate configuration
    if (this.config.maxConnections > 500) {
      this.logger.warn(`Max connections (${this.config.maxConnections}) exceeds design limit of 500 per service instance`);
    }

    // Create primary connection pool
    this.primaryKnex = this.createKnexInstance(this.config.primaryUrl, 'primary');

    // Create read replica connection pool if configured
    if (this.config.readReplicaUrl) {
      this.readReplicaKnex = this.createKnexInstance(this.config.readReplicaUrl, 'read-replica');
    }

    // Start health checks
    this.startHealthChecks();

    this.logger.info('Database client initialized', {
      hasReadReplica: !!this.config.readReplicaUrl,
      maxConnections: this.config.maxConnections,
    });
  }

  /**
   * Create a Knex instance with connection pooling
   */
  private createKnexInstance(connectionUrl: string, poolName: string): Knex {
    return knex({
      client: 'pg',
      connection: connectionUrl,
      pool: {
        min: this.config.minConnections!,
        max: this.config.maxConnections!,
        acquireTimeoutMillis: this.config.acquireTimeout!,
        idleTimeoutMillis: this.config.idleTimeout!,
        createTimeoutMillis: this.config.acquireTimeout!,
        destroyTimeoutMillis: this.config.acquireTimeout!,
        reapIntervalMillis: this.config.idleTimeout! / 2,
        createRetryIntervalMillis: 100,
      },
      acquireConnectionTimeout: this.config.acquireTimeout!,
      log: {
        warn: (message) => this.logger.warn(`[${poolName}] ${message}`),
        error: (message) => this.logger.error(`[${poolName}] ${message}`),
        deprecate: (message) => this.logger.warn(`[${poolName}] DEPRECATED: ${message}`),
        debug: (message) => this.logger.debug(`[${poolName}] ${message}`),
      },
    });
  }

  /**
   * Get appropriate connection for operation type
   */
  private getConnectionForOperation(operation: DatabaseOperation): Knex {
    // For read operations, use read replica if available
    if (operation === 'read' && this.readReplicaKnex) {
      return this.readReplicaKnex;
    }
    
    // For write operations or if no read replica, use primary
    return this.primaryKnex;
  }

  /**
   * Determine operation type from SQL query
   */
  private detectOperationType(query: string): DatabaseOperation {
    const normalizedQuery = query.trim().toLowerCase();
    
    // Check for write operations
    const writeKeywords = ['insert', 'update', 'delete', 'create', 'alter', 'drop', 'truncate'];
    for (const keyword of writeKeywords) {
      if (normalizedQuery.startsWith(keyword)) {
        return 'write';
      }
    }
    
    // Default to read (SELECT, WITH, etc.)
    return 'read';
  }

  /**
   * Execute a query with automatic read replica routing
   */
  async query<T = any>(sql: string, params?: any[]): Promise<T[]> {
    const operation = this.detectOperationType(sql);
    const connection = this.getConnectionForOperation(operation);
    const queryId = randomUUID();
    const startTime = Date.now();

    try {
      if (this.isShuttingDown) {
        throw new SystemError(
          SystemErrorCodes.SERVICE_UNAVAILABLE,
          'Database client is shutting down'
        );
      }

      this.logger.debug(`Executing database query`, {
        queryId,
        operation,
        connection: connection === this.primaryKnex ? 'primary' : 'read-replica',
        sqlPreview: sql.substring(0, 100),
      });

      const result = await connection.raw<T[]>(sql, params);
      const durationMs = Date.now() - startTime;

      this.logger.debug(`Query completed`, {
        queryId,
        operation,
        durationMs,
        success: true,
      });

      return result.rows || result;

    } catch (error: any) {
      const durationMs = Date.now() - startTime;
      
      this.logger.error(`Query failed`, {
        queryId,
        operation,
        durationMs,
        error: error.message,
        sqlPreview: sql.substring(0, 200),
        success: false,
      });

      // Rethrow with proper error type
      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Database query failed: ${error.message}`,
        { queryId, operation, sqlPreview: sql.substring(0, 200) }
      );
    }
  }

  /**
   * Execute a transaction with automatic rollback on error
   */
  async transaction<T>(callback: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    const transactionId = randomUUID();
    const startTime = Date.now();

    this.logger.debug(`Starting database transaction`, {
      transactionId,
    });

    try {
      const result = await this.primaryKnex.transaction(async (trx) => {
        // Add transaction ID to logging context
        const transactionLogger = this.logger.child({ transactionId });
        
        // Wrap the callback with error handling
        try {
          const result = await callback(trx);
          
          transactionLogger.debug(`Transaction completed successfully`, {
            durationMs: Date.now() - startTime,
          });
          
          return result;
        } catch (error: any) {
          transactionLogger.error(`Transaction callback failed`, {
            error: error.message,
            durationMs: Date.now() - startTime,
          });
          
          // Throw to trigger rollback
          throw error;
        }
      });

      return result;

    } catch (error: any) {
      const durationMs = Date.now() - startTime;
      
      this.logger.error(`Transaction failed and rolled back`, {
        transactionId,
        durationMs,
        error: error.message,
      });

      // Wrap database errors in SystemError
      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Database transaction failed: ${error.message}`,
        { transactionId }
      );
    }
  }

  /**
   * Get query builder for specific table
   */
  table<T = any>(tableName: string): Knex.QueryBuilder<T> {
    const operation = this.detectOperationType(`select * from ${tableName}`);
    const connection = this.getConnectionForOperation(operation);
    
    return connection<T>(tableName);
  }

  /**
   * Get statistics about connection pools
   */
  async getPoolStats(): Promise<{
    primary: ConnectionPoolStats;
    readReplica?: ConnectionPoolStats;
  }> {
    try {
      const primaryStats = await this.getConnectionPoolStats(this.primaryKnex);
      const readReplicaStats = this.readReplicaKnex 
        ? await this.getConnectionPoolStats(this.readReplicaKnex)
        : undefined;

      return {
        primary: primaryStats,
        readReplica: readReplicaStats,
      };
    } catch (error: any) {
      this.logger.error('Failed to get connection pool stats', {
        error: error.message,
      });
      
      return {
        primary: { totalConnections: 0, idleConnections: 0, pendingQueries: 0, maxConnections: 0 },
        readReplica: undefined,
      };
    }
  }

  /**
   * Get connection pool statistics from a Knex instance
   */
  private async getConnectionPoolStats(knexInstance: Knex): Promise<ConnectionPoolStats> {
    // Note: Knex doesn't expose pool stats directly, but we can get some info
    const pool = (knexInstance.client as any).pool;
    
    if (pool && typeof pool.getPoolStats === 'function') {
      return pool.getPoolStats();
    }

    // Fallback for Knex versions without pool stats
    return {
      totalConnections: 0,
      idleConnections: 0,
      pendingQueries: 0,
      maxConnections: this.config.maxConnections!,
    };
  }

  /**
   * Check database health and connection status
   */
  async healthCheck(): Promise<{
    primary: boolean;
    readReplica?: boolean;
    latency?: number;
  }> {
    const startTime = Date.now();
    this.lastHealthCheck = new Date();

    try {
      // Check primary database
      const primaryCheck = await this.primaryKnex.raw('SELECT 1 as health');
      const primaryHealthy = primaryCheck.rows?.[0]?.health === 1;

      // Check read replica if configured
      let readReplicaHealthy: boolean | undefined;
      if (this.readReplicaKnex) {
        const replicaCheck = await this.readReplicaKnex.raw('SELECT 1 as health');
        readReplicaHealthy = replicaCheck.rows?.[0]?.health === 1;
      }

      const latency = Date.now() - startTime;

      this.logger.debug(`Database health check completed`, {
        primary: primaryHealthy,
        readReplica: readReplicaHealthy,
        latencyMs: latency,
      });

      return {
        primary: primaryHealthy,
        readReplica: readReplicaHealthy,
        latency,
      };

    } catch (error: any) {
      this.logger.error(`Database health check failed`, {
        error: error.message,
        latencyMs: Date.now() - startTime,
      });

      return {
        primary: false,
        readReplica: false,
        latency: Date.now() - startTime,
      };
    }
  }

  /**
   * Start periodic health checks
   */
  private startHealthChecks(): void {
    if (this.config.healthCheckInterval && this.config.healthCheckInterval > 0) {
      this.healthCheckInterval = setInterval(async () => {
        await this.healthCheck();
      }, this.config.healthCheckInterval);

      // Don't block startup, run first check in background
      setTimeout(() => this.healthCheck(), 1000);
    }
  }

  /**
   * Gracefully shutdown database connections
   */
  async shutdown(): Promise<void> {
    this.logger.info('Shutting down database client');
    this.isShuttingDown = true;

    // Stop health checks
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    // Destroy connection pools
    const shutdownPromises = [];
    
    if (this.primaryKnex) {
      shutdownPromises.push(this.primaryKnex.destroy().catch((error) => {
        this.logger.error('Failed to shutdown primary connection pool', {
          error: error.message,
        });
      }));
    }

    if (this.readReplicaKnex) {
      shutdownPromises.push(this.readReplicaKnex.destroy().catch((error) => {
        this.logger.error('Failed to shutdown read replica connection pool', {
          error: error.message,
        });
      }));
    }

    await Promise.allSettled(shutdownPromises);
    this.logger.info('Database client shutdown complete');
  }

  /**
   * Get the raw Knex instance (for advanced use cases)
   */
  getPrimaryKnex(): Knex {
    return this.primaryKnex;
  }

  /**
   * Get the raw read replica Knex instance
   */
  getReadReplicaKnex(): Knex | undefined {
    return this.readReplicaKnex;
  }
}

/**
 * Factory function to create a DatabaseClient from environment configuration
 */
export function createDatabaseClientFromConfig(logger?: LoggerService): DatabaseClient {
  const config = getConfig();
  
  return new DatabaseClient({
    primaryUrl: config.DATABASE_URL,
    readReplicaUrl: config.DATABASE_READ_REPLICA_URL,
    maxConnections: config.DATABASE_POOL_SIZE,
  }, logger);
}

/**
 * Singleton instance for convenience (optional)
 */
let defaultDatabaseClient: DatabaseClient | undefined;

export function getDatabaseClient(): DatabaseClient {
  if (!defaultDatabaseClient) {
    defaultDatabaseClient = createDatabaseClientFromConfig();
  }
  return defaultDatabaseClient;
}

export function setDatabaseClient(client: DatabaseClient): void {
  defaultDatabaseClient = client;
}