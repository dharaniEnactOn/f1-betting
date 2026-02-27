import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useOddsSubscription } from '../../src/hooks/useOddsSubscription';
import { supabase } from '../../src/lib/supabase';

// Mock Supabase client
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    channel: vi.fn(),
    removeChannel: vi.fn(),
  },
}));

describe('useOddsSubscription', () => {
  const mockRaceId = 'test-race-id-123';
  let mockChannel: any;
  let mockSubscribe: any;
  let mockOn: any;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Setup mock channel
    mockSubscribe = vi.fn((callback) => {
      // Simulate successful subscription
      setTimeout(() => callback('SUBSCRIBED'), 0);
      return mockChannel;
    });

    mockOn = vi.fn(() => ({
      subscribe: mockSubscribe,
    }));

    mockChannel = {
      on: mockOn,
    };

    // Mock supabase.channel
    (supabase.channel as any).mockReturnValue(mockChannel);

    // Mock supabase.from for initial fetch
    const mockSelect = vi.fn(() => ({
      eq: vi.fn(() => Promise.resolve({
        data: [
          {
            id: '1',
            race_weekend_id: mockRaceId,
            market: 'race_winner',
            driver_id: 'driver-1',
            odds: 2.5,
            total_pool: 1000,
            total_on_driver: 400,
            updated_at: new Date().toISOString(),
          },
          {
            id: '2',
            race_weekend_id: mockRaceId,
            market: 'podium',
            driver_id: 'driver-2',
            odds: 3.0,
            total_pool: 1500,
            total_on_driver: 500,
            updated_at: new Date().toISOString(),
          },
        ],
        error: null,
      })),
    }));

    (supabase.from as any).mockReturnValue({
      select: mockSelect,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch initial odds on mount', async () => {
    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    // Initially loading
    expect(result.current.loading).toBe(true);
    expect(result.current.odds).toEqual({
      race_winner: {},
      podium: {},
      fastest_lap: {},
    });

    // Wait for initial fetch to complete
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Check that odds were loaded
    expect(result.current.odds.race_winner['driver-1']).toBe(2.5);
    expect(result.current.odds.podium['driver-2']).toBe(3.0);
    expect(result.current.error).toBeNull();
  });

  it('should establish Realtime subscription after initial fetch', async () => {
    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Verify channel was created with correct name
    expect(supabase.channel).toHaveBeenCalledWith(`odds_cache:race_${mockRaceId}`);

    // Verify subscription was set up with correct filter
    expect(mockOn).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({
        event: '*',
        schema: 'public',
        table: 'odds_cache',
        filter: `race_weekend_id=eq.${mockRaceId}`,
      }),
      expect.any(Function)
    );

    // Verify subscribe was called
    expect(mockSubscribe).toHaveBeenCalled();
  });

  it('should set connected to true when subscription is established', async () => {
    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Wait for subscription status callback
    await waitFor(() => {
      expect(result.current.connected).toBe(true);
    });
  });

  it('should not subscribe when raceId is null', () => {
    const { result } = renderHook(() => useOddsSubscription(null));

    expect(result.current.loading).toBe(false);
    expect(supabase.channel).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(false);
  });

  it('should cleanup subscription on unmount', async () => {
    const { result, unmount } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Unmount the hook
    unmount();

    // Verify channel was removed
    expect(supabase.removeChannel).toHaveBeenCalledWith(mockChannel);
  });

  it('should handle fetch errors gracefully', async () => {
    // Mock fetch error
    (supabase.from as any).mockReturnValue({
      select: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({
          data: null,
          error: { message: 'Database error' },
        })),
      })),
    });

    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).not.toBeNull();
    expect(result.current.error?.message).toContain('Failed to fetch odds');
  });

  it('should update odds when receiving INSERT event', async () => {
    let realtimeCallback: any;

    // Capture the realtime callback
    mockOn = vi.fn((event, config, callback) => {
      realtimeCallback = callback;
      return { subscribe: mockSubscribe };
    });
    mockChannel.on = mockOn;

    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Simulate INSERT event
    realtimeCallback({
      eventType: 'INSERT',
      new: {
        id: '3',
        race_weekend_id: mockRaceId,
        market: 'fastest_lap',
        driver_id: 'driver-3',
        odds: 4.0,
        total_pool: 2000,
        total_on_driver: 500,
        updated_at: new Date().toISOString(),
      },
    });

    await waitFor(() => {
      expect(result.current.odds.fastest_lap['driver-3']).toBe(4.0);
    });
  });

  it('should update odds when receiving UPDATE event', async () => {
    let realtimeCallback: any;

    mockOn = vi.fn((event, config, callback) => {
      realtimeCallback = callback;
      return { subscribe: mockSubscribe };
    });
    mockChannel.on = mockOn;

    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Simulate UPDATE event
    realtimeCallback({
      eventType: 'UPDATE',
      new: {
        id: '1',
        race_weekend_id: mockRaceId,
        market: 'race_winner',
        driver_id: 'driver-1',
        odds: 3.5, // Updated odds
        total_pool: 1200,
        total_on_driver: 400,
        updated_at: new Date().toISOString(),
      },
    });

    await waitFor(() => {
      expect(result.current.odds.race_winner['driver-1']).toBe(3.5);
    });
  });

  it('should remove odds when receiving DELETE event', async () => {
    let realtimeCallback: any;

    mockOn = vi.fn((event, config, callback) => {
      realtimeCallback = callback;
      return { subscribe: mockSubscribe };
    });
    mockChannel.on = mockOn;

    const { result } = renderHook(() => useOddsSubscription(mockRaceId));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Verify initial state
    expect(result.current.odds.race_winner['driver-1']).toBe(2.5);

    // Simulate DELETE event
    realtimeCallback({
      eventType: 'DELETE',
      old: {
        id: '1',
        race_weekend_id: mockRaceId,
        market: 'race_winner',
        driver_id: 'driver-1',
      },
    });

    await waitFor(() => {
      expect(result.current.odds.race_winner['driver-1']).toBeUndefined();
    });
  });
});
