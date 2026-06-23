import { RedisClient } from './client';
import { CacheAside } from './cache-aside';
import { RedisCounters } from './counters';
import { RedisPubSub } from './pubsub';
import { REDIS_TTL, REDIS_KEY_PREFIX, getTTL } from './constants';

// Mock ioredis
jest.mock('ioredis', () => {
  const mockRedis = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    incr: jest.fn(),
    decr: jest.fn(),
    hincrby: jest.fn(),
    hget: jest.fn(),
    hset: jest.fn(),
    hgetall: jest.fn(),
    expire: jest.fn(),
    ttl: jest.fn(),
    exists: jest.fn(),
    mget: jest.fn(),
    mset: jest.fn(),
    pipeline: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([]) })),
    publish: jest.fn(),
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    psubscribe: jest.fn(),
    punsubscribe: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
  };

  const Redis = jest.fn(() => mockRedis);
  (Redis as any).Cluster = jest.fn(() => mockRedis);
  return { __esModule: true, default: Redis, Cluster: (Redis as any).Cluster };
});

describe('Redis Constants', () => {
  it('should have correct TTL values', () => {
    expect(REDIS_TTL.SESSION).toBe(86400);
    expect(REDIS_TTL.PROFILE).toBe(300);
    expect(REDIS_TTL.FEED).toBe(60);
    expect(REDIS_TTL.COUNTER_SHORT).toBe(30);
    expect(REDIS_TTL.COUNTER_LONG).toBe(60);
  });

  it('should have key prefixes', () => {
    expect(REDIS_KEY_PREFIX.SESSION).toBe('session:');
    expect(REDIS_KEY_PREFIX.PROFILE).toBe('profile:');
    expect(REDIS_KEY_PREFIX.FEED).toBe('feed:');
  });

  it('should get TTL for cache type', () => {
    expect(getTTL('SESSION')).toBe(86400);
    expect(getTTL('FEED')).toBe(60);
    expect(getTTL('COUNTER_SHORT')).toBe(30);
  });
});

describe('RedisClient', () => {
  let client: RedisClient;

  beforeEach(() => {
    client = new RedisClient({ url: 'redis://localhost:6379' });
  });

  it('should create a standalone client', () => {
    expect(client).toBeDefined();
  });

  it('should call get on underlying redis', async () => {
    const innerClient = client.getClient() as any;
    innerClient.get.mockResolvedValue('test-value');

    const result = await client.get('test-key');
    expect(result).toBe('test-value');
    expect(innerClient.get).toHaveBeenCalledWith('test-key');
  });

  it('should call set with TTL', async () => {
    const innerClient = client.getClient() as any;
    innerClient.set.mockResolvedValue('OK');

    await client.set('key', 'value', 300);
    expect(innerClient.set).toHaveBeenCalledWith('key', 'value', 'EX', 300);
  });

  it('should call set without TTL', async () => {
    const innerClient = client.getClient() as any;
    innerClient.set.mockResolvedValue('OK');

    await client.set('key', 'value');
    expect(innerClient.set).toHaveBeenCalledWith('key', 'value');
  });

  it('should call del', async () => {
    const innerClient = client.getClient() as any;
    innerClient.del.mockResolvedValue(1);

    const result = await client.del('key1', 'key2');
    expect(result).toBe(1);
  });

  it('should call incr', async () => {
    const innerClient = client.getClient() as any;
    innerClient.incr.mockResolvedValue(5);

    const result = await client.incr('counter');
    expect(result).toBe(5);
  });

  it('should call decr', async () => {
    const innerClient = client.getClient() as any;
    innerClient.decr.mockResolvedValue(3);

    const result = await client.decr('counter');
    expect(result).toBe(3);
  });

  it('should call hset and hget', async () => {
    const innerClient = client.getClient() as any;
    innerClient.hset.mockResolvedValue(1);
    innerClient.hget.mockResolvedValue('field-value');

    await client.hset('hash', 'field', 'field-value');
    const result = await client.hget('hash', 'field');
    expect(result).toBe('field-value');
  });

  it('should call mget', async () => {
    const innerClient = client.getClient() as any;
    innerClient.mget.mockResolvedValue(['v1', null, 'v3']);

    const result = await client.mget('k1', 'k2', 'k3');
    expect(result).toEqual(['v1', null, 'v3']);
  });

  it('should execute pipeline', async () => {
    const innerClient = client.getClient() as any;
    const pipeMock = { get: jest.fn(), set: jest.fn(), exec: jest.fn().mockResolvedValue([[null, 'OK']]) };
    innerClient.pipeline.mockReturnValue(pipeMock);

    const result = await client.pipeline([['get', 'key1'], ['set', 'key2', 'val']]);
    expect(result).toEqual([[null, 'OK']]);
  });
});

describe('CacheAside', () => {
  let client: RedisClient;
  let cache: CacheAside;

  beforeEach(() => {
    client = new RedisClient({ url: 'redis://localhost:6379' });
    cache = new CacheAside(client);
  });

  it('should return cached value on hit', async () => {
    const innerClient = client.getClient() as any;
    innerClient.get.mockResolvedValue(JSON.stringify({ name: 'test' }));

    const result = await cache.getOrSet('key', async () => ({ name: 'fetched' }), 'PROFILE');
    expect(result).toEqual({ name: 'test' });
  });

  it('should fetch and cache on miss', async () => {
    const innerClient = client.getClient() as any;
    innerClient.get.mockResolvedValue(null);
    innerClient.set.mockResolvedValue('OK');

    const fetchFn = jest.fn().mockResolvedValue({ name: 'fetched' });
    const result = await cache.getOrSet('key', fetchFn, 'PROFILE');

    expect(result).toEqual({ name: 'fetched' });
    expect(fetchFn).toHaveBeenCalled();
    expect(innerClient.set).toHaveBeenCalledWith('key', JSON.stringify({ name: 'fetched' }), 'EX', 300);
  });

  it('should invalidate cache', async () => {
    const innerClient = client.getClient() as any;
    innerClient.del.mockResolvedValue(1);

    await cache.invalidate('key');
    expect(innerClient.del).toHaveBeenCalledWith('key');
  });
});

describe('RedisCounters', () => {
  let client: RedisClient;
  let counters: RedisCounters;

  beforeEach(() => {
    client = new RedisClient({ url: 'redis://localhost:6379' });
    counters = new RedisCounters(client);
  });

  it('should increment counter', async () => {
    const innerClient = client.getClient() as any;
    innerClient.incr.mockResolvedValue(1);
    innerClient.expire.mockResolvedValue(1);

    const result = await counters.increment('counter:followers:user1');
    expect(result).toBe(1);
  });

  it('should decrement counter (not below 0)', async () => {
    const innerClient = client.getClient() as any;
    innerClient.decr.mockResolvedValue(-1);
    innerClient.expire.mockResolvedValue(1);
    innerClient.set.mockResolvedValue('OK');

    const result = await counters.decrement('counter:followers:user1');
    expect(result).toBe(0);
  });

  it('should get count', async () => {
    const innerClient = client.getClient() as any;
    innerClient.get.mockResolvedValue('42');

    const result = await counters.getCount('counter:followers:user1');
    expect(result).toBe(42);
  });

  it('should get multiple counts', async () => {
    const innerClient = client.getClient() as any;
    innerClient.mget.mockResolvedValue(['10', '20', null]);

    const result = await counters.getMultipleCounts(['k1', 'k2', 'k3']);
    expect(result.get('k1')).toBe(10);
    expect(result.get('k2')).toBe(20);
    expect(result.get('k3')).toBe(0);
  });

  it('should reset counter', async () => {
    const innerClient = client.getClient() as any;
    innerClient.del.mockResolvedValue(1);

    await counters.resetCounter('counter:followers:user1');
    expect(innerClient.del).toHaveBeenCalledWith('counter:followers:user1');
  });
});

describe('RedisPubSub', () => {
  it('should create pubsub instance', () => {
    const client = new RedisClient({ url: 'redis://localhost:6379' });
    const pubsub = new RedisPubSub(client, 'redis://localhost:6379');
    expect(pubsub).toBeDefined();
  });
});
