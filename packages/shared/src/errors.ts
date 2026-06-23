/**
 * Error Code Taxonomy
 * 
 * Code Ranges:
 * - Validation: 1000-1999
 * - Authentication: 2000-2999
 * - Authorization: 3000-3999
 * - Resource: 4000-4999
 * - Rate Limiting: 5000-5999
 * - Business Logic: 6000-6999
 * - System: 7000-7999
 */

// ============================================================================
// Validation Errors (1000-1999)
// ============================================================================
export const ValidationErrorCodes = {
  INVALID_INPUT: 1000,
  INVALID_EMAIL: 1001,
  INVALID_USERNAME: 1002,
  INVALID_PASSWORD: 1003,
  INVALID_PHONE: 1004,
  INVALID_URL: 1005,
  INVALID_JSON: 1006,
  MISSING_REQUIRED_FIELD: 1007,
  INVALID_PARAMETER: 1008,
  UNPROCESSABLE_ENTITY: 1009,
  TOO_LONG: 1010,
  TOO_SHORT: 1011,
  INVALID_FORMAT: 1012,
} as const;

export type ValidationErrorCode = typeof ValidationErrorCodes[keyof typeof ValidationErrorCodes];

// ============================================================================
// Authentication Errors (2000-2999)
// ============================================================================
export const AuthenticationErrorCodes = {
  INVALID_CREDENTIALS: 2000,
  INVALID_TOKEN: 2001,
  EXPIRED_TOKEN: 2002,
  REVOKED_TOKEN: 2003,
  TOKEN_REQUIRED: 2004,
  SESSION_NOT_FOUND: 2005,
  ACCOUNT_LOCKED: 2006,
  MFA_REQUIRED: 2007,
  MFA_INVALID_CODE: 2008,
  OAUTH_PROVISIONING_FAILED: 2009,
  OAUTH_TOKEN_EXCHANGE_FAILED: 2010,
  INVALID_OAUTH_STATE: 2011,
  OAUTH_ACCOUNT_LINKED: 2012,
  PASSWORD_TOO_WEAK: 2013,
  PASSWORD_REUSE: 2014,
  SESSION_EXPIRED: 2015,
} as const;

export type AuthenticationErrorCode = typeof AuthenticationErrorCodes[keyof typeof AuthenticationErrorCodes];

// ============================================================================
// Authorization Errors (3000-3999)
// ============================================================================
export const AuthorizationErrorCodes = {
  INSUFFICIENT_PERMISSIONS: 3000,
  RESOURCE_NOT_OWNED: 3001,
  ACTION_NOT_ALLOWED: 3002,
  ACCOUNT_PRIVATE: 3003,
  ACCOUNT_BANNED: 3004,
  ACCESS_BLOCKED: 3005,
  RATE_LIMITED: 3006,
  SERVICE_UNAVAILABLE: 3007,
  FEATURE_DISABLED: 3008,
  AGE_RESTRICTED: 3009,
  GEO_BLOCKED: 3010,
} as const;

export type AuthorizationErrorCode = typeof AuthorizationErrorCodes[keyof typeof AuthorizationErrorCodes];

// ============================================================================
// Resource Errors (4000-4999)
// ============================================================================
export const ResourceErrorCodes = {
  NOT_FOUND: 4000,
  CONFLICT: 4001,
  ALREADY_EXISTS: 4002,
  DELETED: 4003,
  ARCHIVED: 4004,
  EXPIRED: 4005,
  STORAGE_FULL: 4006,
  FILE_TOO_LARGE: 4007,
  INVALID_FILE_TYPE: 4008,
  UPLOAD_FAILED: 4009,
  MEDIA_PROCESSING_FAILED: 4010,
  MEDIA_UNAVAILABLE: 4011,
  DATABASE_UNAVAILABLE: 4012,
  CACHE_UNAVAILABLE: 4013,
  SEARCH_UNAVAILABLE: 4014,
  OUT_OF_RANGE: 4015,
  INVALID_CURSOR: 4016,
  INVALID_PAGE_SIZE: 4017,
} as const;

export type ResourceErrorCode = typeof ResourceErrorCodes[keyof typeof ResourceErrorCodes];

// ============================================================================
// Rate Limiting Errors (5000-5999)
// ============================================================================
export const RateLimitErrorCodes = {
  TOO_MANY_REQUESTS: 5000,
  RATE_LIMIT_EXCEEDED: 5001,
  RATE_LIMIT_BLOCKED: 5002,
  RATE_LIMIT_RESET: 5003,
} as const;

export type RateLimitErrorCode = typeof RateLimitErrorCodes[keyof typeof RateLimitErrorCodes];

// ============================================================================
// Business Logic Errors (6000-6999)
// ============================================================================
export const BusinessLogicErrorCodes = {
  INVALID_STATE_TRANSITION: 6000,
  INVALID_ACTION: 6001,
  ALREADY_DONE: 6002,
  PENDING_APPROVAL: 6003,
  REQUEST_ALREADY_SUBMITTED: 6004,
  INVALID_SEQUENCE: 6005,
  MAXIMUM_LIMIT_REACHED: 6006,
  INVALID_MEDIA_TYPE: 6007,
  INVALID_MEDIA_SIZE: 6008,
  INVALID_MEDIA_DURATION: 6009,
  INVALID_POST_TYPE: 6010,
  INVALID_ENCRYPTION: 6011,
  KEY_EXCHANGE_FAILED: 6012,
  SESSION_NOT_FOUND: 6013,
} as const;

export type BusinessLogicErrorCode = typeof BusinessLogicErrorCodes[keyof typeof BusinessLogicErrorCodes];

// ============================================================================
// System Errors (7000-7999)
// ============================================================================
export const SystemErrorCodes = {
  INTERNAL_ERROR: 7000,
  UNEXPECTED_ERROR: 7001,
  SERVICE_UNAVAILABLE: 7002,
  GATEWAY_TIMEOUT: 7003,
  DATABASE_ERROR: 7004,
  CACHE_ERROR: 7005,
  QUEUE_ERROR: 7006,
  EXTERNAL_SERVICE_ERROR: 7007,
  CONFIGURATION_ERROR: 7008,
  MEMORY_LIMIT_EXCEEDED: 7009,
  CPU_LIMIT_EXCEEDED: 7010,
  NETWORK_ERROR: 7011,
  SSL_ERROR: 7012,
  ENCRYPTION_ERROR: 7013,
  DECRYPTION_ERROR: 7014,
  SIGNATURE_VERIFICATION_FAILED: 7015,
  KEY_EXPIRED: 7016,
  INVALID_KEY_FORMAT: 7017,
  ENCODING_ERROR: 7018,
  DECODING_ERROR: 7019,
  VALIDATION_ERROR: 7020,
} as const;

export type SystemErrorCode = typeof SystemErrorCodes[keyof typeof SystemErrorCodes];

// ============================================================================
// Base Application Error Class
// ============================================================================
export class ApplicationError extends Error {
  public readonly code: number;
  public readonly httpStatus: number;
  public readonly details?: Record<string, unknown>;
  public readonly timestamp: string;
  public readonly requestId?: string;

  constructor(
    code: number,
    message: string,
    httpStatus: number = 500,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(message);
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
    this.timestamp = new Date().toISOString();
    this.requestId = requestId;
    
    // Maintain proper prototype chain
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /**
   * Convert error to a standardized response envelope
   */
  public toResponse(): ApplicationErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        status: this.httpStatus,
        details: this.details,
        timestamp: this.timestamp,
        ...(this.requestId ? { requestId: this.requestId } : {}),
      },
    };
  }

  /**
   * Create an error from a response envelope
   */
  public static fromResponse(response: ApplicationErrorResponse): ApplicationError {
    const errorData = response.error;
    const error = new ApplicationError(
      errorData.code,
      errorData.message,
      errorData.status,
      errorData.details,
      errorData.requestId
    );
    error.timestamp = errorData.timestamp || new Date().toISOString();
    return error;
  }
}

// ============================================================================
// Specific Error Classes
// ============================================================================

/**
 * Validation Error
 */
export class ValidationError extends ApplicationError {
  constructor(
    code: ValidationErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 400, details, requestId);
  }
}

/**
 * Authentication Error
 */
export class AuthenticationError extends ApplicationError {
  constructor(
    code: AuthenticationErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 401, details, requestId);
  }
}

/**
 * Authorization Error
 */
export class AuthorizationError extends ApplicationError {
  constructor(
    code: AuthorizationErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 403, details, requestId);
  }
}

/**
 * Resource Error
 */
export class ResourceError extends ApplicationError {
  constructor(
    code: ResourceErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 404, details, requestId);
  }
}

/**
 * Rate Limit Error
 */
export class RateLimitError extends ApplicationError {
  constructor(
    code: RateLimitErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string,
    public readonly retryAfter?: number
  ) {
    super(code, message, 429, details, requestId);
  }
}

/**
 * Business Logic Error
 */
export class BusinessLogicError extends ApplicationError {
  constructor(
    code: BusinessLogicErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 422, details, requestId);
  }
}

/**
 * System Error
 */
export class SystemError extends ApplicationError {
  constructor(
    code: SystemErrorCode,
    message: string,
    details?: Record<string, unknown>,
    requestId?: string
  ) {
    super(code, message, 500, details, requestId);
  }
}

// ============================================================================
// Error Response Types
// ============================================================================
export interface ApplicationErrorResponse {
  error: {
    code: number;
    message: string;
    status: number;
    details?: Record<string, unknown>;
    timestamp: string;
    requestId?: string;
  };
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    status: number;
    details?: Record<string, unknown>;
    timestamp: string;
    requestId?: string;
  };
}

export interface SuccessResponse<T = unknown> {
  success: true;
  data: T;
}

export type ApiResult<T = unknown> = SuccessResponse<T> | ErrorResponse;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  error: ApplicationError
): ErrorResponse {
  return {
    success: false,
    error: {
      code: `ERR_${error.code}`,
      message: error.message,
      status: error.httpStatus,
      details: error.details,
      timestamp: error.timestamp,
      requestId: error.requestId,
    },
  };
}

/**
 * Check if a response is an error response
 */
export function isErrorResponse(response: ApiResult): response is ErrorResponse {
  return !response.success;
}

/**
 * Check if a response is a success response
 */
export function isSuccessResponse<T>(response: ApiResult<T>): response is SuccessResponse<T> {
  return response.success;
}

/**
 * Extract error details from an error response
 */
export function getErrorDetails(response: ErrorResponse): {
  code: string;
  message: string;
  status: number;
  details?: Record<string, unknown>;
} {
  return {
    code: response.error.code,
    message: response.error.message,
    status: response.error.status,
    details: response.error.details,
  };
}
