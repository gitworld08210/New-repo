import {
  ApplicationError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ResourceError,
  RateLimitError,
  BusinessLogicError,
  SystemError,
  ValidationErrorCodes,
  AuthenticationErrorCodes,
  AuthorizationErrorCodes,
  ResourceErrorCodes,
  RateLimitErrorCodes,
  BusinessLogicErrorCodes,
  SystemErrorCodes,
  createErrorResponse,
  isErrorResponse,
  isSuccessResponse,
  getErrorDetails,
} from './errors';

/**
 * Test suite for error taxonomy
 */
describe('Error Taxonomy', () => {
  describe('Validation Error Codes', () => {
    it('should have correct validation error codes', () => {
      expect(ValidationErrorCodes.INVALID_INPUT).toBe(1000);
      expect(ValidationErrorCodes.INVALID_EMAIL).toBe(1001);
      expect(ValidationErrorCodes.INVALID_USERNAME).toBe(1002);
      expect(ValidationErrorCodes.INVALID_PASSWORD).toBe(1003);
      expect(ValidationErrorCodes.TOO_LONG).toBe(1010);
      expect(ValidationErrorCodes.TOO_SHORT).toBe(1011);
    });

    it('should be in valid range (1000-1999)', () => {
      const codes = Object.values(ValidationErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(1000);
        expect(code).toBeLessThan(2000);
      });
    });
  });

  describe('Authentication Error Codes', () => {
    it('should have correct authentication error codes', () => {
      expect(AuthenticationErrorCodes.INVALID_CREDENTIALS).toBe(2000);
      expect(AuthenticationErrorCodes.INVALID_TOKEN).toBe(2001);
      expect(AuthenticationErrorCodes.EXPIRED_TOKEN).toBe(2002);
      expect(AuthenticationErrorCodes.ACCOUNT_LOCKED).toBe(2006);
    });

    it('should be in valid range (2000-2999)', () => {
      const codes = Object.values(AuthenticationErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(2000);
        expect(code).toBeLessThan(3000);
      });
    });
  });

  describe('Authorization Error Codes', () => {
    it('should have correct authorization error codes', () => {
      expect(AuthorizationErrorCodes.INSUFFICIENT_PERMISSIONS).toBe(3000);
      expect(AuthorizationErrorCodes.RESOURCE_NOT_OWNED).toBe(3001);
      expect(AuthorizationErrorCodes.ACCOUNT_PRIVATE).toBe(3003);
      expect(AuthorizationErrorCodes.ACCOUNT_BANNED).toBe(3004);
    });

    it('should be in valid range (3000-3999)', () => {
      const codes = Object.values(AuthorizationErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(3000);
        expect(code).toBeLessThan(4000);
      });
    });
  });

  describe('Resource Error Codes', () => {
    it('should have correct resource error codes', () => {
      expect(ResourceErrorCodes.NOT_FOUND).toBe(4000);
      expect(ResourceErrorCodes.CONFLICT).toBe(4001);
      expect(ResourceErrorCodes.ALREADY_EXISTS).toBe(4002);
      expect(ResourceErrorCodes.EXPIRED).toBe(4005);
    });

    it('should be in valid range (4000-4999)', () => {
      const codes = Object.values(ResourceErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(4000);
        expect(code).toBeLessThan(5000);
      });
    });
  });

  describe('Rate Limiting Error Codes', () => {
    it('should have correct rate limiting error codes', () => {
      expect(RateLimitErrorCodes.TOO_MANY_REQUESTS).toBe(5000);
      expect(RateLimitErrorCodes.RATE_LIMIT_EXCEEDED).toBe(5001);
      expect(RateLimitErrorCodes.RATE_LIMIT_BLOCKED).toBe(5002);
    });

    it('should be in valid range (5000-5999)', () => {
      const codes = Object.values(RateLimitErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(5000);
        expect(code).toBeLessThan(6000);
      });
    });
  });

  describe('Business Logic Error Codes', () => {
    it('should have correct business logic error codes', () => {
      expect(BusinessLogicErrorCodes.INVALID_STATE_TRANSITION).toBe(6000);
      expect(BusinessLogicErrorCodes.INVALID_ACTION).toBe(6001);
      expect(BusinessLogicErrorCodes.ALREADY_DONE).toBe(6002);
    });

    it('should be in valid range (6000-6999)', () => {
      const codes = Object.values(BusinessLogicErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(6000);
        expect(code).toBeLessThan(7000);
      });
    });
  });

  describe('System Error Codes', () => {
    it('should have correct system error codes', () => {
      expect(SystemErrorCodes.INTERNAL_ERROR).toBe(7000);
      expect(SystemErrorCodes.UNEXPECTED_ERROR).toBe(7001);
      expect(SystemErrorCodes.SERVICE_UNAVAILABLE).toBe(7002);
    });

    it('should be in valid range (7000-7999)', () => {
      const codes = Object.values(SystemErrorCodes);
      codes.forEach(code => {
        expect(code).toBeGreaterThanOrEqual(7000);
        expect(code).toBeLessThan(8000);
      });
    });
  });

  describe('ApplicationError', () => {
    it('should create error with correct properties', () => {
      const error = new ApplicationError(1000, 'Test error', 400);
      
      expect(error.code).toBe(1000);
      expect(error.message).toBe('Test error');
      expect(error.httpStatus).toBe(400);
      expect(error.timestamp).toBeDefined();
    });

    it('should support custom details', () => {
      const error = new ApplicationError(1000, 'Test error', 400, { field: 'email' });
      
      expect(error.details).toEqual({ field: 'email' });
    });

    it('should support request ID', () => {
      const requestId = 'req-123';
      const error = new ApplicationError(1000, 'Test error', 400, undefined, requestId);
      
      expect(error.requestId).toBe(requestId);
    });

    it('should convert to response envelope', () => {
      const error = new ApplicationError(1000, 'Test error', 400, { field: 'email' }, 'req-123');
      
      const response = error.toResponse();
      
      expect(response).toEqual({
        error: {
          code: 1000,
          message: 'Test error',
          status: 400,
          details: { field: 'email' },
          timestamp: expect.any(String),
          requestId: 'req-123',
        },
      });
    });

    it('should create error from response', () => {
      const response = {
        error: {
          code: 1000,
          message: 'Test error',
          status: 400,
          details: { field: 'email' },
          timestamp: new Date().toISOString(),
          requestId: 'req-123',
        },
      };
      
      const error = ApplicationError.fromResponse(response);
      
      expect(error.code).toBe(1000);
      expect(error.message).toBe('Test error');
      expect(error.httpStatus).toBe(400);
      expect(error.details).toEqual({ field: 'email' });
      expect(error.requestId).toBe('req-123');
    });
  });

  describe('ValidationError', () => {
    it('should create validation error with 400 status', () => {
      const error = new ValidationError(ValidationErrorCodes.INVALID_INPUT, 'Invalid input');
      
      expect(error.code).toBe(ValidationErrorCodes.INVALID_INPUT);
      expect(error.httpStatus).toBe(400);
    });
  });

  describe('AuthenticationError', () => {
    it('should create authentication error with 401 status', () => {
      const error = new AuthenticationError(AuthenticationErrorCodes.INVALID_CREDENTIALS, 'Invalid credentials');
      
      expect(error.code).toBe(AuthenticationErrorCodes.INVALID_CREDENTIALS);
      expect(error.httpStatus).toBe(401);
    });
  });

  describe('AuthorizationError', () => {
    it('should create authorization error with 403 status', () => {
      const error = new AuthorizationError(AuthorizationErrorCodes.INSUFFICIENT_PERMISSIONS, 'Permission denied');
      
      expect(error.code).toBe(AuthorizationErrorCodes.INSUFFICIENT_PERMISSIONS);
      expect(error.httpStatus).toBe(403);
    });
  });

  describe('ResourceError', () => {
    it('should create resource error with 404 status', () => {
      const error = new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Not found');
      
      expect(error.code).toBe(ResourceErrorCodes.NOT_FOUND);
      expect(error.httpStatus).toBe(404);
    });
  });

  describe('RateLimitError', () => {
    it('should create rate limit error with 429 status', () => {
      const error = new RateLimitError(RateLimitErrorCodes.TOO_MANY_REQUESTS, 'Too many requests');
      
      expect(error.code).toBe(RateLimitErrorCodes.TOO_MANY_REQUESTS);
      expect(error.httpStatus).toBe(429);
    });

    it('should support retryAfter parameter', () => {
      const error = new RateLimitError(
        RateLimitErrorCodes.TOO_MANY_REQUESTS,
        'Too many requests',
        undefined,
        undefined,
        60
      );
      
      expect(error.retryAfter).toBe(60);
    });
  });

  describe('BusinessLogicError', () => {
    it('should create business logic error with 422 status', () => {
      const error = new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_STATE_TRANSITION,
        'Invalid state transition'
      );
      
      expect(error.code).toBe(BusinessLogicErrorCodes.INVALID_STATE_TRANSITION);
      expect(error.httpStatus).toBe(422);
    });
  });

  describe('SystemError', () => {
    it('should create system error with 500 status', () => {
      const error = new SystemError(SystemErrorCodes.INTERNAL_ERROR, 'Internal error');
      
      expect(error.code).toBe(SystemErrorCodes.INTERNAL_ERROR);
      expect(error.httpStatus).toBe(500);
    });
  });

  describe('Helper Functions', () => {
    describe('createErrorResponse', () => {
      it('should create error response', () => {
        const error = new ApplicationError(1000, 'Test error', 400);
        const response = createErrorResponse(error);
        
        expect(response).toEqual({
          success: false,
          error: {
            code: 'ERR_1000',
            message: 'Test error',
            status: 400,
            details: undefined,
            timestamp: expect.any(String),
            requestId: undefined,
          },
        });
      });
    });

    describe('isErrorResponse', () => {
      it('should identify error responses', () => {
        const errorResponse = { success: false, error: {} };
        const successResponse = { success: true, data: {} };
        
        expect(isErrorResponse(errorResponse)).toBe(true);
        expect(isErrorResponse(successResponse)).toBe(false);
      });
    });

    describe('isSuccessResponse', () => {
      it('should identify success responses', () => {
        const errorResponse = { success: false, error: {} };
        const successResponse = { success: true, data: {} };
        
        expect(isSuccessResponse(errorResponse)).toBe(false);
        expect(isSuccessResponse(successResponse)).toBe(true);
      });
    });

    describe('getErrorDetails', () => {
      it('should extract error details', () => {
        const response = {
          success: false,
          error: {
            code: 'ERR_1000',
            message: 'Test error',
            status: 400,
            details: { field: 'email' },
            timestamp: new Date().toISOString(),
            requestId: 'req-123',
          },
        };
        
        const details = getErrorDetails(response);
        
        expect(details).toEqual({
          code: 'ERR_1000',
          message: 'Test error',
          status: 400,
          details: { field: 'email' },
        });
      });
    });
  });
});
