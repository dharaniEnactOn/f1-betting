import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import type { RaceWeekend, RaceResult, Driver, Bet } from '../../types';

interface DriverMap {
  [key: string]: Driver;
}

interface BetWithPayout extends Bet {
  driverNames: string[];
}

export default function ResultsPage() {
  const { raceId } = useParams<{ raceId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  
  const [race, setRace] = useState<RaceWeekend | null>(null);
  const [result, setResult] = useState<RaceResult | null>(null);
  const [drivers, setDrivers] = useState<DriverMap>({});
  const [myBets, setMyBets] = useState<BetWithPayout[]>([]);
  const [odds, setOdds] = useState<Record<string, Record<string, number>>>({});
  const [loading, setLoading] = useState(true);
  const [totalWinLoss, setTotalWinLoss] = useState(0);

  useEffect(() => {
    if (raceId) {
      fetchData();
    }
  }, [raceId]);

  const fetchData = async () => {
    try {
      await Promise.all([
        fetchRace(),
        fetchResult(),
        fetchDrivers(),
        fetchMyBets(),
        fetchOdds(),
      ]);
    } finally {
      setLoading(false);
    }
  };

  const fetchRace = async () => {
    const { data } = await supabase
      .from('race_weekends')
      .select('*')
      .eq('id', raceId)
      .single();
    setRace(data);
  };

  const fetchResult = async () => {
    const { data } = await supabase
      .from('race_results')
      .select('*')
      .eq('race_weekend_id', raceId)
      .single();
    setResult(data);
  };

  const fetchDrivers = async () => {
    const { data } = await supabase.from('drivers').select('*');
    if (data) {
      const driverMap: DriverMap = {};
      data.forEach((driver) => {
        driverMap[driver.id] = driver;
      });
      setDrivers(driverMap);
    }
  };

  const fetchMyBets = async () => {
    if (!profile) return;

    const { data } = await supabase
      .from('bets')
      .select('*')
      .eq('user_id', profile.id)
      .eq('race_weekend_id', raceId)
      .eq('status', 'settled');

    if (data) {
      const betsWithNames = data.map((bet) => ({
        ...bet,
        driverNames: bet.driver_ids.map((id: string) => drivers[id]?.name || 'Unknown'),
      }));
      setMyBets(betsWithNames);

      // Calculate total win/loss
      const totalBetAmount = data.reduce((sum, bet) => sum + bet.amount, 0);
      const totalPayout = data.reduce((sum, bet) => sum + bet.payout, 0);
      setTotalWinLoss(totalPayout - totalBetAmount);
    }
  };

  const fetchOdds = async () => {
    const { data } = await supabase
      .from('odds_cache')
      .select('*')
      .eq('race_weekend_id', raceId);

    if (data) {
      const oddsMap: Record<string, Record<string, number>> = {
        race_winner: {},
        podium: {},
        fastest_lap: {},
      };

      data.forEach((odd) => {
        if (odd.odds !== null) {
          oddsMap[odd.market][odd.driver_id] = odd.odds;
        }
      });

      setOdds(oddsMap);
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/results/${raceId}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copied to clipboard!');
  };

  const getMarketLabel = (market: string): string => {
    switch (market) {
      case 'race_winner':
        return 'Race Winner';
      case 'podium':
        return 'Podium Top 3';
      case 'fastest_lap':
        return 'Fastest Lap';
      default:
        return market;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!race) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Race not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white mb-4 flex items-center gap-2"
          >
            ← Back to Home
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-[#e8002d] mb-2">{race.name}</h1>
              <p className="text-gray-400">
                {race.circuit} • {race.country}
              </p>
            </div>
            <button
              onClick={handleShare}
              className="px-6 py-3 bg-[#e8002d] hover:bg-[#b30024] text-white font-semibold rounded-lg transition-colors"
            >
              Share Results
            </button>
          </div>
        </div>

        {/* Race Results Card */}
        {result ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a] rounded-lg p-6 border border-[#2a2a2a]"
          >
            <h2 className="text-2xl font-bold mb-6 text-[#e8002d]">Race Results</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Race Winner */}
              <div className="bg-[#0a0a0a] rounded-lg p-4 border-l-4 border-yellow-400">
                <p className="text-sm text-gray-400 mb-2">Race Winner</p>
                <p className="text-2xl font-bold">{drivers[result.winner_driver_id]?.name}</p>
                <p className="text-sm text-gray-400 mt-1">
                  {drivers[result.winner_driver_id]?.team}
                </p>
              </div>

              {/* Podium */}
              <div className="bg-[#0a0a0a] rounded-lg p-4 border-l-4 border-blue-400">
                <p className="text-sm text-gray-400 mb-2">Podium Top 3</p>
                <div className="space-y-1">
                  {result.podium_driver_ids.map((driverId, index) => (
                    <p key={driverId} className="text-lg font-semibold">
                      {index + 1}. {drivers[driverId]?.name}
                    </p>
                  ))}
                </div>
              </div>

              {/* Fastest Lap */}
              <div className="bg-[#0a0a0a] rounded-lg p-4 border-l-4 border-purple-400">
                <p className="text-sm text-gray-400 mb-2">Fastest Lap</p>
                <p className="text-2xl font-bold">
                  {drivers[result.fastest_lap_driver_id]?.name}
                </p>
                <p className="text-sm text-gray-400 mt-1">
                  {drivers[result.fastest_lap_driver_id]?.team}
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 bg-[#1a1a1a] rounded-lg p-8 border border-[#2a2a2a] text-center"
          >
            <p className="text-gray-400">
              Race results not available yet. Check back after the race!
            </p>
          </motion.div>
        )}

        {/* Your Performance */}
        {profile && myBets.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <h2 className="text-2xl font-bold mb-4">Your Performance</h2>
            
            {/* Total Win/Loss */}
            <div className={`mb-6 rounded-lg p-6 ${
              totalWinLoss > 0
                ? 'bg-green-900/20 border border-green-900'
                : totalWinLoss < 0
                ? 'bg-red-900/20 border border-red-900'
                : 'bg-gray-900/20 border border-gray-900'
            }`}>
              <p className="text-sm text-gray-400 mb-2">Total GP Change</p>
              <p className={`text-4xl font-bold ${
                totalWinLoss > 0
                  ? 'text-green-400'
                  : totalWinLoss < 0
                  ? 'text-red-400'
                  : 'text-gray-400'
              }`}>
                {totalWinLoss > 0 ? '+' : ''}{totalWinLoss.toLocaleString()} GP
              </p>
            </div>

            {/* Bet Breakdown */}
            <div className="space-y-4">
              {myBets.map((bet) => {
                const betOdds = bet.driver_ids.map((id) => odds[bet.market]?.[id] || 0);
                const avgOdds = betOdds.reduce((a, b) => a + b, 0) / betOdds.length;
                const netChange = bet.payout - bet.amount;

                return (
                  <div
                    key={bet.id}
                    className="bg-[#1a1a1a] rounded-lg p-4 border border-[#2a2a2a]"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold">{getMarketLabel(bet.market)}</h3>
                      <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                        bet.payout > 0
                          ? 'bg-green-600'
                          : 'bg-red-600'
                      }`}>
                        {bet.payout > 0 ? 'Won' : 'Lost'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-400 mb-1">Your Selection</p>
                        <p className="font-semibold">
                          {bet.driverNames.join(', ')}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 mb-1">Bet Amount</p>
                        <p className="font-semibold">{bet.amount.toLocaleString()} GP</p>
                      </div>
                      <div>
                        <p className="text-gray-400 mb-1">Odds</p>
                        <p className="font-semibold">{avgOdds.toFixed(2)}x</p>
                      </div>
                      <div>
                        <p className="text-gray-400 mb-1">Payout</p>
                        <p className={`font-semibold ${
                          netChange > 0 ? 'text-green-400' : netChange < 0 ? 'text-red-400' : ''
                        }`}>
                          {bet.payout.toLocaleString()} GP
                          {netChange !== 0 && (
                            <span className="ml-2 text-xs">
                              ({netChange > 0 ? '+' : ''}{netChange.toLocaleString()})
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Final Odds Table */}
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <h2 className="text-2xl font-bold mb-4">Final Odds</h2>
            <div className="bg-[#1a1a1a] rounded-lg border border-[#2a2a2a] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#2a2a2a] bg-[#0a0a0a]">
                      <th className="text-left py-3 px-4">Driver</th>
                      <th className="text-left py-3 px-4">Team</th>
                      <th className="text-right py-3 px-4">Race Winner</th>
                      <th className="text-right py-3 px-4">Podium</th>
                      <th className="text-right py-3 px-4">Fastest Lap</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-400">
                    {Object.values(drivers).map((driver) => (
                      <tr key={driver.id} className="border-b border-[#2a2a2a] hover:bg-[#2a2a2a]">
                        <td className="py-3 px-4 font-semibold">{driver.name}</td>
                        <td className="py-3 px-4">{driver.team}</td>
                        <td className="py-3 px-4 text-right">
                          {odds.race_winner?.[driver.id]?.toFixed(2) || 'N/A'}x
                        </td>
                        <td className="py-3 px-4 text-right">
                          {odds.podium?.[driver.id]?.toFixed(2) || 'N/A'}x
                        </td>
                        <td className="py-3 px-4 text-right">
                          {odds.fastest_lap?.[driver.id]?.toFixed(2) || 'N/A'}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
