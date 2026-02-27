import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { CountdownTimer } from '../../src/components/CountdownTimer/CountdownTimer';

describe('CountdownTimer Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('Display Format', () => {
    it('should display time in HH:MM:SS format for durations under 24 hours', () => {
      const targetDate = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    });

    it('should display time in "X days HH:MM:SS" format for durations over 24 hours', () => {
      const targetDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000); // 2 days from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^\d+ days? \d{2}:\d{2}:\d{2}$/);
    });

    it('should display "1 day" (singular) for exactly 24-48 hours', () => {
      const targetDate = new Date(Date.now() + 30 * 60 * 60 * 1000); // 30 hours from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^1 day \d{2}:\d{2}:\d{2}$/);
    });

    it('should display "X days" (plural) for multiple days', () => {
      const targetDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // 3 days from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^3 days \d{2}:\d{2}:\d{2}$/);
    });

    it('should pad hours, minutes, and seconds with leading zeros', () => {
      const targetDate = new Date(Date.now() + 5 * 60 * 1000 + 3 * 1000); // 5 minutes 3 seconds
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^00:0[45]:0[23]$/);
    });
  });

  describe('Time Updates', () => {
    it('should update every second', () => {
      const targetDate = new Date(Date.now() + 10 * 1000); // 10 seconds from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      const initialText = display.textContent;
      
      // Advance time by 1 second
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      
      const updatedText = display.textContent;
      expect(updatedText).not.toBe(initialText);
    });

    it('should countdown from initial time', () => {
      const targetDate = new Date(Date.now() + 5 * 1000); // 5 seconds from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      
      // Should show approximately 5 seconds
      expect(display.textContent).toMatch(/00:00:0[45]/);
      
      // Advance 2 seconds
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      // Should show approximately 3 seconds
      expect(display.textContent).toMatch(/00:00:0[23]/);
    });
  });

  describe('Expiration Handling', () => {
    it('should call onExpire callback when countdown reaches zero', () => {
      const onExpire = vi.fn();
      const targetDate = new Date(Date.now() + 2000); // 2 seconds from now
      
      render(<CountdownTimer targetDate={targetDate} onExpire={onExpire} />);
      
      // Advance time past expiration
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      
      expect(onExpire).toHaveBeenCalledTimes(1);
    });

    it('should display "Expired" when countdown reaches zero', () => {
      const targetDate = new Date(Date.now() + 1000); // 1 second from now
      render(<CountdownTimer targetDate={targetDate} />);
      
      // Advance time past expiration
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toBe('Expired');
    });

    it('should call onExpire immediately if target date is in the past', () => {
      const onExpire = vi.fn();
      const targetDate = new Date(Date.now() - 1000); // 1 second ago
      
      render(<CountdownTimer targetDate={targetDate} onExpire={onExpire} />);
      
      expect(onExpire).toHaveBeenCalledTimes(1);
    });

    it('should display "Expired" immediately if target date is in the past', () => {
      const targetDate = new Date(Date.now() - 1000); // 1 second ago
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toBe('Expired');
    });

    it('should not call onExpire multiple times', () => {
      const onExpire = vi.fn();
      const targetDate = new Date(Date.now() + 1000); // 1 second from now
      
      render(<CountdownTimer targetDate={targetDate} onExpire={onExpire} />);
      
      // Advance time past expiration multiple times
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      
      expect(onExpire).toHaveBeenCalledTimes(1);
    });
  });

  describe('Cleanup', () => {
    it('should clear interval on unmount', () => {
      const targetDate = new Date(Date.now() + 10000); // 10 seconds from now
      const { unmount } = render(<CountdownTimer targetDate={targetDate} />);
      
      const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
      
      unmount();
      
      expect(clearIntervalSpy).toHaveBeenCalled();
    });
  });

  describe('Timezone Handling', () => {
    it('should handle Date objects correctly', () => {
      const targetDate = new Date('2026-03-08T15:00:00Z');
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      // Should display some time (exact value depends on current time)
      expect(display.textContent).toBeTruthy();
    });

    it('should handle ISO string dates', () => {
      const isoString = '2026-03-08T15:00:00Z';
      const targetDate = new Date(isoString);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toBeTruthy();
    });

    it('should handle timestamp dates', () => {
      const timestamp = Date.now() + 60000; // 1 minute from now
      const targetDate = new Date(timestamp);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/00:0[01]:\d{2}/);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very short durations (< 1 minute)', () => {
      const targetDate = new Date(Date.now() + 30 * 1000); // 30 seconds
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/00:00:[23]\d/);
    });

    it('should handle exactly 24 hours', () => {
      const targetDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // exactly 24 hours
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^1 day 00:00:00$/);
    });

    it('should handle very long durations (> 7 days)', () => {
      const targetDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000); // 10 days
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/^10 days \d{2}:\d{2}:\d{2}$/);
    });

    it('should work without onExpire callback', () => {
      const targetDate = new Date(Date.now() + 1000); // 1 second from now
      
      // Should not throw error
      expect(() => {
        render(<CountdownTimer targetDate={targetDate} />);
      }).not.toThrow();
      
      // Advance past expiration
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toBe('Expired');
    });
  });

  describe('Component Rendering', () => {
    it('should render countdown timer container', () => {
      const targetDate = new Date(Date.now() + 60000);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const container = screen.getByTestId('countdown-timer');
      expect(container).toBeDefined();
    });

    it('should render clock icon', () => {
      const targetDate = new Date(Date.now() + 60000);
      const { container } = render(<CountdownTimer targetDate={targetDate} />);
      
      const svg = container.querySelector('svg');
      expect(svg).toBeDefined();
    });

    it('should apply correct styling classes', () => {
      const targetDate = new Date(Date.now() + 60000);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const container = screen.getByTestId('countdown-timer');
      expect(container.className).toContain('bg-gray-800');
      expect(container.className).toContain('border-gray-700');
    });
  });

  describe('Specific Time Formats', () => {
    it('should format 2 hours 30 minutes correctly', () => {
      const targetDate = new Date(Date.now() + (2 * 60 * 60 + 30 * 60) * 1000);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/02:30:\d{2}/);
    });

    it('should format 23 hours 59 minutes correctly', () => {
      const targetDate = new Date(Date.now() + (23 * 60 * 60 + 59 * 60) * 1000);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/23:59:\d{2}/);
    });

    it('should format 1 day 5 hours correctly', () => {
      const targetDate = new Date(Date.now() + (29 * 60 * 60) * 1000); // 29 hours
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/1 day 05:\d{2}:\d{2}/);
    });

    it('should format 3 days 12 hours correctly', () => {
      const targetDate = new Date(Date.now() + (3 * 24 + 12) * 60 * 60 * 1000);
      render(<CountdownTimer targetDate={targetDate} />);
      
      const display = screen.getByTestId('countdown-display');
      expect(display.textContent).toMatch(/3 days 12:\d{2}:\d{2}/);
    });
  });
});
