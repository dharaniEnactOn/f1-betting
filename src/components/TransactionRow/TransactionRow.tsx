import type { Transaction } from '../../types';

interface TransactionRowProps {
  transaction: Transaction;
  raceName?: string;
}

/**
 * TransactionRow component - Displays a single transaction in the wallet history
 * 
 * Features:
 * - Displays transaction type icon
 * - Shows amount with + or - prefix
 * - Displays timestamp in readable format
 * - Shows running balance after transaction
 * - Color-coded by transaction type
 * - Displays associated race name if available
 * 
 * Transaction Types:
 * - initial_balance: Starting GP allocation
 * - bet_placed: GP deducted for new bet
 * - raise: GP deducted for bet increase
 * - fold: GP refunded from folded bet
 * - switch: GP fee for switching drivers
 * - payout: GP won from settled bet
 * - manual_adjustment: Admin-initiated balance change
 * 
 * @param transaction - Transaction object with all details
 * @param raceName - Optional race name for context
 * 
 * **Validates: Requirements 19.6**
 */
export function TransactionRow({ transaction, raceName }: TransactionRowProps) {
  const isCredit = transaction.amount > 0;
  const absAmount = Math.abs(transaction.amount);

  // Get transaction type display info
  const getTransactionInfo = () => {
    switch (transaction.transaction_type) {
      case 'initial_balance':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Initial Balance',
          color: 'text-blue-400',
          bgColor: 'bg-blue-400/10',
        };
      case 'bet_placed':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Bet Placed',
          color: 'text-red-400',
          bgColor: 'bg-red-400/10',
        };
      case 'raise':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Raise',
          color: 'text-orange-400',
          bgColor: 'bg-orange-400/10',
        };
      case 'fold':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Fold',
          color: 'text-yellow-400',
          bgColor: 'bg-yellow-400/10',
        };
      case 'switch':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8 5a1 1 0 100 2h5.586l-1.293 1.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L13.586 5H8zM12 15a1 1 0 100-2H6.414l1.293-1.293a1 1 0 10-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L6.414 15H12z" />
            </svg>
          ),
          label: 'Switch',
          color: 'text-purple-400',
          bgColor: 'bg-purple-400/10',
        };
      case 'payout':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Payout',
          color: 'text-green-400',
          bgColor: 'bg-green-400/10',
        };
      case 'manual_adjustment':
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Manual Adjustment',
          color: 'text-gray-400',
          bgColor: 'bg-gray-400/10',
        };
      default:
        return {
          icon: (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd"
              />
            </svg>
          ),
          label: 'Transaction',
          color: 'text-gray-400',
          bgColor: 'bg-gray-400/10',
        };
    }
  };

  const info = getTransactionInfo();

  // Format timestamp
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  return (
    <div className="flex items-center gap-4 p-4 bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors">
      {/* Icon */}
      <div className={`flex-shrink-0 w-10 h-10 rounded-lg ${info.bgColor} ${info.color} flex items-center justify-center`}>
        {info.icon}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-semibold">{info.label}</span>
          {raceName && (
            <span className="text-gray-400 text-sm truncate">• {raceName}</span>
          )}
        </div>
        <div className="text-gray-400 text-sm">{formatDate(transaction.created_at)}</div>
        {transaction.notes && (
          <div className="text-gray-500 text-xs mt-1 italic">{transaction.notes}</div>
        )}
      </div>

      {/* Amount and Balance */}
      <div className="flex-shrink-0 text-right">
        <div
          className={`text-lg font-bold font-mono ${
            isCredit ? 'text-green-400' : 'text-red-400'
          }`}
        >
          {isCredit ? '+' : '-'}
          {absAmount.toLocaleString()} GP
        </div>
        <div className="text-gray-400 text-sm font-mono">
          Balance: {transaction.balance_after.toLocaleString()} GP
        </div>
      </div>
    </div>
  );
}
