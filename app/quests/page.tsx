'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import type { Quest } from '@/lib/types';

export default function QuestsPage() {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/quests')
      .then((r) => r.json())
      .then((json) => {
        setQuests(json.data ?? []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-base p-4">
        <div className="mx-auto h-64 max-w-5xl animate-pulse rounded-lg bg-card" />
      </div>
    );
  }

  const daily = quests.filter((q) => q.type === 'daily');
  const weekly = quests.filter((q) => q.type === 'weekly');
  const epic = quests.filter((q) => q.type === 'epic');

  const renderQuest = (q: any) => {
    const pct = Math.min(100, (q.progress / q.required_count) * 100);
    return (
      <motion.div
        key={q.user_quest_id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`relative rounded-lg border-2 p-4 transition-all ${
          q.completed ? 'border-gold bg-gold/10 glow-gold' : 'border-border bg-card'
        }`}
        style={{ transform: `rotate(${Math.random() * 2 - 1}deg)` }}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-text">{q.title}</h3>
            <p className="mt-1 text-xs text-text-dim">{q.description}</p>
          </div>
          <span className="ml-2 shrink-0 rounded-full border border-gold bg-gold/10 px-2 py-0.5 text-xs font-bold text-gold">
            +{q.xp_reward} XP
          </span>
        </div>
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full border border-border bg-base">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6 }}
              className={`h-full rounded-full ${q.completed ? 'bg-gold' : 'bg-purple'}`}
              style={{ boxShadow: q.completed ? '0 0 8px rgba(245,158,11,0.6)' : '0 0 8px rgba(124,58,237,0.6)' }}
            />
          </div>
          <p className="mt-1 text-xs text-text-dim">{q.progress}/{q.required_count} {q.completed && '— COMPLETE'}</p>
        </div>
      </motion.div>
    );
  };

  const SectionTitle = ({ children, icon }: { children: React.ReactNode; icon: string }) => (
    <h2 className="mb-4 flex items-center gap-2 font-pixel text-sm text-text">
      <span>{icon}</span> {children}
    </h2>
  );

  return (
    <div className="min-h-screen bg-base px-4 py-8">
      <div
        className="mx-auto max-w-5xl rounded-xl p-6 md:p-10"
        style={{
          background: 'linear-gradient(135deg, #1a1d2e 0%, #232640 100%)',
          boxShadow: 'inset 0 0 60px rgba(0,0,0,0.5)',
        }}
      >
        <h1 className="mb-8 text-center font-pixel text-xl text-gold text-glow-gold">QUEST BOARD</h1>

        {quests.length === 0 ? (
          <p className="text-center text-text-dim">No quests available. Sign in to begin your adventure.</p>
        ) : (
          <div className="space-y-8">
            <section>
              <SectionTitle icon="☀️">DAILY QUESTS</SectionTitle>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{daily.map(renderQuest)}</div>
            </section>

            <section>
              <SectionTitle icon="📅">WEEKLY QUESTS</SectionTitle>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{weekly.map(renderQuest)}</div>
            </section>

            <section>
              <SectionTitle icon="⚔️">EPIC QUESTS</SectionTitle>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{epic.map(renderQuest)}</div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
