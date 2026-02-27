import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

interface AnimatedPageProps {
  children: ReactNode;
}

/**
 * AnimatedPage component - Wraps page content with smooth transitions
 * 
 * Features:
 * - Fade in/out animation on page navigation
 * - Smooth slide up effect
 * - Consistent timing across all pages
 * - F1-themed animation curves
 * 
 * **Validates: Requirements 7.4, 22.2**
 */
export function AnimatedPage({ children }: AnimatedPageProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{
        duration: 0.3,
        ease: [0.4, 0, 0.2, 1], // cubic-bezier for smooth F1-style motion
      }}
    >
      {children}
    </motion.div>
  );
}
