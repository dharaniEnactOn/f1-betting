import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetDate: Date;
  onExpire?: () => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
}

/**
 * CountdownTimer component displays remaining time for betting stages
 * 
 * Features:
 * - Updates every second
 * - Formats as "HH:MM:SS" for durations < 24 hours
 * - Formats as "X days HH:MM:SS" for durations >= 24 hours
 * - Calls onExpire callback when countdown reaches zero
 * - Handles timezone conversions properly
 * - Cleans up interval on unmount
 * 
 * @param targetDate - The target date/time to count down to
 * @param onExpire - Optional callback function to call when countdown reaches zero
 * 
 * @example
 * ```tsx
 * <CountdownTimer 
 *   targetDate={new Date('2026-03-08T15:00:00Z')} 
 *   onExpire={() => console.log('Time expired!')} 
 * />
 * ```
 * 
 * **Validates: Requirements 24.1, 24.2, 24.3, 24.4, 24.5, 24.6**
 */
export function CountdownTimer({ targetDate, onExpire }: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>(
    calculateTimeRemaining(targetDate)
  );

  useEffect(() => {
    // Calculate initial time remaining
    const initialTime = calculateTimeRemaining(targetDate);
    setTimeRemaining(initialTime);

    // If already expired, call onExpire immediately
    if (initialTime.total <= 0 && onExpire) {
      onExpire();
      return;
    }

    // Set up interval to update every second
    const intervalId = setInterval(() => {
      const remaining = calculateTimeRemaining(targetDate);
      setTimeRemaining(remaining);

      // Check if countdown has reached zero
      if (remaining.total <= 0) {
        clearInterval(intervalId);
        if (onExpire) {
          onExpire();
        }
      }
    }, 1000);

    // Cleanup interval on unmount
    return () => clearInterval(intervalId);
  }, [targetDate, onExpire]);

  // Format the time display
  const formattedTime = formatTime(timeRemaining);

  return (
    <div
      className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-gray-800 border border-gray-700"
      data-testid="countdown-timer"
    >
      <div className="flex items-center gap-2">
        <svg
          className="w-5 h-5 text-[#e8002d]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <span
          className="font-mono text-lg font-semibold text-white"
          data-testid="countdown-display"
        >
          {timeRemaining.total <= 0 ? 'Expired' : formattedTime}
        </span>
      </div>
    </div>
  );
}

/**
 * Calculate time remaining until target date
 * Handles timezone conversions by using Date objects
 */
function calculateTimeRemaining(targetDate: Date): TimeRemaining {
  const now = new Date();
  const target = new Date(targetDate);
  const total = target.getTime() - now.getTime();

  if (total <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      total: 0,
    };
  }

  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));

  return {
    days,
    hours,
    minutes,
    seconds,
    total,
  };
}

/**
 * Format time remaining as string
 * - For durations < 24 hours: "HH:MM:SS"
 * - For durations >= 24 hours: "X days HH:MM:SS"
 */
function formatTime(time: TimeRemaining): string {
  const { days, hours, minutes, seconds } = time;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (days > 0) {
    const dayLabel = days === 1 ? 'day' : 'days';
    return `${days} ${dayLabel} ${hh}:${mm}:${ss}`;
  }

  return `${hh}:${mm}:${ss}`;
}
