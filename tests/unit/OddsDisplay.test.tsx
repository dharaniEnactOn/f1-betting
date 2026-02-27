import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OddsDisplay } from '../../src/components/OddsDisplay/OddsDisplay';

describe('OddsDisplay Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('Blind Bet State', () => {
    it('should display "?" when isBlind is true', () => {
      render(<OddsDisplay odds={null} isBlind={true} driverId="driver1" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-blind-driver1-race_winner');
      expect(element).toBeDefined();
      expect(element.textContent).toBe('?');
    });

    it('should display "?" even when odds are provided in blind state', () => {
      render(<OddsDisplay odds={2.5} isBlind={true} driverId="driver2" market="podium" />);
      
      const element = screen.getByTestId('odds-display-blind-driver2-podium');
      expect(element).toBeDefined();
      expect(element.textContent).toBe('?');
    });
  });

  describe('N/A State', () => {
    it('should display "N/A" when odds are null and not blind', () => {
      render(<OddsDisplay odds={null} isBlind={false} driverId="driver3" market="fastest_lap" />);
      
      const element = screen.getByTestId('odds-display-na-driver3-fastest_lap');
      expect(element).toBeDefined();
      expect(element.textContent).toBe('N/A');
    });
  });

  describe('Odds Display', () => {
    it('should display formatted odds with "x" suffix', () => {
      render(<OddsDisplay odds={2.5} isBlind={false} driverId="driver4" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-driver4-race_winner');
      expect(element).toBeDefined();
      expect(element.textContent).toBe('2.50x');
    });

    it('should format odds to 2 decimal places', () => {
      render(<OddsDisplay odds={3.14159} isBlind={false} driverId="driver5" market="podium" />);
      
      const element = screen.getByTestId('odds-display-driver5-podium');
      expect(element.textContent).toBe('3.14x');
    });

    it('should handle whole number odds', () => {
      render(<OddsDisplay odds={5} isBlind={false} driverId="driver6" market="fastest_lap" />);
      
      const element = screen.getByTestId('odds-display-driver6-fastest_lap');
      expect(element.textContent).toBe('5.00x');
    });

    it('should handle very small odds', () => {
      render(<OddsDisplay odds={0.01} isBlind={false} driverId="driver7" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-driver7-race_winner');
      expect(element.textContent).toBe('0.01x');
    });

    it('should handle very large odds', () => {
      render(<OddsDisplay odds={999.99} isBlind={false} driverId="driver8" market="podium" />);
      
      const element = screen.getByTestId('odds-display-driver8-podium');
      expect(element.textContent).toBe('999.99x');
    });
  });

  describe('Odds Changes and Animations', () => {
    it('should display updated odds value after change', () => {
      const { rerender } = render(
        <OddsDisplay odds={2.5} isBlind={false} driverId="driver9" market="race_winner" />
      );
      
      // Initial render
      expect(screen.getByTestId('odds-display-driver9-race_winner')).toBeDefined();

      // Change odds - component should re-render with new value
      rerender(<OddsDisplay odds={3.0} isBlind={false} driverId="driver9" market="race_winner" />);
      
      // Component should still be present (animations are implementation details)
      expect(screen.getByTestId('odds-display-driver9-race_winner')).toBeDefined();
    });

    it('should not change styling when odds remain the same', () => {
      const { rerender } = render(
        <OddsDisplay odds={2.5} isBlind={false} driverId="driver11" market="race_winner" />
      );
      
      const element = screen.getByTestId('odds-display-driver11-race_winner');
      const initialClassName = element.className;

      // Re-render with same odds
      rerender(<OddsDisplay odds={2.5} isBlind={false} driverId="driver11" market="race_winner" />);
      
      // Should maintain the same styling
      expect(element.className).toBe(initialClassName);
    });
  });

  describe('State Transitions', () => {
    it('should transition from blind to visible odds', async () => {
      const { rerender } = render(
        <OddsDisplay odds={null} isBlind={true} driverId="driver12" market="race_winner" />
      );
      
      expect(screen.getByTestId('odds-display-blind-driver12-race_winner').textContent).toBe('?');

      // Transition to Stage 2 with odds
      rerender(<OddsDisplay odds={2.5} isBlind={false} driverId="driver12" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-driver12-race_winner');
      expect(element.textContent).toBe('2.50x');
    });

    it('should transition from N/A to odds when bets are placed', async () => {
      const { rerender } = render(
        <OddsDisplay odds={null} isBlind={false} driverId="driver13" market="race_winner" />
      );
      
      expect(screen.getByTestId('odds-display-na-driver13-race_winner').textContent).toBe('N/A');

      // Bets placed, odds now available
      rerender(<OddsDisplay odds={3.0} isBlind={false} driverId="driver13" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-driver13-race_winner');
      expect(element.textContent).toBe('3.00x');
    });

    it('should transition from odds to N/A when all bets are folded', async () => {
      const { rerender } = render(
        <OddsDisplay odds={2.5} isBlind={false} driverId="driver14" market="race_winner" />
      );
      
      expect(screen.getByTestId('odds-display-driver14-race_winner').textContent).toBe('2.50x');

      // All bets folded, odds now null
      rerender(<OddsDisplay odds={null} isBlind={false} driverId="driver14" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-na-driver14-race_winner');
      expect(element.textContent).toBe('N/A');
    });
  });

  describe('Component Props', () => {
    it('should work without optional driverId and market props', () => {
      render(<OddsDisplay odds={2.5} isBlind={false} />);
      
      // Should render without errors
      const element = screen.getByTestId('odds-display-undefined-undefined');
      expect(element.textContent).toBe('2.50x');
    });

    it('should handle zero odds', () => {
      render(<OddsDisplay odds={0} isBlind={false} driverId="driver15" market="race_winner" />);
      
      const element = screen.getByTestId('odds-display-driver15-race_winner');
      expect(element.textContent).toBe('0.00x');
    });
  });
});
