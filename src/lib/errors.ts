/**
 * Error Handling Utilities
 * 
 * Provides standardized error response format, retry logic with exponential backoff,
 * and error toast notification system integration.
 * 
 * Validates: Requirements 27.1, 27.2, 27.3, 27.4
 */

import toast from 'react-hot-toast';

/**
 * Standard error response format
 */
export interface ErrorResponse {
  error: {
    code: string; // e.g., "INSUFFICIENT_BALANCE"
    message: string; // Human-readable error message
    details?: any; // Additional context
  };
}

/**
 * Error codes for different error types
 */
export const ErrorCode = {
  // User Input Errors (4xx)
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  INVALID_BET_AMOUNT: 'INVALID_BET_AMOUNT',
  DUPLICATE_BET: 'DUPLICATE_BET',
  INVALID_DRIVER: 'INVALID_DRIVER',
  INVALID_INVITE_CODE: 'INVALID_INVITE_CODE',
  MINIMUM_RAISE_NOT_MET: 'MINIMUM_RAISE_NOT_MET',
  
  // Authorization Errors (4xx)
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  
  // State Errors (4xx)
  INVALID_STAGE: 'INVALID_STAGE',
  RACE_ALREADY_ACTIVE: 'RACE_ALREADY_ACTIVE',
  STAGE_DEADLINE_PASSED: 'STAGE_DEADLINE_PASSED',
  
  // External API Errors
  OPENF1_UNREACHABLE: 'OPENF1_UNREACHABLE',
  OPENF1_INVALID_DATA: 'OPENF1_INVALID_DATA',
  
  // Database Errors
  SUPABASE_CONNECTION_ERROR: 'SUPABASE_CONNECTION_ERROR',
  CONSTRAINT_VIOLATION: 'CONSTRAINT_VIOLATION',
  
  // Generic Errors
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

export type ErrorCode = typeof ErrorCode[keyof typeof ErrorCode];

/**
 * Custom error class for application errors
 */
export class AppError extends Error {
  code: ErrorCode;
  details?: any;
  statusCode: number;

  constructor(
    code: ErrorCode,
    message: string,
    details?: any,
    statusCode: number = 500
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
    this.statusCode = statusCode;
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
 * Display error toast notification to user
 * 
 * @param error - Error object or error message
 * @param fallbackMessage - Fallback message if error is not a string
 */
export function showErrorToast(error: any, fallbackMessage: string = 'An error occurred'): void {
  let message: string;

  if (typeof error === 'string') {
    message = error;
  } else if (error instanceof AppError) {
    message = error.message;
  } else if (error?.error?.message) {
    message = error.error.message;
  } else if (error?.message) {
    message = error.message;
  } else {
    message = fallbackMessage;
  }

  toast.error(message);
}

/**
 * Display success toast notification to user
 */
export function showSuccessToast(message: string): void {
  toast.success(message);
}

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry options for exponential backoff
 */
export interface RetryOptions {
  maxRetries?: number; // Default: 3
  initialDelay?: number; // Default: 1000ms (1 second)
  maxDelay?: number; // Default: 8000ms (8 seconds)
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Retry a function with exponential backoff
 * 
 * Implements exponential backoff with delays: 1s, 2s, 4s (default)
 * 
 * @param fn - Function to retry
 * @param options - Retry options
 * @returns Result of the function
 * @throws Last error if all retries fail
 * 
 * Validates: Requirement 27.4
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 8000,
    onRetry,
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // Don't retry on the last attempt
      if (attempt === maxRetries - 1) {
        break;
      }

      // Calculate exponential backoff delay: 1s, 2s, 4s, 8s (capped at maxDelay)
      const delay = Math.min(initialDelay * Math.pow(2, attempt), maxDelay);

      // Call onRetry callback if provided
      if (onRetry) {
        onRetry(attempt + 1, lastError);
      }

      // Log retry attempt (development only)
      if (import.meta.env.DEV) {
        console.warn(
          `Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms delay`,
          lastError
        );
      }

      await sleep(delay);
    }
  }

  // All retries exhausted
  throw lastError;
}

/**
 * Parse error from API response
 * 
 * @param response - Fetch response object
 * @returns Parsed error response
 */
export async function parseErrorResponse(response: Response): Promise<ErrorResponse> {
  try {
    const data = await response.json();
    
    if (data.error) {
      return data;
    }

    // If response doesn't have error field, create one
    return createErrorResponse(
      ErrorCode.UNKNOWN_ERROR,
      data.message || response.statusText || 'An error occurred',
      data
    );
  } catch {
    // If JSON parsing fails, return generic error
    return createErrorResponse(
      ErrorCode.UNKNOWN_ERROR,
      response.statusText || 'An error occurred'
    );
  }
}

/**
 * Handle API error and display toast
 * 
 * @param error - Error object
 * @param fallbackMessage - Fallback message if error cannot be parsed
 */
export async function handleApiError(
  error: any,
  fallbackMessage: string = 'An error occurred'
): Promise<void> {
  if (error instanceof Response) {
    const errorResponse = await parseErrorResponse(error);
    showErrorToast(errorResponse.error.message);
  } else {
    showErrorToast(error, fallbackMessage);
  }
}

/**
 * Log error to console (development only)
 * 
 * @param context - Context where error occurred
 * @param error - Error object
 * @param details - Additional details
 */
export function logError(context: string, error: any, details?: any): void {
  if (import.meta.env.DEV) {
    console.error(`[${context}]`, error, details);
  }
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: any): boolean {
  return (
    error instanceof TypeError &&
    (error.message.includes('fetch') ||
      error.message.includes('network') ||
      error.message.includes('Failed to fetch'))
  );
}

/**
 * Check if error is an authentication error
 */
export function isAuthError(error: any): boolean {
  return (
    error?.code === ErrorCode.UNAUTHORIZED ||
    error?.statusCode === 401 ||
    error?.status === 401
  );
}

/**
 * Check if error is a Supabase connection error
 */
export function isSupabaseError(error: any): boolean {
  return (
    error?.code === ErrorCode.SUPABASE_CONNECTION_ERROR ||
    error?.message?.includes('Supabase') ||
    error?.message?.includes('database')
  );
}
