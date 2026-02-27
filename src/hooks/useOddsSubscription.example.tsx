/**
 * Example usage of useOddsSubscription hook
 * 
 * This file demonstrates how to integrate the odds subscription hook
 * into a React component for the betting page.
 */

import { useOddsSubscription } from './useOddsSubscription';
import { motion } from 'framer-motion';

interface BettingPageProps {
  raceId: string;
}

export function BettingPageExample({ raceId }: BettingPageProps) {
  const { odds, loading, error, connected } = useOddsSubscription(raceId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl">Loading odds...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-red-500">
          <h2 className="text-xl font-bold mb-2">Error Loading Odds</h2>
          <p>{error.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      {/* Connection Status Indicator */}
      <div className="mb-4 flex items-center gap-2">
        <div
          className={`w-3 h-3 rounded-full ${
            connected ? 'bg-green-500' : 'bg-red-500'
          }`}
        />
        <span className="text-sm text-gray-600">
          {connected ? 'Live odds updates' : 'Reconnecting...'}
        </span>
      </div>

      {/* Race Winner Market */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Race Winner</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(odds.race_winner).map(([driverId, oddsValue]) => (
            <DriverOddsCard
              key={driverId}
              driverId={driverId}
              odds={oddsValue}
              market="race_winner"
            />
          ))}
        </div>
      </div>

      {/* Podium Market */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Podium Top 3</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(odds.podium).map(([driverId, oddsValue]) => (
            <DriverOddsCard
              key={driverId}
              driverId={driverId}
              odds={oddsValue}
              market="podium"
            />
          ))}
        </div>
      </div>

      {/* Fastest Lap Market */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Fastest Lap</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(odds.fastest_lap).map(([driverId, oddsValue]) => (
            <DriverOddsCard
              key={driverId}
              driverId={driverId}
              odds={oddsValue}
              market="fastest_lap"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface DriverOddsCardProps {
  driverId: string;
  odds: number | null;
  market: string;
}

function DriverOddsCard({ driverId, odds, market }: DriverOddsCardProps) {
  return (
    <motion.div
      className="bg-white rounded-lg shadow-md p-4 cursor-pointer hover:shadow-lg transition-shadow"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      <div className="flex justify-between items-center">
        <div>
          <h3 className="font-bold text-lg">Driver {driverId}</h3>
          <p className="text-sm text-gray-600">{market}</p>
        </div>
        <motion.div
          key={odds} // Key change triggers animation
          initial={{ scale: 1.2, color: '#e8002d' }}
          animate={{ scale: 1, color: '#000000' }}
          transition={{ duration: 0.3 }}
          className="text-2xl font-bold"
        >
          {odds !== null ? `${odds.toFixed(2)}x` : 'N/A'}
        </motion.div>
      </div>
    </motion.div>
  );
}

/**
 * Example with Stage 1 (Blind Bet) - Hide Odds
 */
export function BlindBetExample({ raceId, stage }: { raceId: string; stage: number }) {
  const { odds, loading, error } = useOddsSubscription(raceId);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <div>
      {Object.entries(odds.race_winner).map(([driverId, oddsValue]) => (
        <div key={driverId} className="p-4 border rounded">
          <h3>Driver {driverId}</h3>
          {/* Hide odds in Stage 1 (Blind Bet) */}
          <p className="text-xl font-bold">
            {stage === 1 ? '?' : oddsValue !== null ? `${oddsValue.toFixed(2)}x` : 'N/A'}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Example with Error Handling and Fallback
 */
export function RobustOddsDisplay({ raceId }: { raceId: string }) {
  const { odds, loading, error, connected } = useOddsSubscription(raceId);

  // Show loading state
  if (loading) {
    return <LoadingSkeleton />;
  }

  // Show error with retry option
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded p-4">
        <h3 className="text-red-800 font-bold mb-2">Unable to load odds</h3>
        <p className="text-red-600 mb-4">{error.message}</p>
        <button
          onClick={() => window.location.reload()}
          className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // Show warning if disconnected
  if (!connected) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded p-4 mb-4">
        <p className="text-yellow-800">
          ⚠️ Connection lost. Odds may not be up to date. Reconnecting...
        </p>
      </div>
    );
  }

  // Render odds normally
  return (
    <div>
      {/* Your odds display here */}
      <pre>{JSON.stringify(odds, null, 2)}</pre>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-gray-200 h-20 rounded" />
      ))}
    </div>
  );
}

/**
 * Example with Multiple Markets in Tabs
 */
export function TabbedOddsDisplay({ raceId }: { raceId: string }) {
  const { odds, loading, error } = useOddsSubscription(raceId);
  const [activeMarket, setActiveMarket] = React.useState<'race_winner' | 'podium' | 'fastest_lap'>('race_winner');

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  const currentOdds = odds[activeMarket];

  return (
    <div>
      {/* Market Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveMarket('race_winner')}
          className={`px-4 py-2 rounded ${
            activeMarket === 'race_winner' ? 'bg-red-600 text-white' : 'bg-gray-200'
          }`}
        >
          Race Winner
        </button>
        <button
          onClick={() => setActiveMarket('podium')}
          className={`px-4 py-2 rounded ${
            activeMarket === 'podium' ? 'bg-red-600 text-white' : 'bg-gray-200'
          }`}
        >
          Podium
        </button>
        <button
          onClick={() => setActiveMarket('fastest_lap')}
          className={`px-4 py-2 rounded ${
            activeMarket === 'fastest_lap' ? 'bg-red-600 text-white' : 'bg-gray-200'
          }`}
        >
          Fastest Lap
        </button>
      </div>

      {/* Odds Display */}
      <div className="grid grid-cols-3 gap-4">
        {Object.entries(currentOdds).map(([driverId, oddsValue]) => (
          <div key={driverId} className="p-4 border rounded">
            <p className="font-bold">{driverId}</p>
            <p className="text-2xl">{oddsValue !== null ? `${oddsValue.toFixed(2)}x` : 'N/A'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Add React import for the last example
import React from 'react';
