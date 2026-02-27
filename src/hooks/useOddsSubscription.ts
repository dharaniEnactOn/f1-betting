import { useEffect, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { OddsCache } from '../types';

interface OddsState {
  race_winner: Record<string, number | null>;
  podium: Record<string, number | null>;
  fastest_lap: Record<string, number | null>;
}

interface UseOddsSubscriptionReturn {
  odds: OddsState;
  loading: boolean;
  error: Error | null;
  connected: boolean;
}

/**
 * React hook for subscribing to real-time odds updates for a specific race
 * 
 * @param raceId - The UUID of the race weekend to subscribe to
 * @returns Object containing current odds state, loading status, error, and connection status
 * 
 * @example
 * ```tsx
 * const { odds, loading, error, connected } = useOddsSubscription(raceId);
 * 
 * if (loading) return <div>Loading odds...</div>;
 * if (error) return <div>Error: {error.message}</div>;
 * 
 * const winnerOdds = odds.race_winner[driverId];
 * ```
 */
export function useOddsSubscription(raceId: string | null): UseOddsSubscriptionReturn {
  const [odds, setOdds] = useState<OddsState>({
    race_winner: {},
    podium: {},
    fastest_lap: {},
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Don't subscribe if no raceId provided
    if (!raceId) {
      setLoading(false);
      return;
    }

    let channel: RealtimeChannel | null = null;

    const fetchInitialOdds = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch initial odds from the database
        const { data, error: fetchError } = await supabase
          .from('odds_cache')
          .select('*')
          .eq('race_weekend_id', raceId);

        if (fetchError) {
          throw new Error(`Failed to fetch odds: ${fetchError.message}`);
        }

        // Transform the data into the OddsState structure
        const newOdds: OddsState = {
          race_winner: {},
          podium: {},
          fastest_lap: {},
        };

        if (data) {
          data.forEach((entry: OddsCache) => {
            newOdds[entry.market][entry.driver_id] = entry.odds;
          });
        }

        setOdds(newOdds);
        setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'));
        setLoading(false);
      }
    };

    const setupSubscription = () => {
      // Create a channel for this race's odds updates
      channel = supabase
        .channel(`odds_cache:race_${raceId}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'odds_cache',
            filter: `race_weekend_id=eq.${raceId}`,
          },
          (payload) => {
            // Handle real-time updates
            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              const newEntry = payload.new as OddsCache;
              setOdds((prevOdds) => ({
                ...prevOdds,
                [newEntry.market]: {
                  ...prevOdds[newEntry.market],
                  [newEntry.driver_id]: newEntry.odds,
                },
              }));
            } else if (payload.eventType === 'DELETE') {
              const oldEntry = payload.old as OddsCache;
              setOdds((prevOdds) => {
                const newMarketOdds = { ...prevOdds[oldEntry.market] };
                delete newMarketOdds[oldEntry.driver_id];
                return {
                  ...prevOdds,
                  [oldEntry.market]: newMarketOdds,
                };
              });
            }
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setConnected(true);
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            setConnected(false);
          }
        });
    };

    // Fetch initial odds and set up subscription
    fetchInitialOdds().then(() => {
      setupSubscription();
    });

    // Cleanup function
    return () => {
      if (channel) {
        supabase.removeChannel(channel);
        setConnected(false);
      }
    };
  }, [raceId]);

  return { odds, loading, error, connected };
}
