/**
 * OpenF1 API Client
 * 
 * Client for interacting with the OpenF1 API (https://api.openf1.org/v1)
 * Implements retry logic with exponential backoff for resilient API calls.
 * 
 * Validates: Requirements 13.1, 13.2, 27.4
 */

const OPENF1_BASE_URL = 'https://api.openf1.org/v1';
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

/**
 * OpenF1 Session Response
 * Represents a single F1 session (practice, qualifying, race)
 */
export interface OpenF1Session {
  session_key: string;
  session_name: string;
  session_type: string;
  date_start: string; // ISO 8601 datetime
  date_end: string; // ISO 8601 datetime
  circuit_short_name: string;
  country_name: string;
  year: number;
  gmt_offset?: string;
  location?: string;
  meeting_key?: string;
}

/**
 * OpenF1 Session Result Response
 * Represents final standings after a session
 */
export interface OpenF1SessionResult {
  driver_number: number;
  position: number;
  gap_to_leader?: string;
  duration?: number | number[]; // Single value for race, array [Q1, Q2, Q3] for qualifying
  dnf?: boolean;
  dns?: boolean;
  dsq?: boolean;
  number_of_laps?: number;
  session_key: string;
}

/**
 * Error thrown when OpenF1 API request fails
 */
export class OpenF1Error extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: any,
    public isNetworkError: boolean = false
  ) {
    super(message);
    this.name = 'OpenF1Error';
  }
}

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry wrapper with exponential backoff
 * Retries failed requests up to MAX_RETRIES times with delays: 1s, 2s, 4s
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  context: string
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      // Don't retry on the last attempt
      if (attempt === MAX_RETRIES - 1) {
        break;
      }
      
      // Calculate exponential backoff delay: 1s, 2s, 4s
      const delay = INITIAL_RETRY_DELAY * Math.pow(2, attempt);
      
      console.warn(
        `${context} failed (attempt ${attempt + 1}/${MAX_RETRIES}). Retrying in ${delay}ms...`,
        error
      );
      
      await sleep(delay);
    }
  }
  
  // All retries exhausted
  throw new OpenF1Error(
    `${context} failed after ${MAX_RETRIES} attempts: ${lastError?.message}`,
    undefined,
    lastError
  );
}

/**
 * Make a GET request to OpenF1 API with retry logic
 */
async function fetchWithRetry(
  endpoint: string,
  params: Record<string, string | number> = {}
): Promise<any> {
  const url = new URL(`${OPENF1_BASE_URL}${endpoint}`);
  
  // Add query parameters
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.append(key, String(value));
  });
  
  return withRetry(async () => {
    try {
      const response = await fetch(url.toString());
      
      if (!response.ok) {
        throw new OpenF1Error(
          `OpenF1 API request failed: ${response.statusText}`,
          response.status
        );
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      // Check if it's a network error (fetch failed)
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw new OpenF1Error(
          'OpenF1 API is unreachable - network error',
          undefined,
          undefined,
          true // isNetworkError
        );
      }
      throw error;
    }
  }, `OpenF1 API request to ${endpoint}`);
}

/**
 * Get sessions from OpenF1 API
 * 
 * @param filters - Query filters (country_name, session_name, year, session_key)
 * @returns Array of session objects
 * 
 * Example:
 * - getSessions({ country_name: 'Belgium', session_name: 'Race', year: 2026 })
 * - getSessions({ session_key: '7782' })
 */
export async function getSessions(
  filters: {
    country_name?: string;
    session_name?: string;
    year?: number;
    session_key?: string;
  }
): Promise<OpenF1Session[]> {
  const params: Record<string, string | number> = {};
  
  if (filters.country_name) params.country_name = filters.country_name;
  if (filters.session_name) params.session_name = filters.session_name;
  if (filters.year) params.year = filters.year;
  if (filters.session_key) params.session_key = filters.session_key;
  
  const data = await fetchWithRetry('/sessions', params);
  
  if (!Array.isArray(data)) {
    throw new OpenF1Error('Invalid response format: expected array of sessions');
  }
  
  return data;
}

/**
 * Get session results from OpenF1 API
 * 
 * @param sessionKey - The session key to fetch results for
 * @param filters - Optional filters (e.g., position<=3 for podium)
 * @returns Array of session result objects
 * 
 * Example:
 * - getSessionResult('7782') // All results
 * - getSessionResult('7782', { position: '<=3' }) // Top 3 only
 */
export async function getSessionResult(
  sessionKey: string,
  filters?: Record<string, string>
): Promise<OpenF1SessionResult[]> {
  const params: Record<string, string | number> = {
    session_key: sessionKey
  };
  
  // Add optional filters
  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      params[key] = value;
    });
  }
  
  const data = await fetchWithRetry('/session_result', params);
  
  if (!Array.isArray(data)) {
    throw new OpenF1Error('Invalid response format: expected array of session results');
  }
  
  return data;
}

/**
 * Check if a session has completed
 * 
 * @param session - The session to check
 * @returns true if the session has ended, false otherwise
 */
export function isSessionComplete(session: OpenF1Session): boolean {
  if (!session.date_end) {
    return false;
  }
  
  const endTime = new Date(session.date_end);
  const now = new Date();
  
  return now > endTime;
}

/**
 * Extract race winner from session results
 * 
 * @param results - Array of session results
 * @returns Driver number of the winner, or null if not found
 */
export function extractRaceWinner(results: OpenF1SessionResult[]): number | null {
  const winner = results.find(r => r.position === 1);
  return winner?.driver_number ?? null;
}

/**
 * Extract podium finishers from session results
 * 
 * @param results - Array of session results
 * @returns Array of driver numbers for positions 1-3, or empty array if not found
 */
export function extractPodium(results: OpenF1SessionResult[]): number[] {
  const podium = results
    .filter(r => r.position >= 1 && r.position <= 3)
    .sort((a, b) => a.position - b.position)
    .map(r => r.driver_number);
  
  return podium.length === 3 ? podium : [];
}

/**
 * Extract fastest lap driver from session results
 * 
 * @param results - Array of session results
 * @returns Driver number of fastest lap holder, or null if not found
 */
export function extractFastestLap(results: OpenF1SessionResult[]): number | null {
  // Filter out DNF/DNS/DSQ and results without duration
  const validResults = results.filter(r => 
    !r.dnf && !r.dns && !r.dsq && r.duration !== undefined
  );
  
  if (validResults.length === 0) {
    return null;
  }
  
  // Find the result with minimum duration
  // For qualifying, duration is an array [Q1, Q2, Q3], use the last value (Q3)
  const fastestLapDriver = validResults.reduce((fastest, current) => {
    const currentDuration = Array.isArray(current.duration) 
      ? current.duration[current.duration.length - 1]
      : current.duration;
    
    const fastestDuration = Array.isArray(fastest.duration)
      ? fastest.duration[fastest.duration.length - 1]
      : fastest.duration;
    
    return currentDuration! < fastestDuration! ? current : fastest;
  });
  
  return fastestLapDriver.driver_number;
}
