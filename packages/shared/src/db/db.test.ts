import { DatabaseClient, DatabaseClientConfig } from './client';

// Mock knex
jest.mock('knex', () => {
  const mockQueryBuilder = {
    where: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue(null),
    insert: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockResolvedValue(0),
    select: jest.fn().mockReturnThis(),
    count: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
  };

  const mockKnex: any = jest.fn((tableName: string) => mockQueryBuilder);
  mockKnex.raw = jest.fn().mockResolvedValue({ rows: [{ health: 1 }] });
  mockKnex.destroy = jest.fn().mockResolvedValue(undefined);
  mockKnex.transaction = jest.fn(async (cb: any) => cb(mockKnex));
  mockKnex.client = { pool: null };

  const knexFactory: any = jest.fn(() => mockKnex);
  knexFactory.knex = knexFactory;
  return { knex: knexFactory, Knex: {} };
});

describe('DatabaseClient', () => {
  let dbClient: DatabaseClient;
  const config: DatabaseClientConfig = {
    primaryUrl: 'postgres://user:pass@localhost:5432/testdb',
    maxConnections: 50,
  };

  beforeEach(() => {
    dbClient = new DatabaseClient(config);
  });

  afterEach(async () => {
    await dbClient.shutdown();
  });

  it('should initialize with primary connection', () => {
    expect(dbClient).toBeDefined();
    expect(dbClient.getPrimaryKnex()).toBeDefined();
  });

  it('should not have read replica when not configured', () => {
    expect(dbClient.getReadReplicaKnex()).toBeUndefined();
  });

  it('should create with read replica', () => {
    const clientWithReplica = new DatabaseClient({
      ...config,
      readReplicaUrl: 'postgres://user:pass@localhost:5433/testdb',
    });
    expect(clientWithReplica.getReadReplicaKnex()).toBeDefined();
    clientWithReplica.shutdown();
  });

  it('should execute raw queries', async () => {
    const result = await dbClient.query('SELECT 1 as health');
    expect(result).toEqual([{ health: 1 }]);
  });

  it('should run health check', async () => {
    const health = await dbClient.healthCheck();
    expect(health.primary).toBe(true);
    expect(health.latency).toBeGreaterThanOrEqual(0);
  });

  it('should get pool stats', async () => {
    const stats = await dbClient.getPoolStats();
    expect(stats.primary).toBeDefined();
    expect(stats.primary.maxConnections).toBe(50);
  });

  it('should provide table query builder', () => {
    const qb = dbClient.table('users');
    expect(qb).toBeDefined();
  });

  it('should execute transactions', async () => {
    const result = await dbClient.transaction(async (trx) => {
      return 'transaction-result';
    });
    expect(result).toBe('transaction-result');
  });
});
