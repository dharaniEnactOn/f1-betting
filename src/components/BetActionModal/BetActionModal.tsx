import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import type { Bet, Driver } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface BetActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: 'raise' | 'fold' | 'switch';
  currentBet: Bet;
  stage: 2 | 3;
  drivers?: Driver[];
  onSuccess?: () => void;
}

/**
 * BetActionModal component - Modal for bet modification actions
 * 
 * Features:
 * - Supports raise, fold, and switch actions
 * - Shows fee calculation preview
 * - Handles API calls and error states
 * - Stage-specific fee calculations
 * - Responsive design with backdrop
 * - F1 dark theme styling
 * 
 * Fee Structure:
 * - Raise: No fee (Stage 2: min 100 GP, Stage 3: min 200 GP)
 * - Fold: Stage 2: 10% fee (90% refund), Stage 3: 20% fee (80% refund)
 * - Switch: Stage 2: 15% fee (85% transfer), Stage 3: 25% fee (75% transfer)
 * 
 * @param isOpen - Whether the modal is open
 * @param onClose - Callback to close the modal
 * @param action - The action type (raise, fold, switch)
 * @param currentBet - The current bet being modified
 * @param stage - Current betting stage (2 or 3)
 * @param drivers - List of drivers (required for switch action)
 * @param onSuccess - Callback after successful action
 * 
 * **Validates: Requirements 9.1, 10.1, 11.1**
 */
export function BetActionModal({
  isOpen,
  onClose,
  action,
  currentBet,
  stage,
  drivers = [],
  onSuccess,
}: BetActionModalProps) {
  const { profile, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState('');
  const [selectedDriverIds, setSelectedDriverIds] = useState<string[]>([]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setRaiseAmount('');
      setSelectedDriverIds([]);
    }
  }, [isOpen]);

  // Calculate fees and amounts
  const minRaise = stage === 2 ? 100 : 200;
  const foldRefundPercent = stage === 2 ? 0.9 : 0.8;
  const switchTransferPercent = stage === 2 ? 0.85 : 0.75;

  const foldRefund = Math.floor(currentBet.amount * foldRefundPercent);
  const foldFee = currentBet.amount - foldRefund;

  const switchAmount = Math.floor(currentBet.amount * switchTransferPercent);
  const switchFee = currentBet.amount - switchAmount;

  const raiseAmountNum = parseInt(raiseAmount) || 0;

  // Handle raise action
  const handleRaise = async () => {
    if (raiseAmountNum < minRaise) {
      toast.error(`Minimum raise is ${minRaise} GP`);
      return;
    }

    if (!profile || raiseAmountNum > profile.gp_balance) {
      toast.error('Insufficient GP balance');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/bets/raise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          betId: currentBet.id,
          additionalAmount: raiseAmountNum,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to raise bet');
      }

      toast.success(`Raised bet by ${raiseAmountNum} GP`);
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to raise bet');
    } finally {
      setLoading(false);
    }
  };

  // Handle fold action
  const handleFold = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/bets/fold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          betId: currentBet.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to fold bet');
      }

      toast.success(`Folded bet. Refunded ${foldRefund} GP`);
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to fold bet');
    } finally {
      setLoading(false);
    }
  };

  // Handle switch action
  const handleSwitch = async () => {
    if (selectedDriverIds.length === 0) {
      toast.error('Please select a driver');
      return;
    }

    // Validate selection count based on market
    const requiredCount = currentBet.market === 'podium' ? 3 : 1;
    if (selectedDriverIds.length !== requiredCount) {
      toast.error(`Please select ${requiredCount} driver${requiredCount > 1 ? 's' : ''}`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/bets/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          betId: currentBet.id,
          newDriverIds: selectedDriverIds,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to switch bet');
      }

      toast.success(`Switched bet. New amount: ${switchAmount} GP`);
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to switch bet');
    } finally {
      setLoading(false);
    }
  };

  // Handle driver selection for switch
  const toggleDriverSelection = (driverId: string) => {
    const maxSelection = currentBet.market === 'podium' ? 3 : 1;

    if (selectedDriverIds.includes(driverId)) {
      setSelectedDriverIds(selectedDriverIds.filter((id) => id !== driverId));
    } else {
      if (selectedDriverIds.length < maxSelection) {
        setSelectedDriverIds([...selectedDriverIds, driverId]);
      } else if (maxSelection === 1) {
        setSelectedDriverIds([driverId]);
      } else {
        toast.error(`You can only select ${maxSelection} drivers`);
      }
    }
  };

  const handleSubmit = () => {
    if (action === 'raise') handleRaise();
    else if (action === 'fold') handleFold();
    else if (action === 'switch') handleSwitch();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 z-40"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-gray-900 rounded-lg border border-gray-700 max-w-md w-full max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-700">
                <h2 className="text-xl font-bold text-white capitalize">
                  {action} Bet
                </h2>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-white transition-colors"
                  disabled={loading}
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                {/* Current bet info */}
                <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                  <div className="text-sm text-gray-400 mb-2">Current Bet</div>
                  <div className="text-white font-semibold">
                    {currentBet.amount.toLocaleString()} GP
                  </div>
                  <div className="text-sm text-gray-400 mt-1 capitalize">
                    {currentBet.market.replace('_', ' ')}
                  </div>
                </div>

                {/* Action-specific content */}
                {action === 'raise' && (
                  <>
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">
                        Additional Amount (min {minRaise} GP)
                      </label>
                      <input
                        type="number"
                        value={raiseAmount}
                        onChange={(e) => setRaiseAmount(e.target.value)}
                        min={minRaise}
                        className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-[#e8002d]"
                        placeholder={`Enter amount (min ${minRaise})`}
                        disabled={loading}
                      />
                    </div>

                    {raiseAmountNum >= minRaise && (
                      <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                        <div className="text-sm text-gray-400 mb-2">Preview</div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-white">
                            <span>New Total:</span>
                            <span className="font-semibold">
                              {(currentBet.amount + raiseAmountNum).toLocaleString()} GP
                            </span>
                          </div>
                          <div className="flex justify-between text-green-400 text-sm">
                            <span>Fee:</span>
                            <span>0 GP (No fee)</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {action === 'fold' && (
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <div className="text-sm text-gray-400 mb-2">Refund Preview</div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-white">
                        <span>You'll receive:</span>
                        <span className="font-semibold text-green-400">
                          {foldRefund.toLocaleString()} GP
                        </span>
                      </div>
                      <div className="flex justify-between text-red-400 text-sm">
                        <span>Fee ({(1 - foldRefundPercent) * 100}%):</span>
                        <span>{foldFee.toLocaleString()} GP</span>
                      </div>
                    </div>
                  </div>
                )}

                {action === 'switch' && (
                  <>
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">
                        Select New Driver{currentBet.market === 'podium' ? 's (3)' : ''}
                      </label>
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {drivers
                          .filter((d) => !currentBet.driver_ids.includes(d.id))
                          .map((driver) => (
                            <button
                              key={driver.id}
                              onClick={() => toggleDriverSelection(driver.id)}
                              className={`
                                w-full p-3 rounded-lg border-2 transition-all text-left
                                ${
                                  selectedDriverIds.includes(driver.id)
                                    ? 'border-[#e8002d] bg-[#e8002d]/10'
                                    : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                                }
                              `}
                              disabled={loading}
                            >
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-1 h-8 rounded"
                                  style={{ backgroundColor: driver.team_color }}
                                />
                                <div>
                                  <div className="text-white font-semibold text-sm">
                                    {driver.name}
                                  </div>
                                  <div className="text-gray-400 text-xs">
                                    {driver.team}
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                      <div className="text-sm text-gray-400 mb-2">Switch Preview</div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-white">
                          <span>New bet amount:</span>
                          <span className="font-semibold">
                            {switchAmount.toLocaleString()} GP
                          </span>
                        </div>
                        <div className="flex justify-between text-red-400 text-sm">
                          <span>Fee ({(1 - switchTransferPercent) * 100}%):</span>
                          <span>{switchFee.toLocaleString()} GP</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="flex gap-3 p-6 border-t border-gray-700">
                <button
                  onClick={onClose}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors border border-gray-700 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-[#e8002d] text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
                >
                  {loading ? 'Processing...' : `Confirm ${action}`}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
