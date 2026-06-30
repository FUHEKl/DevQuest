'use client';

import { motion } from 'framer-motion';
import type { Achievement } from '@/lib/types';

export function AchievementToast({ achievement }: { achievement: Achievement }) {
  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="w-80 rounded-lg border-2 border-gold bg-card p-4 shadow-lg glow-gold"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gold/20 text-2xl">
          {achievement.icon === 'scroll' && '📜'}
          {achievement.icon === 'megaphone' && '📢'}
          {achievement.icon === 'flame' && '🔥'}
          {achievement.icon === 'users' && '👥'}
          {achievement.icon === 'network' && '🌐'}
          {achievement.icon === 'shield' && '🛡️'}
          {achievement.icon === 'sword' && '⚔️'}
          {achievement.icon === 'crown' && '👑'}
          {achievement.icon === 'zap' && '⚡'}
          {achievement.icon === 'feather' && '🪶'}
        </div>
        <div className="min-w-0">
          <p className="font-pixel text-[10px] text-gold">ACHIEVEMENT UNLOCKED</p>
          <p className="truncate text-sm font-bold text-text">{achievement.title}</p>
          <p className="truncate text-xs text-text-dim">{achievement.description}</p>
          <p className="text-xs font-bold text-green">+{achievement.xp_reward} XP</p>
        </div>
      </div>
    </motion.div>
  );
}
