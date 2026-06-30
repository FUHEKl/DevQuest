'use client';

import { motion } from 'framer-motion';

interface XpBarProps {
  current: number;
  max: number;
  animated?: boolean;
  showLabel?: boolean;
}

export function XpBar({ current, max, animated = true, showLabel = true }: XpBarProps) {
  const pct = Math.min(100, max > 0 ? (current / max) * 100 : 0);

  return (
    <div className="w-full">
      {showLabel && (
        <div className="mb-1 flex justify-between text-xs text-text-dim">
          <span>XP</span>
          <span>{current} / {max}</span>
        </div>
      )}
      <div className="h-3 w-full overflow-hidden rounded-full border border-border bg-base">
        <motion.div
          initial={animated ? { width: 0 } : false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-purple to-gold"
          style={{ boxShadow: '0 0 8px rgba(245, 158, 11, 0.6)' }}
        />
      </div>
    </div>
  );
}
