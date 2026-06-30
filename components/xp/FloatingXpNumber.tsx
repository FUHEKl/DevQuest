'use client';

import { motion } from 'framer-motion';

export function FloatingXpNumber({ amount, x, y }: { amount: number; x: number; y: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 0, scale: 0.5 }}
      animate={{ opacity: [0, 1, 1, 0], y: -60, scale: 1 }}
      transition={{ duration: 1.2, ease: 'easeOut' }}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        pointerEvents: 'none',
        zIndex: 100,
      }}
      className="font-pixel text-gold text-lg font-bold"
    >
      +{amount} XP
    </motion.div>
  );
}
