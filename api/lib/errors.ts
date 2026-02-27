/**
 * Backend Error Handling Utilities
 * 
 * Provides standardized error response format and error handling for API endpoints.
 * 
 * Validates: Requirements 27.1, 27.2, 27.3
 */

import type { VercelResponse } from '@vercel/node';

/**
 * Standard error response format
 */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Error codes for different error types
 */
export enum ErrorCode {
  // User Input Errors (4xx)
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  INVALID_BET_AMOUNT = 'INVALID_BET_AMOUNT',
  DUPLICATE_BET = 'DUPLICATE_BET',
  INVALID_DRIVER = 'INVALID_DRIVER',
  INVALID_INVITE_CODE = 'INVALID_INVITE_CODE',
  MINIMUM_RAISE_NOT_MET = 'MINIMUM_RAISE_NOT_MET',
  
  // Authorization Errors (4xx)
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  
  // State Errors (4xx)
  INVALID_STAGE = 'INVALID_STAGE',
  RACE_ALREADY_ACTIVE = 'RACE_ALREADY_ACTIVE',
  STAGE_DEADLINE_PASSED = 'STAGE_DEADLINE_PASSED',
  
  // External API Errors
  OPENF1_UNREACHABLE = 'OPENF1_UNREACHABLE',
  OPENF1_INVALID_DATA = 'OPENF1_INVALID_DATA',
  
  // Database Errors
  SUPABASE_CONNECTION_ERROR = 'SUPABASE_CONNECTION_ERROR',
  CONSTRAINT_VIOLATION = 'CONSTRAINT_VIOLATION',
  
  // Generic Errors
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }

  toJSON(): ErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
    };
  }
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  code: ErrorCode,
  message: string,
  details?: any
): ErrorResponse {
  return {
    error: {
      code,
      message,
      details,
    },
  };
}

/**
 * Send error response to client
 * 
 * @param res - Vercel response object
 * @param error - Error object or ApiError
 * @param fallbackMessage - Fallback message if error is not an ApiError
 */
export function sendErrorResponse(
  res: VercelResponse,
  error: any,
  fallbackMessage: string = 'An error occurred'
): void {
  if (error instanceof ApiError) {
    res.status(error.statusCode).json(error.toJSON());
  } else if (error?.code && error?.message) {
    // Error with code and message
    const statusCode = getStatusCodeForError(error.code);
    res.status(statusCode).json(
      createErrorResponse(error.code, error.message, error.details)
    );
  } else {
    // Generic error
    res.status(500).json(
      createErrorResponse(
        ErrorCode.INTERNAL_SERVER_ERROR,
        error?.message || fallbackMessage
      )
    );
  }
}

/**
 * Get HTTP status code for error code
 */
function getStatusCodeForError(code: ErrorCode): number {
  switch (code) {
    // 400 Bad Request
    case ErrorCode.INSUFFICIENT_BALANCE:
    case ErrorCode.INVALID_BET_AMOUNT:
    case ErrorCode.DUPLICATE_BET:
    case ErrorCode.INVALID_DRIVER:
    case ErrorCode.INVALID_INVITE_CODE:
    case ErrorCode.MINIMUM_RAISE_NOT_MET:
      return 400;

    // 401 Unauthorized
    case ErrorCode.UNAUTHORIZED:
      return 401;

    // 403 Forbidden
    case ErrorCode.FORBIDDEN:
      return 403;

    // 409 Conflict
    case ErrorCode.INVALID_STAGE:
    case ErrorCode.RACE_ALREADY_ACTIVE:
    case ErrorCode.STAGE_DEADLINE_PASSED:
    case ErrorCode.CONSTRAINT_VIOLATION:
      return 409;

    // 502 Bad Gateway (external API errors)
    case ErrorCode.OPENF1_UNREACHABLE:
    case ErrorCode.OPENF1_INVALID_DATA:
      return 502;

    // 503 Service Unavailable (database errors)
    case ErrorCode.SUPABASE_CONNECTION_ERROR:
      return 503;

    // 500 Internal Server Error (default)
    default:
      return 500;
  }
}

/**
 * Log error to console and optionally to database
 * 
 * @param context - Context where error occurred
 * @param error - Error object
 * @param details - Additional details
 */
export function logError(context: string, error: any, details?: any): void {
  console.error(`[${context}]`, {
    error: error?.message || error,
    stack: error?.stack,
    details,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Validate required fields in request body
 * 
 * @param body - Request body
 * @param requiredFields - Array of required field names
 * @throws ApiError if any required field is missing
 */
export function validateRequiredFields(
  body: any,
  requiredFields: string[]
): void {
  const missingFields = requiredFields.filter(field => !body[field]);

  if (missingFields.length > 0) {
    throw new ApiError(
      ErrorCode.INVALID_BET_AMOUNT,
      `Missing required fields: ${missingFields.join(', ')}`,
      400,
      { missingFields }
    );
  }
}

/**
 * Check if error is a Supabase error
 */
export function isSupabaseError(error: any): boolean {
  return (
    error?.code?.startsWith('PGRST') ||
    error?.message?.includes('Supabase') ||
    error?.message?.includes('database')
  );
}

/**
 * Check if error is a constraint violation
 */
export function isConstraintViolation(error: any): boolean {
  return (
    error?.code === '23505' || // unique_violation
    error?.code === '23503' || // foreign_key_violation
    error?.code === '23502'    // not_null_violation
  );
}

/**
 * Parse Supabase error and convert to ApiError
 */
export function parseSupabaseError(error: any): ApiError {
  if (isConstraintViolation(error)) {
    return new ApiError(
      ErrorCode.CONSTRAINT_VIOLATION,
      'Database constraint violation',
      409,
      { originalError: error.message }
    );
  }

  if (isSupabaseError(error)) {
    return new ApiError(
      ErrorCode.SUPABASE_CONNECTION_ERROR,
      'Database connection error',
      503,
      { originalError: error.message }
    );
  }

  return new ApiError(
    ErrorCode.INTERNAL_SERVER_ERROR,
    error?.message || 'An error occurred',
    500
  );
}
