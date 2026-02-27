import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';

interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string | null;
  email: string;
  gp_balance: number;
}

export default function LeaderboardPage() {
  const { profile } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const response = await fetch('/api/leaderboard');
      const data = await response.json();

      if (response.ok && data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRankColor = (rank: number): string => {
    switch (rank) {
      case 1:
        return 'text-yellow-400';
      case 2:
        return 'text-gray-300';
      case 3:
        return 'text-orange-400';
      default:
        return 'text-gray-400';
    }
  };

  const getRankIcon = (rank: number): string => {
    switch (rank) {
      case 1:
        return '🥇';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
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
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-[#e8002d] mb-2">Leaderboard</h1>
          <p className="text-gray-400">
            Season standings • {leaderboard.length} total players
          </p>
        </motion.div>

        {/* Leaderboard Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-[#1a1a1a] rounded-lg border border-[#2a2a2a] overflow-hidden"
        >
          {/* Table Header */}
          <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-[#0a0a0a] border-b border-[#2a2a2a] font-semibold text-sm text-gray-400">
            <div className="col-span-2">Rank</div>
            <div className="col-span-6">Player</div>
            <div className="col-span-4 text-right">GP Balance</div>
          </div>

          {/* Table Body */}
          <div className="divide-y divide-[#2a2a2a]">
            {leaderboard.map((entry, index) => {
              const isCurrentUser = entry.id === profile?.id;
              
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + index * 0.05 }}
                  className={`grid grid-cols-12 gap-4 px-6 py-4 hover:bg-[#2a2a2a] transition-colors ${
                    isCurrentUser ? 'bg-[#e8002d]/10 border-l-4 border-[#e8002d]' : ''
                  }`}
                >
                  {/* Rank */}
                  <div className="col-span-2 flex items-center gap-2">
                    <span className={`text-2xl font-bold ${getRankColor(entry.rank)}`}>
                      {entry.rank}
                    </span>
                    {getRankIcon(entry.rank) && (
                      <span className="text-2xl">{getRankIcon(entry.rank)}</span>
                    )}
                  </div>

                  {/* Player */}
                  <div className="col-span-6 flex items-center">
                    <div>
                      <p className={`font-semibold ${isCurrentUser ? 'text-[#e8002d]' : ''}`}>
                        {entry.username || entry.email.split('@')[0]}
                        {isCurrentUser && (
                          <span className="ml-2 text-xs bg-[#e8002d] px-2 py-1 rounded">
                            YOU
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-400">{entry.email}</p>
                    </div>
                  </div>

                  {/* GP Balance */}
                  <div className="col-span-4 flex items-center justify-end">
                    <p className="text-xl font-bold">
                      {entry.gp_balance.toLocaleString()} GP
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Empty State */}
        {leaderboard.length === 0 && (
          <div className="bg-[#1a1a1a] rounded-lg p-8 border border-[#2a2a2a] text-center">
            <p className="text-gray-400">No players yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
