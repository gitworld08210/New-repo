import { z } from 'zod';

/**
 * Environment variables schema with validation
 */
const EnvSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  
  // Database
  DATABASE_URL: z.string().url(),
  DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(500).default(50),
  DATABASE_READ_REPLICA_URL: z.string().url().optional(),
  
  // Redis
  REDIS_URL: z.string().url(),
  REDIS_CLUSTER_MODE: z.coerce.boolean().default(false),
  
  // Kafka
  KAFKA_BROKER: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().default('social-backend'),
  
  // JWT
  JWT_PUBLIC_KEY: z.string().min(1),
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_ACCESS_TOKEN_TTL: z.coerce.number().default(900), // 15 minutes
  JWT_REFRESH_TOKEN_TTL: z.coerce.number().default(2592000), // 30 days
  
  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000), // 1 minute
  RATE_LIMIT_STANDARD_REQUESTS: z.coerce.number().default(100),
  RATE_LIMIT_WRITE_REQUESTS: z.coerce.number().default(30),
  RATE_LIMIT_UPLOAD_REQUESTS: z.coerce.number().default(10),
  RATE_LIMIT_IP_BLOCK_THRESHOLD: z.coerce.number().default(1000),
  RATE_LIMIT_IP_BLOCK_DURATION: z.coerce.number().default(600000), // 10 minutes
  
  // Media
  MEDIA_MAX_IMAGE_SIZE: z.coerce.number().default(20 * 1024 * 1024), // 20MB
  MEDIA_MAX_VIDEO_SIZE: z.coerce.number().default(500 * 1024 * 1024), // 500MB
  MEDIA_MAX_VIDEO_DURATION: z.coerce.number().default(90), // 90 seconds
  
  // Storage
  STORAGE_ENDPOINT: z.string().url().optional(),
  STORAGE_BUCKET: z.string().default('social-media'),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
  
  // Encryption
  ENCRYPTION_KEY: z.string().min(32), // AES-256 requires 32 bytes
});

/**
 * Parsed and validated configuration
 */
export interface Config {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  DATABASE_POOL_SIZE: number;
  DATABASE_READ_REPLICA_URL?: string;
  REDIS_URL: string;
  REDIS_CLUSTER_MODE: boolean;
  KAFKA_BROKER: string;
  KAFKA_CLIENT_ID: string;
  JWT_PUBLIC_KEY: string;
  JWT_PRIVATE_KEY: string;
  JWT_ACCESS_TOKEN_TTL: number;
  JWT_REFRESH_TOKEN_TTL: number;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_STANDARD_REQUESTS: number;
  RATE_LIMIT_WRITE_REQUESTS: number;
  RATE_LIMIT_UPLOAD_REQUESTS: number;
  RATE_LIMIT_IP_BLOCK_THRESHOLD: number;
  RATE_LIMIT_IP_BLOCK_DURATION: number;
  MEDIA_MAX_IMAGE_SIZE: number;
  MEDIA_MAX_VIDEO_SIZE: number;
  MEDIA_MAX_VIDEO_DURATION: number;
  STORAGE_ENDPOINT?: string;
  STORAGE_BUCKET: string;
  STORAGE_ACCESS_KEY?: string;
  STORAGE_SECRET_KEY?: string;
  ENCRYPTION_KEY: string;
}

/**
 * Load and validate environment configuration
 * @throws Error if validation fails
 */
export function loadConfig(): Config {
  const parsed = EnvSchema.safeParse(process.env);
  
  if (!parsed.success) {
    const errors = parsed.error.errors.map(e => ({
      path: e.path.join('.'),
      message: e.message,
      code: e.code,
    }));
    
    throw new Error(`Configuration validation failed: ${JSON.stringify(errors)}`);
  }
  
  return parsed.data;
}

/**
 * Get configuration value safely (singleton pattern)
 */
let configInstance: Config | undefined;

export function getConfig(): Config {
  if (!configInstance) {
    configInstance = loadConfig();
  }
  return configInstance;
}
