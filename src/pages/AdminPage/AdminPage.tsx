import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import type { RaceWeekend, InviteCode, Profile } from '../../types';

type AdminTab = 'races' | 'invites' | 'users' | 'settlement' | 'logs';

interface CronLog {
  id: string;
  execution_time: string;
  race_weekend_id: string | null;
  error: string | null;
  settled: boolean;
  created_at: string;
}

export default function AdminPage() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('races');
  const [races, setRaces] = useState<RaceWeekend[]>([]);
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [cronLogs, setCronLogs] = useState<CronLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCodeCount, setNewCodeCount] = useState('1');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [adjustmentAmount, setAdjustmentAmount] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');

  useEffect(() => {
    if (profile?.is_admin) {
      fetchData();
    }
  }, [profile, activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case 'races':
          await fetchRaces();
          break;
        case 'invites':
          await fetchInviteCodes();
          break;
        case 'users':
          await fetchUsers();
          break;
        case 'logs':
          await fetchCronLogs();
          break;
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchRaces = async () => {
    const { data } = await supabase
      .from('race_weekends')
      .select('*')
      .order('scheduled_date', { ascending: true });
    setRaces(data || []);
  };

  const fetchInviteCodes = async () => {
    const response = await fetch('/api/admin/invite-codes', {
      headers: {
        Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
      },
    });
    const data = await response.json();
    setInviteCodes(data.codes || []);
  };

  const fetchUsers = async () => {
    const response = await fetch('/api/admin/users', {
      headers: {
        Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
      },
    });
    const data = await response.json();
    setUsers(data.users || []);
  };

  const fetchCronLogs = async () => {
    const response = await fetch('/api/admin/logs?type=cron&limit=50&offset=0', {
      headers: {
        Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
      },
    });
    const data = await response.json();
    setCronLogs(data.logs || []);
  };

  const handleActivateRace = async (raceId: string) => {
    try {
      const response = await fetch('/api/admin/activate-weekend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        },
        body: JSON.stringify({ raceId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to activate race');
      }

      toast.success('Race weekend activated!');
      await fetchRaces();
    } catch (error: any) {
      toast.error(error.message || 'Failed to activate race');
    }
  };

  const handleGenerateInviteCodes = async () => {
    const count = parseInt(newCodeCount);
    if (isNaN(count) || count < 1 || count > 50) {
      toast.error('Please enter a valid count (1-50)');
      return;
    }

    try {
      const response = await fetch('/api/admin/invite-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        },
        body: JSON.stringify({ count }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to generate codes');
      }

      toast.success(`Generated ${count} invite code(s)!`);
      setNewCodeCount('1');
      await fetchInviteCodes();
    } catch (error: any) {
      toast.error(error.message || 'Failed to generate codes');
    }
  };

  const handleAdjustBalance = async () => {
    const amount = parseInt(adjustmentAmount);
    if (isNaN(amount) || !selectedUserId || !adjustmentReason) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      const response = await fetch('/api/admin/adjust-balance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        },
        body: JSON.stringify({
          userId: selectedUserId,
          amount,
          reason: adjustmentReason,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to adjust balance');
      }

      toast.success('Balance adjusted successfully!');
      setSelectedUserId('');
      setAdjustmentAmount('');
      setAdjustmentReason('');
      await fetchUsers();
    } catch (error: any) {
      toast.error(error.message || 'Failed to adjust balance');
    }
  };

  if (!profile?.is_admin) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Access Denied</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-[#e8002d] mb-2">Admin Panel</h1>
          <p className="text-gray-400">Platform management and administration</p>
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {[
            { id: 'races', label: 'Race Weekends' },
            { id: 'invites', label: 'Invite Codes' },
            { id: 'users', label: 'User Management' },
            { id: 'settlement', label: 'Manual Settlement' },
            { id: 'logs', label: 'Cron Logs' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`px-6 py-3 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#e8002d] text-white'
                  : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#2a2a2a]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#1a1a1a] rounded-lg border border-[#2a2a2a] p-6"
        >
          {loading ? (
            <div className="text-center py-12">Loading...</div>
          ) : (
            <>
              {/* Race Weekends Tab */}
              {activeTab === 'races' && (
                <div>
                  <h2 className="text-2xl font-bold mb-4">Race Weekend Management</h2>
                  <div className="space-y-4">
                    {races.map((race) => (
                      <div
                        key={race.id}
                        className="flex items-center justify-between p-4 bg-[#0a0a0a] rounded-lg"
                      >
                        <div>
                          <h3 className="text-lg font-semibold">{race.name}</h3>
                          <p className="text-sm text-gray-400">
                            {race.circuit} • {new Date(race.scheduled_date).toLocaleDateString()}
                          </p>
                          <p className="text-sm mt-1">
                            Status:{' '}
                            <span
                              className={`font-semibold ${
                                race.status === 'active'
                                  ? 'text-green-400'
                                  : race.status === 'completed'
                                  ? 'text-blue-400'
                                  : 'text-gray-400'
                              }`}
                            >
                              {race.status}
                            </span>
                            {race.status === 'active' && ` • Stage ${race.current_stage}`}
                          </p>
                        </div>
                        {race.status === 'upcoming' && (
                          <button
                            onClick={() => handleActivateRace(race.id)}
                            className="px-6 py-2 bg-[#e8002d] hover:bg-[#b30024] text-white font-semibold rounded-lg transition-colors"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Invite Codes Tab */}
              {activeTab === 'invites' && (
                <div>
                  <h2 className="text-2xl font-bold mb-4">Invite Code Management</h2>
                  <div className="mb-6 flex gap-4">
                    <input
                      type="number"
                      value={newCodeCount}
                      onChange={(e) => setNewCodeCount(e.target.value)}
                      placeholder="Count"
                      className="w-32 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white"
                      min="1"
                      max="50"
                    />
                    <button
                      onClick={handleGenerateInviteCodes}
                      className="px-6 py-2 bg-[#e8002d] hover:bg-[#b30024] text-white font-semibold rounded-lg transition-colors"
                    >
                      Generate Codes
                    </button>
                  </div>
                  <div className="space-y-2">
                    {inviteCodes.map((code) => (
                      <div
                        key={code.id}
                        className="flex items-center justify-between p-4 bg-[#0a0a0a] rounded-lg"
                      >
                        <div>
                          <p className="font-mono text-lg">{code.code}</p>
                          <p className="text-sm text-gray-400">
                            {code.used ? `Used by ${code.used_by}` : 'Unused'}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            code.used ? 'bg-gray-600' : 'bg-green-600'
                          }`}
                        >
                          {code.used ? 'Used' : 'Available'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Users Tab */}
              {activeTab === 'users' && (
                <div>
                  <h2 className="text-2xl font-bold mb-4">User Management</h2>
                  
                  {/* Balance Adjustment Form */}
                  <div className="mb-6 p-4 bg-[#0a0a0a] rounded-lg">
                    <h3 className="text-lg font-semibold mb-4">Adjust User Balance</h3>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <select
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                        className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white"
                      >
                        <option value="">Select User</option>
                        {users.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.email} ({user.gp_balance} GP)
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={adjustmentAmount}
                        onChange={(e) => setAdjustmentAmount(e.target.value)}
                        placeholder="Amount (+ or -)"
                        className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white"
                      />
                      <input
                        type="text"
                        value={adjustmentReason}
                        onChange={(e) => setAdjustmentReason(e.target.value)}
                        placeholder="Reason"
                        className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-white"
                      />
                      <button
                        onClick={handleAdjustBalance}
                        className="px-6 py-2 bg-[#e8002d] hover:bg-[#b30024] text-white font-semibold rounded-lg transition-colors"
                      >
                        Adjust
                      </button>
                    </div>
                  </div>

                  {/* Users List */}
                  <div className="space-y-2">
                    {users.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between p-4 bg-[#0a0a0a] rounded-lg"
                      >
                        <div>
                          <p className="font-semibold">{user.email}</p>
                          <p className="text-sm text-gray-400">
                            Registered: {new Date(user.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold">{user.gp_balance.toLocaleString()} GP</p>
                          {user.is_admin && (
                            <span className="text-xs bg-[#e8002d] px-2 py-1 rounded">ADMIN</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Settlement Tab */}
              {activeTab === 'settlement' && (
                <div>
                  <h2 className="text-2xl font-bold mb-4">Manual Settlement</h2>
                  <p className="text-gray-400">
                    Manual settlement interface will be implemented here. This allows admins to
                    manually enter race results and trigger settlement if automatic settlement
                    fails.
                  </p>
                </div>
              )}

              {/* Logs Tab */}
              {activeTab === 'logs' && (
                <div>
                  <h2 className="text-2xl font-bold mb-4">Cron Job Execution Logs</h2>
                  <div className="space-y-2">
                    {cronLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`p-4 rounded-lg ${
                          log.error ? 'bg-red-900/20 border border-red-900' : 'bg-[#0a0a0a]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm text-gray-400">
                            {new Date(log.execution_time).toLocaleString()}
                          </p>
                          {log.settled && (
                            <span className="text-xs bg-green-600 px-2 py-1 rounded">SETTLED</span>
                          )}
                        </div>
                        {log.error && (
                          <p className="text-sm text-red-400 mt-2">Error: {log.error}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
