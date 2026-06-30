'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import type { XpResult, Achievement } from '@/lib/types';
import { FloatingXpNumber } from './FloatingXpNumber';
import { AchievementToast } from './AchievementToast';
import { LevelUpOverlay } from './LevelUpOverlay';

interface XpEvent {
  id: string;
  amount: number;
  x: number;
  y: number;
}

interface ToastEvent {
  id: string;
  achievement: Achievement;
}

interface LevelUpEvent {
  id: string;
  level: number;
  title: string;
}

interface XpEventContextValue {
  emitXp: (xpResult: XpResult, x?: number, y?: number) => void;
}

const XpEventContext = createContext<XpEventContextValue>({
  emitXp: () => {},
});

export function XpEventProvider({ children }: { children: ReactNode }) {
  const [xpEvents, setXpEvents] = useState<XpEvent[]>([]);
  const [toasts, setToasts] = useState<ToastEvent[]>([]);
  const [levelUps, setLevelUps] = useState<LevelUpEvent[]>([]);

  const emitXp = useCallback((xpResult: XpResult, x = window.innerWidth / 2, y = window.innerHeight / 2) => {
    if (xpResult.xpGained > 0) {
      const id = Math.random().toString(36).slice(2);
      setXpEvents((prev) => [...prev, { id, amount: xpResult.xpGained, x, y }]);
      setTimeout(() => {
        setXpEvents((prev) => prev.filter((e) => e.id !== id));
      }, 1200);
    }

    if (xpResult.leveledUp) {
      const id = Math.random().toString(36).slice(2);
      setLevelUps((prev) => [...prev, { id, level: xpResult.newLevel, title: xpResult.newTitle }]);
      setTimeout(() => {
        setLevelUps((prev) => prev.filter((e) => e.id !== id));
      }, 3000);
    }

    for (const ach of xpResult.achievementsUnlocked) {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, achievement: ach }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    }
  }, []);

  return (
    <XpEventContext.Provider value={{ emitXp }}>
      {children}
      {xpEvents.map((e) => (
        <FloatingXpNumber key={e.id} amount={e.amount} x={e.x} y={e.y} />
      ))}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.slice(0, 1).map((t) => (
          <AchievementToast key={t.id} achievement={t.achievement} />
        ))}
      </div>
      {levelUps.map((e) => (
        <LevelUpOverlay key={e.id} level={e.level} title={e.title} />
      ))}
    </XpEventContext.Provider>
  );
}

export function useXpEvents() {
  return useContext(XpEventContext);
}
