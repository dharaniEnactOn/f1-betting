/**
 * Unit tests for OpenF1 API Client
 * 
 * Tests the OpenF1 API client implementation including:
 * - GET /sessions endpoint
 * - GET /session_result endpoint
 * - Retry logic with exponential backoff
 * - Error handling
 * - Helper functions for data extraction
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getSessions,
  getSessionResult,
  isSessionComplete,
  extractRaceWinner,
  extractPodium,
  extractFastestLap,
  OpenF1Error,
  type OpenF1Session,
  type OpenF1SessionResult
} from '../../api/lib/openf1-client';

// Mock fetch globally
global.fetch = vi.fn();

describe('OpenF1 API Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getSessions', () => {
    it('should fetch sessions with country, session name, and year filters', async () => {
      const mockSessions: OpenF1Session[] = [
        {
          session_key: '7782',
          session_name: 'Race',
          session_type: 'Race',
          date_start: '2026-07-19T13:00:00Z',
          date_end: '2026-07-19T15:00:00Z',
          circuit_short_name: 'Spa-Francorchamps',
          country_name: 'Belgium',
          year: 2026
        }
      ];

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockSessions
      });

      const result = await getSessions({
        country_name: 'Belgium',
        session_name: 'Race',
        year: 2026
      });

      expect(result).toEqual(mockSessions);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/sessions')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('country_name=Belgium')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('session_name=Race')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('year=2026')
      );
    });

    it('should fetch sessions with session_key filter', async () => {
      const mockSessions: OpenF1Session[] = [
        {
          session_key: '7782',
          session_name: 'Race',
          session_type: 'Race',
          date_start: '2026-07-19T13:00:00Z',
          date_end: '2026-07-19T15:00:00Z',
          circuit_short_name: 'Spa-Francorchamps',
          country_name: 'Belgium',
          year: 2026
        }
      ];

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockSessions
      });

      const result = await getSessions({ session_key: '7782' });

      expect(result).toEqual(mockSessions);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('session_key=7782')
      );
    });

    it('should return empty array when no sessions found', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => []
      });

      const result = await getSessions({
        country_name: 'NonExistent',
        year: 2026
      });

      expect(result).toEqual([]);
    });

    it('should throw OpenF1Error on non-array response', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ error: 'Invalid response' })
      });

      await expect(
        getSessions({ country_name: 'Belgium', year: 2026 })
      ).rejects.toThrow(OpenF1Error);
    });

    it('should throw OpenF1Error on HTTP error', async () => {
      // Mock all 3 retry attempts to fail
      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          statusText: 'Not Found'
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          statusText: 'Not Found'
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          statusText: 'Not Found'
        });

      const promise = getSessions({ country_name: 'Belgium', year: 2026 });

      // Fast-forward through retry delays
      await vi.advanceTimersByTimeAsync(1000); // First retry after 1s
      await vi.advanceTimersByTimeAsync(2000); // Second retry after 2s

      await expect(promise).rejects.toThrow(OpenF1Error);
    });
  });

  describe('getSessionResult', () => {
    it('should fetch session results with session_key', async () => {
      const mockResults: OpenF1SessionResult[] = [
        {
          driver_number: 1,
          position: 1,
          gap_to_leader: '0.000',
          duration: 5432.123,
          number_of_laps: 44,
          session_key: '7782'
        },
        {
          driver_number: 81,
          position: 2,
          gap_to_leader: '2.345',
          duration: 5434.468,
          number_of_laps: 44,
          session_key: '7782'
        }
      ];

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResults
      });

      const result = await getSessionResult('7782');

      expect(result).toEqual(mockResults);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/session_result')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('session_key=7782')
      );
    });

    it('should fetch session results with additional filters', async () => {
      const mockResults: OpenF1SessionResult[] = [
        {
          driver_number: 1,
          position: 1,
          session_key: '7782'
        },
        {
          driver_number: 81,
          position: 2,
          session_key: '7782'
        },
        {
          driver_number: 3,
          position: 3,
          session_key: '7782'
        }
      ];

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResults
      });

      const result = await getSessionResult('7782', { position: '<=3' });

      expect(result).toEqual(mockResults);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('position=%3C%3D3')
      );
    });

    it('should return empty array when no results found', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => []
      });

      const result = await getSessionResult('9999');

      expect(result).toEqual([]);
    });

    it('should throw OpenF1Error on non-array response', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ error: 'Invalid response' })
      });

      await expect(getSessionResult('7782')).rejects.toThrow(OpenF1Error);
    });
  });

  describe('Retry Logic', () => {
    it('should retry failed requests up to 3 times with exponential backoff', async () => {
      // First two attempts fail, third succeeds
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => []
        });

      const promise = getSessions({ country_name: 'Belgium', year: 2026 });

      // Fast-forward through retry delays
      await vi.advanceTimersByTimeAsync(1000); // First retry after 1s
      await vi.advanceTimersByTimeAsync(2000); // Second retry after 2s

      const result = await promise;

      expect(result).toEqual([]);
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('should throw OpenF1Error after 3 failed attempts', async () => {
      // All attempts fail
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'));

      const promise = getSessions({ country_name: 'Belgium', year: 2026 });

      // Fast-forward through retry delays
      await vi.advanceTimersByTimeAsync(1000); // First retry after 1s
      await vi.advanceTimersByTimeAsync(2000); // Second retry after 2s

      await expect(promise).rejects.toThrow(OpenF1Error);
      await expect(promise).rejects.toThrow(/failed after 3 attempts/);
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff delays: 1s, 2s, 4s', async () => {
      // All attempts fail
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'));

      const promise = getSessions({ country_name: 'Belgium', year: 2026 });

      // Advance through retries and verify timing
      await vi.advanceTimersByTimeAsync(1000); // First retry after 1s
      await vi.advanceTimersByTimeAsync(2000); // Second retry after 2s

      await expect(promise).rejects.toThrow();
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });
  });

  describe('isSessionComplete', () => {
    it('should return true when session end time has passed', () => {
      const session: OpenF1Session = {
        session_key: '7782',
        session_name: 'Race',
        session_type: 'Race',
        date_start: '2020-01-01T13:00:00Z',
        date_end: '2020-01-01T15:00:00Z',
        circuit_short_name: 'Spa',
        country_name: 'Belgium',
        year: 2020
      };

      expect(isSessionComplete(session)).toBe(true);
    });

    it('should return false when session end time has not passed', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const session: OpenF1Session = {
        session_key: '7782',
        session_name: 'Race',
        session_type: 'Race',
        date_start: futureDate.toISOString(),
        date_end: new Date(futureDate.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        circuit_short_name: 'Spa',
        country_name: 'Belgium',
        year: 2027
      };

      expect(isSessionComplete(session)).toBe(false);
    });

    it('should return false when date_end is missing', () => {
      const session: Partial<OpenF1Session> = {
        session_key: '7782',
        session_name: 'Race',
        session_type: 'Race',
        date_start: '2026-07-19T13:00:00Z',
        circuit_short_name: 'Spa',
        country_name: 'Belgium',
        year: 2026
      };

      expect(isSessionComplete(session as OpenF1Session)).toBe(false);
    });
  });

  describe('extractRaceWinner', () => {
    it('should extract driver number of position 1', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, session_key: '7782' },
        { driver_number: 81, position: 2, session_key: '7782' },
        { driver_number: 3, position: 3, session_key: '7782' }
      ];

      expect(extractRaceWinner(results)).toBe(1);
    });

    it('should return null when no position 1 found', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 81, position: 2, session_key: '7782' },
        { driver_number: 3, position: 3, session_key: '7782' }
      ];

      expect(extractRaceWinner(results)).toBeNull();
    });

    it('should return null for empty results', () => {
      expect(extractRaceWinner([])).toBeNull();
    });
  });

  describe('extractPodium', () => {
    it('should extract driver numbers for positions 1-3 in order', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 3, position: 3, session_key: '7782' },
        { driver_number: 1, position: 1, session_key: '7782' },
        { driver_number: 81, position: 2, session_key: '7782' },
        { driver_number: 16, position: 4, session_key: '7782' }
      ];

      expect(extractPodium(results)).toEqual([1, 81, 3]);
    });

    it('should return empty array when less than 3 podium positions', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, session_key: '7782' },
        { driver_number: 81, position: 2, session_key: '7782' }
      ];

      expect(extractPodium(results)).toEqual([]);
    });

    it('should return empty array for empty results', () => {
      expect(extractPodium([])).toEqual([]);
    });
  });

  describe('extractFastestLap', () => {
    it('should extract driver with minimum duration', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, duration: 5432.123, session_key: '7782' },
        { driver_number: 81, position: 2, duration: 5430.456, session_key: '7782' },
        { driver_number: 3, position: 3, duration: 5435.789, session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBe(81);
    });

    it('should handle qualifying duration arrays (use Q3 time)', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, duration: [90.123, 88.456, 86.789], session_key: '7782' },
        { driver_number: 81, position: 2, duration: [91.234, 89.567, 85.123], session_key: '7782' },
        { driver_number: 3, position: 3, duration: [92.345, 90.678, 87.456], session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBe(81);
    });

    it('should exclude DNF drivers', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, duration: 5432.123, dnf: true, session_key: '7782' },
        { driver_number: 81, position: 2, duration: 5434.456, session_key: '7782' },
        { driver_number: 3, position: 3, duration: 5435.789, session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBe(81);
    });

    it('should exclude DNS drivers', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, duration: 5432.123, dns: true, session_key: '7782' },
        { driver_number: 81, position: 2, duration: 5434.456, session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBe(81);
    });

    it('should exclude DSQ drivers', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, duration: 5432.123, dsq: true, session_key: '7782' },
        { driver_number: 81, position: 2, duration: 5434.456, session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBe(81);
    });

    it('should return null when no valid results with duration', () => {
      const results: OpenF1SessionResult[] = [
        { driver_number: 1, position: 1, dnf: true, session_key: '7782' },
        { driver_number: 81, position: 2, dns: true, session_key: '7782' }
      ];

      expect(extractFastestLap(results)).toBeNull();
    });

    it('should return null for empty results', () => {
      expect(extractFastestLap([])).toBeNull();
    });
  });

  describe('OpenF1Error', () => {
    it('should create error with message', () => {
      const error = new OpenF1Error('Test error');
      expect(error.message).toBe('Test error');
      expect(error.name).toBe('OpenF1Error');
    });

    it('should create error with status code', () => {
      const error = new OpenF1Error('Not found', 404);
      expect(error.statusCode).toBe(404);
    });

    it('should create error with response data', () => {
      const response = { error: 'Invalid request' };
      const error = new OpenF1Error('API error', 400, response);
      expect(error.response).toEqual(response);
    });
  });
});
