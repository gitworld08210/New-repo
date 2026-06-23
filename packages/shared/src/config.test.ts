import { loadConfig, Config } from './config';

/**
 * Test suite for configuration loader
 */
describe('Config Loader', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('loadConfig', () => {
    it('should load valid configuration', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      const config = loadConfig();

      expect(config).toBeDefined();
      expect(config.DATABASE_URL).toBe('postgresql://localhost:5432/social');
      expect(config.REDIS_URL).toBe('redis://localhost:6379');
      expect(config.JWT_PUBLIC_KEY).toBe('public-key');
      expect(config.JWT_PRIVATE_KEY).toBe('private-key');
      expect(config.ENCRYPTION_KEY).toBe('a'.repeat(32));
      expect(config.PORT).toBe(3000); // default
    });

    it('should use default values when not provided', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      const config = loadConfig();

      expect(config.NODE_ENV).toBe('development');
      expect(config.PORT).toBe(3000);
      expect(config.DATABASE_POOL_SIZE).toBe(50);
      expect(config.KAFKA_BROKER).toBe('localhost:9092');
      expect(config.JWT_ACCESS_TOKEN_TTL).toBe(900); // 15 minutes
      expect(config.JWT_REFRESH_TOKEN_TTL).toBe(2592000); // 30 days
    });

    it('should validate required fields', () => {
      // Missing required fields
      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should validate DATABASE_URL format', () => {
      process.env.DATABASE_URL = 'invalid-url';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should validate REDIS_URL format', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'invalid-redis-url';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should validate JWT keys are provided', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = '';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should validate ENCRYPTION_KEY length', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'short';

      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should validate DATABASE_POOL_SIZE range', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);
      process.env.DATABASE_POOL_SIZE = '600';

      expect(() => {
        loadConfig();
      }).toThrow('Configuration validation failed');
    });

    it('should return correct Config type', () => {
      process.env.DATABASE_URL = 'postgresql://localhost:5432/social';
      process.env.REDIS_URL = 'redis://localhost:6379';
      process.env.JWT_PUBLIC_KEY = 'public-key';
      process.env.JWT_PRIVATE_KEY = 'private-key';
      process.env.ENCRYPTION_KEY = 'a'.repeat(32);

      const config = loadConfig();

      // Type assertions
      const typedConfig: Config = config;
      expect(typedConfig).toBeDefined();
    });
  });
});
