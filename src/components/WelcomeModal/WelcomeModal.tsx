import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * WelcomeModal component - First-time user onboarding modal
 * 
 * Features:
 * - Displays on first login
 * - Explains core concepts: GP coins, betting stages, markets
 * - "Don't show again" checkbox with localStorage persistence
 * - Dismissible with close button or backdrop click
 * - F1 dark theme styling with animations
 * 
 * Core Concepts Explained:
 * - GP Coins: Virtual currency for betting (no real money)
 * - Four-Stage Betting: Blind → Post-Practice → Post-Qualifying → Race
 * - Three Markets: Race Winner, Podium Top 3, Fastest Lap
 * - Bet Modifications: Raise, Fold, Switch with stage-specific fees
 * 
 * @param isOpen - Whether the modal is open
 * @param onClose - Callback to close the modal
 * 
 * **Validates: Requirements 23.1, 23.2**
 */
export function WelcomeModal({ isOpen, onClose }: WelcomeModalProps) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleClose = () => {
    if (dontShowAgain) {
      localStorage.setItem('welcomeModalDismissed', 'true');
    }
    onClose();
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
            onClick={handleClose}
            className="fixed inset-0 bg-black/80 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-gray-900 rounded-lg border-2 border-[#e8002d] max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="relative p-6 border-b border-gray-700">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-12 h-12 bg-[#e8002d] rounded-lg flex items-center justify-center">
                    <span className="text-white font-bold text-2xl">F1</span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-white">
                      Welcome to GP Betting!
                    </h2>
                    <p className="text-gray-400 text-sm">
                      Your virtual F1 betting platform
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
                  aria-label="Close"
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
              <div className="p-6 space-y-6">
                {/* GP Coins */}
                <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-[#e8002d]/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-[#e8002d]"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold mb-1">GP Coins</h3>
                      <p className="text-gray-400 text-sm">
                        You start with <span className="text-[#e8002d] font-semibold">10,000 GP</span> to bet throughout the 2026 F1 season. 
                        No real money involved—just friendly competition!
                      </p>
                    </div>
                  </div>
                </div>

                {/* Four-Stage Betting */}
                <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-[#e8002d]/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-[#e8002d]"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold mb-2">Four-Stage Betting</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex gap-2">
                          <span className="text-[#e8002d] font-bold">1.</span>
                          <div>
                            <span className="text-white font-semibold">Blind Bet:</span>
                            <span className="text-gray-400"> Place bets before practice with hidden odds</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span className="text-[#e8002d] font-bold">2.</span>
                          <div>
                            <span className="text-white font-semibold">Post-Practice:</span>
                            <span className="text-gray-400"> 24-hour window to modify bets (10-15% fees)</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span className="text-[#e8002d] font-bold">3.</span>
                          <div>
                            <span className="text-white font-semibold">Post-Qualifying:</span>
                            <span className="text-gray-400"> Final adjustments until race start (20-25% fees)</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span className="text-[#e8002d] font-bold">4.</span>
                          <div>
                            <span className="text-white font-semibold">Race:</span>
                            <span className="text-gray-400"> Bets locked, automatic settlement after race</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Three Markets */}
                <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-[#e8002d]/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-[#e8002d]"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold mb-2">Three Betting Markets</h3>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-white font-semibold">Race Winner:</span>
                          <span className="text-gray-400"> Pick who crosses the finish line first</span>
                        </div>
                        <div>
                          <span className="text-white font-semibold">Podium Top 3:</span>
                          <span className="text-gray-400"> Select 3 drivers (full payout for 3/3, 40% for 2/3)</span>
                        </div>
                        <div>
                          <span className="text-white font-semibold">Fastest Lap:</span>
                          <span className="text-gray-400"> Predict who sets the fastest lap time</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bet Modifications */}
                <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-[#e8002d]/20 rounded-lg flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-[#e8002d]"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M8 5a1 1 0 100 2h5.586l-1.293 1.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L13.586 5H8zM12 15a1 1 0 100-2H6.414l1.293-1.293a1 1 0 10-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L6.414 15H12z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold mb-2">Bet Modifications</h3>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-white font-semibold">Raise:</span>
                          <span className="text-gray-400"> Increase your bet amount (no fee)</span>
                        </div>
                        <div>
                          <span className="text-white font-semibold">Fold:</span>
                          <span className="text-gray-400"> Withdraw and recover 90% (Stage 2) or 80% (Stage 3)</span>
                        </div>
                        <div>
                          <span className="text-white font-semibold">Switch:</span>
                          <span className="text-gray-400"> Change driver with 85% (Stage 2) or 75% (Stage 3) transfer</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dynamic Odds */}
                <div className="bg-gradient-to-r from-[#e8002d]/20 to-transparent rounded-lg p-4 border border-[#e8002d]/30">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-[#e8002d] rounded-lg flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-semibold mb-1">Live Odds Updates</h3>
                      <p className="text-gray-400 text-sm">
                        Odds change in real-time as users place bets. The more GP on a driver, 
                        the lower the odds. Strategic timing matters!
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-6 border-t border-gray-700">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dontShowAgain}
                      onChange={(e) => setDontShowAgain(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-[#e8002d] focus:ring-[#e8002d] focus:ring-offset-gray-900"
                    />
                    <span className="text-gray-400 text-sm">Don't show this again</span>
                  </label>
                  <button
                    onClick={handleClose}
                    className="px-6 py-2 bg-[#e8002d] text-white rounded-lg hover:bg-red-600 transition-colors font-semibold"
                  >
                    Let's Go!
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/**
 * Hook to check if welcome modal should be shown
 * Returns true if user hasn't dismissed the modal before
 */
export function useShouldShowWelcome(): boolean {
  const dismissed = localStorage.getItem('welcomeModalDismissed');
  return dismissed !== 'true';
}
