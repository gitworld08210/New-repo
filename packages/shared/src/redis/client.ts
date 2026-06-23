import Redis, { Cluster, RedisOptions, ClusterOptions } from 'ioredis';
import { LoggerService } from '../logger';
import { SystemError, SystemErrorCodes } from '../errors';

/**
 * Redis client configuration
 */
export interface RedisClientConfig {
  url: string;
  clusterMode?: boolean;
  clusterNodes?: string[];
  maxRetries?: number;
  retryDelayMs?: number;
  connectTimeout?: number;
  commandTimeout?: number;
  keyPrefix?: string;
}

/**
 * Redis client wrapper with cluster mode support
 */
export class RedisClient {
  private client: Redis | Cluster;
  private readonly config: RedisClientConfig;
  private readonly logger: LoggerService;
  private isConnected = false;

  constructor(config: RedisClientConfig, logger?: LoggerService) {
    this.config = {
      maxRetries: 10,
      retryDelayMs: 100,
      connectTimeout: 10000,
      commandTimeout: 5000,
      ...config,
    };
    this.logger = logger || new LoggerService({ serviceName: 'redis-client' });

    if (this.config.clusterMode && this.config.clusterNodes?.length) {
      this.client = this.createClusterClient();
    } else {
      this.client = this.createStandaloneClient();
    }

    this.setupEventHandlers();
  }

  private createStandaloneClient(): Redis {
    const options: RedisOptions = {
      connectTimeout: this.config.connectTimeout,
      commandTimeout: this.config.commandTimeout,
      maxRetriesPerRequest: this.config.maxRetries,
      retryStrategy: (times: number) => {
        if (times > this.config.maxRetries!) return null;
        return Math.min(times * this.config.retryDelayMs!, 5000);
      },
      keyPrefix: this.config.keyPrefix,
      lazyConnect: true,
    };

    return new Redis(this.config.url, options);
  }

  private createClusterClient(): Cluster {
    const nodes = this.config.clusterNodes!.map((node) => {
      const [host, port] = node.split(':');
      return { host, port: parseInt(port, 10) };
    });

    const options: ClusterOptions = {
      redisOptions: {
        connectTimeout: this.config.connectTimeout,
        commandTimeout: this.config.commandTimeout,
      },
      clusterRetryStrategy: (times: number) => {
        if (times > this.config.maxRetries!) return null;
        return Math.min(times * this.config.retryDelayMs!, 5000);
      },
    };

    return new Cluster(nodes, options);
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      this.isConnected = true;
      this.logger.info('Redis connected');
    });

    this.client.on('ready', () => {
      this.logger.info('Redis ready');
    });

    this.client.on('error', (error: Error) => {
      this.logger.error('Redis error', { error: error.message });
    });

    this.client.on('close', () => {
      this.isConnected = false;
      this.logger.warn('Redis connection closed');
    });

    this.client.on('reconnecting', () => {
      this.logger.info('Redis reconnecting');
    });
  }

  async connect(): Promise<void> {
    if (this.client instanceof Redis) {
      await this.client.connect();
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (error: any) {
      this.logger.error('Redis GET failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis GET failed: ${error.message}`);
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (error: any) {
      this.logger.error('Redis SET failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis SET failed: ${error.message}`);
    }
  }

  async del(...keys: string[]): Promise<number> {
    try {
      return await this.client.del(...keys);
    } catch (error: any) {
      this.logger.error('Redis DEL failed', { keys, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis DEL failed: ${error.message}`);
    }
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.client.incr(key);
    } catch (error: any) {
      this.logger.error('Redis INCR failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis INCR failed: ${error.message}`);
    }
  }

  async decr(key: string): Promise<number> {
    try {
      return await this.client.decr(key);
    } catch (error: any) {
      this.logger.error('Redis DECR failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis DECR failed: ${error.message}`);
    }
  }

  async hincrby(key: string, field: string, increment: number): Promise<number> {
    try {
      return await this.client.hincrby(key, field, increment);
    } catch (error: any) {
      this.logger.error('Redis HINCRBY failed', { key, field, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis HINCRBY failed: ${error.message}`);
    }
  }

  async hget(key: string, field: string): Promise<string | null> {
    try {
      return await this.client.hget(key, field);
    } catch (error: any) {
      this.logger.error('Redis HGET failed', { key, field, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis HGET failed: ${error.message}`);
    }
  }

  async hset(key: string, field: string, value: string): Promise<number> {
    try {
      return await this.client.hset(key, field, value);
    } catch (error: any) {
      this.logger.error('Redis HSET failed', { key, field, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis HSET failed: ${error.message}`);
    }
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    try {
      return await this.client.hgetall(key);
    } catch (error: any) {
      this.logger.error('Redis HGETALL failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis HGETALL failed: ${error.message}`);
    }
  }

  async expire(key: string, seconds: number): Promise<number> {
    try {
      return await this.client.expire(key, seconds);
    } catch (error: any) {
      this.logger.error('Redis EXPIRE failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis EXPIRE failed: ${error.message}`);
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error: any) {
      this.logger.error('Redis TTL failed', { key, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis TTL failed: ${error.message}`);
    }
  }

  async exists(...keys: string[]): Promise<number> {
    try {
      return await this.client.exists(...keys);
    } catch (error: any) {
      this.logger.error('Redis EXISTS failed', { keys, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis EXISTS failed: ${error.message}`);
    }
  }

  async mget(...keys: string[]): Promise<(string | null)[]> {
    try {
      return await this.client.mget(...keys);
    } catch (error: any) {
      this.logger.error('Redis MGET failed', { keys, error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis MGET failed: ${error.message}`);
    }
  }

  async mset(mapping: Record<string, string>): Promise<void> {
    try {
      const args: string[] = [];
      for (const [key, value] of Object.entries(mapping)) {
        args.push(key, value);
      }
      await this.client.mset(...args);
    } catch (error: any) {
      this.logger.error('Redis MSET failed', { error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis MSET failed: ${error.message}`);
    }
  }

  async pipeline(commands: Array<[string, ...any[]]>): Promise<any[]> {
    try {
      const pipe = this.client.pipeline();
      for (const [cmd, ...args] of commands) {
        (pipe as any)[cmd](...args);
      }
      const results = await pipe.exec();
      return results || [];
    } catch (error: any) {
      this.logger.error('Redis pipeline failed', { error: error.message });
      throw new SystemError(SystemErrorCodes.CACHE_ERROR, `Redis pipeline failed: ${error.message}`);
    }
  }

  getClient(): Redis | Cluster {
    return this.client;
  }

  getIsConnected(): boolean {
    return this.isConnected;
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
    this.isConnected = false;
    this.logger.info('Redis disconnected');
  }
}
