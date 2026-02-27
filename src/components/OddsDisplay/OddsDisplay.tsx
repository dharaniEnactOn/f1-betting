import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface OddsDisplayProps {
  odds: number | null;
  isBlind: boolean;
  driverId?: string;
  market?: string;
}

/**
 * OddsDisplay component displays betting odds with smooth animations
 * 
 * Features:
 * - Shows "?" for blind bets (Stage 1)
 * - Displays decimal odds (e.g., "2.5x") with animations
 * - Color flash animation when odds change (F1 red)
 * - Smooth number transition
 * - Scale animation for emphasis
 * 
 * @param odds - The current odds value (null if no bets placed)
 * @param isBlind - Whether this is a blind bet (Stage 1)
 * @param driverId - Optional driver ID for tracking
 * @param market - Optional market type for tracking
 * 
 * @example
 * ```tsx
 * <OddsDisplay odds={2.5} isBlind={false} />
 * <OddsDisplay odds={null} isBlind={true} />
 * ```
 */
export function OddsDisplay({ odds, isBlind, driverId, market }: OddsDisplayProps) {
  const [previousOdds, setPreviousOdds] = useState<number | null>(odds);
  const [isFlashing, setIsFlashing] = useState(false);

  // Track odds changes and trigger flash animation
  useEffect(() => {
    if (odds !== null && previousOdds !== null && odds !== previousOdds) {
      setIsFlashing(true);
      const timer = setTimeout(() => setIsFlashing(false), 600);
      setPreviousOdds(odds);
      return () => clearTimeout(timer);
    }
    if (odds !== previousOdds) {
      setPreviousOdds(odds);
    }
  }, [odds, previousOdds]);

  // Display "?" for blind bets
  if (isBlind) {
    return (
      <motion.div
        className="inline-flex items-center justify-center min-w-[60px] px-3 py-1 rounded-md bg-gray-800 text-gray-400 font-semibold"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        data-testid={`odds-display-blind-${driverId}-${market}`}
      >
        ?
      </motion.div>
    );
  }

  // Display "N/A" when no bets placed on this driver
  if (odds === null) {
    return (
      <motion.div
        className="inline-flex items-center justify-center min-w-[60px] px-3 py-1 rounded-md bg-gray-800 text-gray-500 text-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        data-testid={`odds-display-na-${driverId}-${market}`}
      >
        N/A
      </motion.div>
    );
  }

  // Format odds to 2 decimal places
  const formattedOdds = odds.toFixed(2);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={formattedOdds}
        className={`inline-flex items-center justify-center min-w-[60px] px-3 py-1 rounded-md font-semibold transition-colors duration-300 ${
          isFlashing
            ? 'bg-[#e8002d] text-white'
            : 'bg-gray-800 text-white'
        }`}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ 
          scale: isFlashing ? [1, 1.1, 1] : 1,
          opacity: 1 
        }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ 
          duration: 0.3,
          scale: {
            duration: 0.6,
            times: [0, 0.5, 1]
          }
        }}
        data-testid={`odds-display-${driverId}-${market}`}
        data-odds={formattedOdds}
      >
        <motion.span
          key={`odds-${formattedOdds}`}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 10, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {formattedOdds}x
        </motion.span>
      </motion.div>
    </AnimatePresence>
  );
}
