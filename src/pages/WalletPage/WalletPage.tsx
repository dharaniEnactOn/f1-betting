import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import type { Transaction } from '../../types';
import { TransactionRow } from '../../components/TransactionRow/TransactionRow';

const ITEMS_PER_PAGE = 20;

type TransactionType =
  | 'all'
  | 'initial_balance'
  | 'bet_placed'
  | 'raise'
  | 'fold'
  | 'switch'
  | 'payout'
  | 'manual_adjustment';

export default function WalletPage() {
  const { profile } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [filterType, setFilterType] = useState<TransactionType>('all');

  useEffect(() => {
    if (profile) {
      fetchTransactions();
    }
  }, [profile, currentPage]);

  useEffect(() => {
    applyFilter();
  }, [transactions, filterType]);

  const fetchTransactions = async () => {
    if (!profile) return;

    try {
      const offset = (currentPage - 1) * ITEMS_PER_PAGE;
      const response = await fetch(
        `/api/transactions?userId=${profile.id}&limit=${ITEMS_PER_PAGE}&offset=${offset}`
      );
      const data = await response.json();

      if (response.ok) {
        setTransactions(data.transactions || []);
        setTotalTransactions(data.total || 0);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    if (filterType === 'all') {
      setFilteredTransactions(transactions);
    } else {
      setFilteredTransactions(
        transactions.filter((t) => t.transaction_type === filterType)
      );
    }
  };

  const exportToCSV = () => {
    if (filteredTransactions.length === 0) return;

    const headers = ['Date', 'Type', 'Amount', 'Balance After', 'Race Weekend', 'Notes'];
    const rows = filteredTransactions.map((t) => [
      new Date(t.created_at).toLocaleString(),
      t.transaction_type,
      t.amount,
      t.balance_after,
      t.race_weekend_id || 'N/A',
      t.notes || '',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const getTransactionTypeLabel = (type: string): string => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const totalPages = Math.ceil(totalTransactions / ITEMS_PER_PAGE);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-[#e8002d] mb-2">Wallet</h1>
          <p className="text-gray-400">Transaction history and GP management</p>
        </motion.div>

        {/* Current Balance */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6 bg-gradient-to-r from-[#e8002d] to-[#b30024] rounded-lg p-6 shadow-lg"
        >
          <h2 className="text-xl font-semibold mb-2">Current Balance</h2>
          <p className="text-4xl font-bold">{profile?.gp_balance.toLocaleString()} GP</p>
        </motion.div>

        {/* Filters and Export */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-6 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
        >
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilterType('all')}
              className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                filterType === 'all'
                  ? 'bg-[#e8002d] text-white'
                  : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#2a2a2a]'
              }`}
            >
              All
            </button>
            {[
              'bet_placed',
              'raise',
              'fold',
              'switch',
              'payout',
              'manual_adjustment',
            ].map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type as TransactionType)}
                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                  filterType === type
                    ? 'bg-[#e8002d] text-white'
                    : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#2a2a2a]'
                }`}
              >
                {getTransactionTypeLabel(type)}
              </button>
            ))}
          </div>
          <button
            onClick={exportToCSV}
            disabled={filteredTransactions.length === 0}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
          >
            Export CSV
          </button>
        </motion.div>

        {/* Transactions Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-[#1a1a1a] rounded-lg border border-[#2a2a2a] overflow-hidden"
        >
          {/* Table Header */}
          <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 bg-[#0a0a0a] border-b border-[#2a2a2a] font-semibold text-sm text-gray-400">
            <div className="col-span-3">Date & Time</div>
            <div className="col-span-2">Type</div>
            <div className="col-span-2 text-right">Amount</div>
            <div className="col-span-3">Race Weekend</div>
            <div className="col-span-2 text-right">Balance After</div>
          </div>

          {/* Table Body */}
          <div className="divide-y divide-[#2a2a2a]">
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction, index) => (
                <motion.div
                  key={transaction.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + index * 0.05 }}
                >
                  <TransactionRow transaction={transaction} />
                </motion.div>
              ))
            ) : (
              <div className="px-6 py-12 text-center text-gray-400">
                No transactions found
              </div>
            )}
          </div>
        </motion.div>

        {/* Pagination */}
        {totalPages > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mt-6 flex items-center justify-center gap-2"
          >
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] disabled:bg-gray-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              Previous
            </button>
            <span className="px-4 py-2 text-gray-400">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] disabled:bg-gray-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              Next
            </button>
          </motion.div>
        )}

        {/* Transaction Count */}
        <div className="mt-4 text-center text-sm text-gray-400">
          Showing {filteredTransactions.length} of {totalTransactions} total transactions
        </div>
      </div>
    </div>
  );
}
