'use client';

import React from 'react';
import { motion } from 'framer-motion';

/**
 * PulsingDot — Perpetual pulse animation for status indicators.
 * MOTION_INTENSITY: 6+, isolated Client Component for performance.
 */
export const PulsingDot: React.FC<{ className?: string }> = ({ className = 'bg-emerald-500' }) => {
  return (
    <motion.span
      className={`inline-block h-2 w-2 rounded-full ${className}`}
      animate={{
        scale: [1, 1.4, 1],
        opacity: [1, 0.6, 1],
      }}
      transition={{
        duration: 2,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    />
  );
};

/**
 * FloatingElement — Subtle vertical float for elevated components.
 * MOTION_INTENSITY: 6+
 */
export const FloatingElement: React.FC<{ children: React.ReactNode; delay?: number }> = ({ 
  children, 
  delay = 0 
}) => {
  return (
    <motion.div
      animate={{
        y: [0, -8, 0],
      }}
      transition={{
        duration: 4,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
    >
      {children}
    </motion.div>
  );
};

/**
 * ShimmerBar — Animated gradient shimmer for loading/active states.
 * MOTION_INTENSITY: 6+
 */
export const ShimmerBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <motion.div
        className="absolute inset-0 -translate-x-full"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
        }}
        animate={{
          x: ['-100%', '200%'],
        }}
        transition={{
          duration: 2.5,
          repeat: Infinity,
          ease: 'linear',
        }}
      />
    </div>
  );
};

export default { PulsingDot, FloatingElement, ShimmerBar };
