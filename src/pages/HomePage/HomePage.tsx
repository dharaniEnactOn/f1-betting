import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import type { RaceWeekend } from '../../types';
import { CountdownTimer } from '../../components/CountdownTimer/CountdownTimer';

interface ActiveRaceData {
  race: RaceWeekend;
  stageEndTime: Date | null;
}

export default function HomePage() {
  const { profile } = useAuth();
  const [activeRace, setActiveRace] = useState<ActiveRaceData | null>(null);
  const [upcomingRaces, setUpcomingRaces] = useState<RaceWeekend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRaceData();
  }, []);

  const fetchRaceData = async () => {
    try {
      // Fetch active race weekend
      const { data: activeData } = await supabase
        .from('race_weekends')
        .select('*')
        .eq('status', 'active')
        .single();

      if (activeData) {
        setActiveRace({
          race: activeData,
          stageEndTime: activeData.stage_end_time ? new Date(activeData.stage_end_time) : null,
        });
      }

      // Fetch upcoming races
      const { data: upcomingData } = await supabase
        .from('race_weekends')
        .select('*')
        .eq('status', 'upcoming')
        .order('scheduled_date', { ascending: true })
        .limit(5);

      if (upcomingData) {
        setUpcomingRaces(upcomingData);
      }
    } catch (error) {
      console.error('Error fetching race data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStageLabel = (stage: number): string => {
    switch (stage) {
      case 1:
        return 'Stage 1: Blind Bet';
      case 2:
        return 'Stage 2: Post-Practice';
      case 3:
        return 'Stage 3: Post-Qualifying';
      case 4:
        return 'Stage 4: Race';
      default:
        return 'Inactive';
    }
  };

  const getStageDescription = (stage: number): string => {
    switch (stage) {
      case 1:
        return 'Place your blind bets before practice sessions';
      case 2:
        return 'Modify your bets after practice (24-hour window)';
      case 3:
        return 'Final adjustments after qualifying';
      case 4:
        return 'Race in progress - bets are locked';
      default:
        return '';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="text-white">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* GP Balance Display */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="bg-gradient-to-r from-[#e8002d] to-[#b30024] rounded-lg p-6 shadow-lg">
            <h2 className="text-2xl font-bold mb-2">Your GP Balance</h2>
            <p className="text-5xl font-bold">{profile?.gp_balance.toLocaleString()} GP</p>
          </div>
        </motion.div>

        {/* Active Race Weekend Dashboard */}
        {activeRace ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-3xl font-bold text-[#e8002d] mb-2">
                    {activeRace.race.name}
                  </h2>
                  <p className="text-gray-400">
                    {activeRace.race.circuit} • {activeRace.race.country}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-400 mb-1">Race Date</p>
                  <p className="text-lg font-semibold">
                    {new Date(activeRace.race.scheduled_date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </div>

              {/* Current Stage */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-semibold">
                    {getStageLabel(activeRace.race.current_stage)}
                  </h3>
                  {activeRace.stageEndTime && activeRace.race.current_stage !== 4 && (
                    <CountdownTimer
                      targetDate={activeRace.stageEndTime}
                      onExpire={() => fetchRaceData()}
                    />
                  )}
                </div>
                <p className="text-gray-400">
                  {getStageDescription(activeRace.race.current_stage)}
                </p>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-4">
                <Link
                  to={`/bet/${activeRace.race.id}`}
                  className="flex-1 bg-[#e8002d] hover:bg-[#b30024] text-white font-semibold py-3 px-6 rounded-lg transition-colors text-center"
                >
                  {activeRace.race.current_stage === 1
                    ? 'Place Bets'
                    : activeRace.race.current_stage < 4
                    ? 'Modify Bets'
                    : 'View Bets'}
                </Link>
                <Link
                  to={`/results/${activeRace.race.id}`}
                  className="flex-1 bg-[#2a2a2a] hover:bg-[#3a3a3a] text-white font-semibold py-3 px-6 rounded-lg transition-colors text-center"
                >
                  View Results
                </Link>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="bg-[#1a1a1a] rounded-lg p-8 border border-[#2a2a2a] text-center">
              <h2 className="text-2xl font-bold mb-2">No Active Race Weekend</h2>
              <p className="text-gray-400">
                Check back soon for the next race weekend!
              </p>
            </div>
          </motion.div>
        )}

        {/* Upcoming Races */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-2xl font-bold mb-4">Upcoming Races</h2>
          {upcomingRaces.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingRaces.map((race, index) => (
                <motion.div
                  key={race.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                  className="bg-[#1a1a1a] rounded-lg p-4 border border-[#2a2a2a] hover:border-[#e8002d] transition-colors"
                >
                  <h3 className="text-lg font-semibold mb-2">{race.name}</h3>
                  <p className="text-sm text-gray-400 mb-1">{race.circuit}</p>
                  <p className="text-sm text-gray-400 mb-3">{race.country}</p>
                  <p className="text-sm font-semibold text-[#e8002d]">
                    {new Date(race.scheduled_date).toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="bg-[#1a1a1a] rounded-lg p-8 border border-[#2a2a2a] text-center">
              <p className="text-gray-400">No upcoming races scheduled</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
