import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import type { RaceWeekend, Driver, Bet } from '../../types';
import { CountdownTimer } from '../../components/CountdownTimer/CountdownTimer';
import { DriverCard } from '../../components/DriverCard/DriverCard';
import { BetActionModal } from '../../components/BetActionModal/BetActionModal';

type Market = 'race_winner' | 'podium' | 'fastest_lap';

interface MarketBets {
  race_winner: Bet | null;
  podium: Bet | null;
  fastest_lap: Bet | null;
}

interface MarketOdds {
  race_winner: Record<string, number | null>;
  podium: Record<string, number | null>;
  fastest_lap: Record<string, number | null>;
}

export default function BettingPage() {
  const { raceId } = useParams<{ raceId: string }>();
  const navigate = useNavigate();
  const { profile, refreshProfile } = useAuth();
  
  const [race, setRace] = useState<RaceWeekend | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [myBets, setMyBets] = useState<MarketBets>({
    race_winner: null,
    podium: null,
    fastest_lap: null,
  });
  const [odds, setOdds] = useState<MarketOdds>({
    race_winner: {},
    podium: {},
    fastest_lap: {},
  });
  const [selectedMarket, setSelectedMarket] = useState<Market>('race_winner');
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);
  const [betAmount, setBetAmount] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState<'raise' | 'fold' | 'switch' | null>(null);

  useEffect(() => {
    if (raceId) {
      fetchRaceData();
      fetchDrivers();
      fetchMyBets();
      fetchOdds();
    }
  }, [raceId]);

  // Subscribe to real-time odds updates
  useEffect(() => {
    if (!raceId || !race || race.current_stage === 1) return;

    const channel = supabase
      .channel(`odds-${raceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'odds_cache',
          filter: `race_weekend_id=eq.${raceId}`,
        },
        () => {
          fetchOdds();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [raceId, race]);

  const fetchRaceData = async () => {
    try {
      const { data, error } = await supabase
        .from('race_weekends')
        .select('*')
        .eq('id', raceId)
        .single();

      if (error) throw error;
      setRace(data);
    } catch (error) {
      console.error('Error fetching race:', error);
      toast.error('Failed to load race data');
    }
  };

  const fetchDrivers = async () => {
    try {
      const { data, error } = await supabase
        .from('drivers')
        .select('*')
        .order('driver_number');

      if (error) throw error;
      setDrivers(data || []);
    } catch (error) {
      console.error('Error fetching drivers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyBets = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('bets')
        .select('*')
        .eq('user_id', profile.id)
        .eq('race_weekend_id', raceId)
        .eq('status', 'active');

      if (error) throw error;

      const betsMap: MarketBets = {
        race_winner: null,
        podium: null,
        fastest_lap: null,
      };

      data?.forEach((bet) => {
        const market = bet.market as Market;
        betsMap[market] = bet;
      });

      setMyBets(betsMap);
    } catch (error) {
      console.error('Error fetching bets:', error);
    }
  };

  const fetchOdds = async () => {
    try {
      const { data, error } = await supabase
        .from('odds_cache')
        .select('*')
        .eq('race_weekend_id', raceId);

      if (error) throw error;

      const oddsMap: MarketOdds = {
        race_winner: {},
        podium: {},
        fastest_lap: {},
      };

      data?.forEach((odd) => {
        const market = odd.market as Market;
        oddsMap[market][odd.driver_id] = odd.odds;
      });

      setOdds(oddsMap);
    } catch (error) {
      console.error('Error fetching odds:', error);
    }
  };

  const handleDriverSelect = (driverId: string) => {
    if (race?.current_stage === 4) return; // Bets locked during race

    const maxSelections = selectedMarket === 'podium' ? 3 : 1;

    if (selectedDrivers.includes(driverId)) {
      setSelectedDrivers(selectedDrivers.filter((id) => id !== driverId));
    } else if (selectedDrivers.length < maxSelections) {
      setSelectedDrivers([...selectedDrivers, driverId]);
    } else if (maxSelections === 1) {
      setSelectedDrivers([driverId]);
    }
  };

  const handlePlaceBet = async () => {
    if (!profile || !raceId) return;

    const amount = parseInt(betAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid bet amount');
      return;
    }

    if (amount > profile.gp_balance) {
      toast.error('Insufficient GP balance');
      return;
    }

    if (selectedDrivers.length === 0) {
      toast.error('Please select at least one driver');
      return;
    }

    if (selectedMarket === 'podium' && selectedDrivers.length !== 3) {
      toast.error('Please select exactly 3 drivers for podium bet');
      return;
    }

    try {
      const response = await fetch('/api/bets/place', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        },
        body: JSON.stringify({
          raceId,
          market: selectedMarket,
          driverIds: selectedDrivers,
          amount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to place bet');
      }

      toast.success('Bet placed successfully!');
      await refreshProfile();
      await fetchMyBets();
      await fetchOdds();
      setSelectedDrivers([]);
      setBetAmount('');
    } catch (error: any) {
      console.error('Error placing bet:', error);
      toast.error(error.message || 'Failed to place bet');
    }
  };

  const handleAction = (action: 'raise' | 'fold' | 'switch') => {
    setActionType(action);
    setActionModalOpen(true);
  };

  const handleActionComplete = async () => {
    setActionModalOpen(false);
    setActionType(null);
    await refreshProfile();
    await fetchMyBets();
    await fetchOdds();
  };

  const getMarketLabel = (market: Market): string => {
    switch (market) {
      case 'race_winner':
        return 'Race Winner';
      case 'podium':
        return 'Podium Top 3';
      case 'fastest_lap':
        return 'Fastest Lap';
    }
  };

  const canPlaceBet = (market: Market): boolean => {
    if (!race) return false;
    if (race.current_stage === 4) return false; // Race in progress
    if (race.current_stage === 1 && myBets[market]) return false; // Already bet in Stage 1
    return true;
  };

  const canModifyBet = (market: Market): boolean => {
    if (!race || !myBets[market]) return false;
    return race.current_stage === 2 || race.current_stage === 3;
  };

  if (loading || !race) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Race Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white mb-4 flex items-center gap-2"
          >
            ← Back to Home
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-[#e8002d] mb-2">{race.name}</h1>
              <p className="text-gray-400">
                {race.circuit} • {race.country}
              </p>
            </div>
            {race.stage_end_time && race.current_stage !== 4 && (
              <CountdownTimer
                targetDate={new Date(race.stage_end_time)}
                onExpire={() => fetchRaceData()}
              />
            )}
          </div>
        </div>

        {/* Market Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {(['race_winner', 'podium', 'fastest_lap'] as Market[]).map((market) => (
            <button
              key={market}
              onClick={() => {
                setSelectedMarket(market);
                setSelectedDrivers([]);
              }}
              className={`px-6 py-3 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                selectedMarket === market
                  ? 'bg-[#e8002d] text-white'
                  : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#2a2a2a]'
              }`}
            >
              {getMarketLabel(market)}
            </button>
          ))}
        </div>

        {/* Current Bet Display */}
        {myBets[selectedMarket] && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 bg-[#1a1a1a] rounded-lg p-4 border border-[#2a2a2a]"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400 mb-1">Your Current Bet</p>
                <p className="text-xl font-bold">{myBets[selectedMarket]!.amount} GP</p>
              </div>
              {canModifyBet(selectedMarket) && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAction('raise')}
                    className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors"
                  >
                    Raise
                  </button>
                  <button
                    onClick={() => handleAction('switch')}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold transition-colors"
                  >
                    Switch
                  </button>
                  <button
                    onClick={() => handleAction('fold')}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg font-semibold transition-colors"
                  >
                    Fold
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Driver Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
          {drivers.map((driver) => (
            <DriverCard
              key={driver.id}
              driver={driver}
              odds={race.current_stage === 1 ? null : odds[selectedMarket][driver.id] || null}
              selected={selectedDrivers.includes(driver.id)}
              onClick={() => handleDriverSelect(driver.id)}
            />
          ))}
        </div>

        {/* Bet Placement Form */}
        {canPlaceBet(selectedMarket) && !myBets[selectedMarket] && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
          >
            <h3 className="text-xl font-bold mb-4">Place Your Bet</h3>
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-sm text-gray-400 mb-2">
                  Bet Amount (GP)
                </label>
                <input
                  type="number"
                  value={betAmount}
                  onChange={(e) => setBetAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#e8002d]"
                  min="1"
                  max={profile?.gp_balance}
                />
                <p className="text-sm text-gray-400 mt-1">
                  Available: {profile?.gp_balance.toLocaleString()} GP
                </p>
              </div>
              <div className="flex items-end">
                <button
                  onClick={handlePlaceBet}
                  disabled={selectedDrivers.length === 0 || !betAmount}
                  className="w-full md:w-auto px-8 py-3 bg-[#e8002d] hover:bg-[#b30024] disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                >
                  Place Bet
                </button>
              </div>
            </div>
            {selectedMarket === 'podium' && (
              <p className="text-sm text-gray-400 mt-4">
                Select exactly 3 drivers for podium bet
              </p>
            )}
          </motion.div>
        )}

        {/* Stage Info */}
        <div className="mt-6 bg-[#1a1a1a] rounded-lg p-4 border border-[#2a2a2a]">
          <p className="text-sm text-gray-400">
            {race.current_stage === 1 && 'Odds are hidden during Stage 1 (Blind Bet)'}
            {race.current_stage === 2 && 'Stage 2: Modify bets with 10% fold fee, 15% switch fee'}
            {race.current_stage === 3 && 'Stage 3: Final adjustments with 20% fold fee, 25% switch fee'}
            {race.current_stage === 4 && 'Race in progress - all bets are locked'}
          </p>
        </div>
      </div>

      {/* Action Modal */}
      {actionModalOpen && actionType && myBets[selectedMarket] && (
        <BetActionModal
          isOpen={actionModalOpen}
          action={actionType}
          currentBet={myBets[selectedMarket]!}
          stage={race.current_stage as 2 | 3}
          drivers={drivers}
          onClose={() => setActionModalOpen(false)}
          onSuccess={handleActionComplete}
        />
      )}
    </div>
  );
}
