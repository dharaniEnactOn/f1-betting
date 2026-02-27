import { motion } from 'framer-motion';
import type { Driver } from '../../types';

interface DriverCardProps {
  driver: Driver;
  odds: number | null;
  selected: boolean;
  isBlindBet?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

/**
 * DriverCard component - Displays driver information for betting selection
 * 
 * Features:
 * - Displays driver name, team, and team color stripe
 * - Shows odds or "?" for blind bets
 * - Animated selection state with Framer Motion
 * - Touch-friendly with 44px minimum tap target
 * - Responsive design
 * - F1 dark theme styling
 * 
 * @param driver - Driver object with name, team, and team color
 * @param odds - Current odds for the driver (null if no bets placed)
 * @param selected - Whether this driver is currently selected
 * @param isBlindBet - Whether this is a blind bet (hides odds)
 * @param onClick - Callback when card is clicked
 * @param disabled - Whether the card is disabled (non-clickable)
 * 
 * **Validates: Requirements 22.1, 22.2, 22.3**
 */
export function DriverCard({
  driver,
  odds,
  selected,
  isBlindBet = false,
  onClick,
  disabled = false,
}: DriverCardProps) {
  const displayOdds = isBlindBet ? '?' : odds !== null ? `${odds.toFixed(2)}x` : 'N/A';

  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      className={`
        relative w-full min-h-[44px] p-4 rounded-lg border-2 transition-all
        ${
          selected
            ? 'border-[#e8002d] bg-[#e8002d]/10'
            : 'border-gray-700 bg-gray-800 hover:border-gray-600'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        ${!disabled && !selected ? 'hover:bg-gray-700' : ''}
      `}
      whileHover={!disabled ? { scale: 1.02 } : {}}
      whileTap={!disabled ? { scale: 0.98 } : {}}
      animate={{
        scale: selected ? 1.05 : 1,
        borderColor: selected ? '#e8002d' : '#374151',
      }}
      transition={{ duration: 0.2 }}
      data-testid={`driver-card-${driver.driver_number}`}
    >
      {/* Team color stripe */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-lg"
        style={{ backgroundColor: driver.team_color }}
      />

      <div className="flex items-center justify-between gap-3 ml-2">
        {/* Driver info */}
        <div className="flex-1 text-left">
          <div className="text-white font-semibold text-base">
            {driver.name}
          </div>
          <div className="text-gray-400 text-sm">{driver.team}</div>
        </div>

        {/* Odds display */}
        <div className="flex flex-col items-end">
          <div
            className={`
              text-lg font-bold font-mono
              ${selected ? 'text-[#e8002d]' : 'text-white'}
            `}
          >
            {displayOdds}
          </div>
          {!isBlindBet && odds !== null && (
            <div className="text-xs text-gray-500">odds</div>
          )}
        </div>
      </div>

      {/* Selection indicator */}
      {selected && (
        <motion.div
          className="absolute top-2 right-2"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        >
          <svg
            className="w-6 h-6 text-[#e8002d]"
            fill="currentColor"
            viewBox="0 0 20 20"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        </motion.div>
      )}
    </motion.button>
  );
}
