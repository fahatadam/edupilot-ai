'use client';
import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

/** Content remains visible before hydration and with reduced motion. */
export function AuthEntrance({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={false}
      animate={reduce ? { opacity: 1, y: 0 } : { opacity: [0.92, 1], y: [6, 0] }}
      transition={{ duration: reduce ? 0 : 0.35, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}
