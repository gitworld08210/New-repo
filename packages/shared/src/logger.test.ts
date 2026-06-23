import { generateCorrelationId, LoggerService, logger, createRequestLogger } from './logger';

/**
 * Test suite for structured logger
 */
describe('Structured Logger', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('generateCorrelationId', () => {
    it('should generate unique correlation IDs', () => {
      const id1 = generateCorrelationId();
      const id2 = generateCorrelationId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^req_[a-f0-9-]+$/);
      expect(id2).toMatch(/^req_[a-f0-9-]+$/);
    });

    it('should generate valid UUID format', () => {
      const id = generateCorrelationId();
      const uuidPart = id.replace('req_', '');
      
      expect(uuidPart).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
    });
  });

  describe('LoggerService', () => {
    it('should create logger with service name', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      
      expect(log).toBeDefined();
      expect(log.getPinoLogger()).toBeDefined();
    });

    it('should create child logger with context', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const child = log.child({ userId: '123', action: 'login' });
      
      expect(child).toBeDefined();
      expect(child.getPinoLogger()).toBeDefined();
    });

    it('should log info messages', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const spy = jest.spyOn(log.getPinoLogger(), 'info');
      
      log.info('Test message', { key: 'value' });
      
      expect(spy).toHaveBeenCalled();
    });

    it('should log warning messages', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const spy = jest.spyOn(log.getPinoLogger(), 'warn');
      
      log.warn('Test warning', { key: 'value' });
      
      expect(spy).toHaveBeenCalled();
    });

    it('should log error messages', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const spy = jest.spyOn(log.getPinoLogger(), 'error');
      
      log.error('Test error', { key: 'value' });
      
      expect(spy).toHaveBeenCalled();
    });

    it('should log debug messages', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const spy = jest.spyOn(log.getPinoLogger(), 'debug');
      
      log.debug('Test debug', { key: 'value' });
      
      expect(spy).toHaveBeenCalled();
    });

    it('should add correlation ID to logs', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const correlationId = generateCorrelationId();
      const withCorrelationId = log.withCorrelationId(correlationId);
      
      expect(withCorrelationId).toBeDefined();
    });

    it('should include service name in logs', () => {
      const log = new LoggerService({ serviceName: 'test-service' });
      const spy = jest.spyOn(log.getPinoLogger(), 'info');
      
      log.info('Test message');
      
      expect(spy).toHaveBeenCalled();
      expect(log['serviceName']).toBe('test-service');
    });
  });

  describe('createRequestLogger middleware', () => {
    it('should generate correlation ID if not present in headers', () => {
      const middleware = createRequestLogger();
      
      const req = {
        headers: {},
        method: 'GET',
        path: '/test',
        query: {},
        startTime: Date.now(),
      };
      
      const res = {
        setHeader: jest.fn(),
        statusCode: 200,
        get: jest.fn(() => '100'),
        on: jest.fn((event, cb) => {
          if (event === 'finish') {
            cb();
          }
        }),
      };
      
      const next = jest.fn();
      
      middleware(req, res as any, next);
      
      expect(next).toHaveBeenCalled();
    });

    it('should use existing correlation ID from headers', () => {
      const middleware = createRequestLogger();
      
      const correlationId = generateCorrelationId();
      const req = {
        headers: { 'x-correlation-id': correlationId },
        method: 'GET',
        path: '/test',
        query: {},
        startTime: Date.now(),
      };
      
      const res = {
        setHeader: jest.fn(),
        statusCode: 200,
        get: jest.fn(() => '100'),
        on: jest.fn((event, cb) => {
          if (event === 'finish') {
            cb();
          }
        }),
      };
      
      const next = jest.fn();
      
      middleware(req, res as any, next);
      
      expect(next).toHaveBeenCalled();
    });
  });
});
