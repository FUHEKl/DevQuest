'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import type { ClassType } from '@/lib/types';

const CLASS_ICONS: Record<string, string> = {
  frontend_knight: '⚔️', backend_wizard: '🧙', fullstack_sorcerer: '🌀',
  devops_paladin: '🛡️', design_enchanter: '🎨', data_oracle: '📊',
};

const RANK_ICONS = ['👑', '🥈', '🥉'];

interface LeaderboardRow {
  id: string;
  username: string;
  display_name: string;
  country: string | null;
  class: ClassType | null;
  level: number;
  xp: number;
  title: string;
  avatar_url: string | null;
  rank: number;
  isMe: boolean;
}

export default function LeaderboardPage() {
  const router = useRouter();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [myRow, setMyRow] = useState<LeaderboardRow | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?page=${page}&filter=${filter}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.data) {
          setRows(json.data.rows);
          setMyRow(json.data.myRow);
          setTotalPages(json.data.totalPages);
        }
        setLoading(false);
      });
  }, [page, filter]);

  const renderRow = (row: LeaderboardRow, highlight = false) => {
    const rankIdx = row.rank - 1;
    return (
      <motion.tr
        key={row.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => router.push(`/profile/${row.username}`)}
        className={`border-b border-border cursor-pointer transition hover:bg-card-2 ${row.isMe || highlight ? 'bg-purple/10' : ''}`}
        style={rankIdx < 3 ? { boxShadow: `inset 0 0 20px ${['rgba(245,158,11,0.15)', 'rgba(192,192,192,0.1)', 'rgba(205,127,50,0.1)'][rankIdx]}` } : {}}
      >
        <td className="px-4 py-3 text-center">
          <span className="text-lg">{rankIdx < 3 ? RANK_ICONS[rankIdx] : `#${row.rank}`}</span>
        </td>
        <td className="px-4 py-3">
          {row.avatar_url ? (
            <img src={row.avatar_url} className="h-8 w-8 rounded-full" alt="" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple/20 text-xs text-purple">
              {row.display_name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </td>
        <td className="px-4 py-3 font-bold text-text">{row.display_name}</td>
        <td className="px-4 py-3 text-center">{row.class ? CLASS_ICONS[row.class] : '—'}</td>
        <td className="px-4 py-3 text-center font-pixel text-xs text-gold">{row.level}</td>
        <td className="px-4 py-3 text-right text-text">{row.xp.toLocaleString()}</td>
        <td className="px-4 py-3 text-right text-xs text-text-dim">{row.title}</td>
      </motion.tr>
    );
  };

  return (
    <div className="min-h-screen bg-base px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-center font-pixel text-xl text-gold text-glow-gold">LEADERBOARD</h1>

        <div className="mb-6 flex justify-center gap-2">
          {['all', 'class', 'country'].map((f) => (
            <button
              key={f}
              onClick={() => { setFilter(f); setPage(1); }}
              className={`rounded-lg border px-4 py-2 text-sm transition ${
                filter === f ? 'border-purple bg-purple/10 text-purple' : 'border-border text-text-dim hover:text-text'
              }`}
            >
              {f === 'all' ? 'All Classes' : f === 'class' ? 'Your Class' : 'Your Country'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-64 animate-pulse rounded-lg bg-card" />
        ) : rows.length === 0 ? (
          <p className="text-center text-text-dim">No heroes found.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border text-xs text-text-dim">
                    <th className="px-4 py-3 text-center">Rank</th>
                    <th className="px-4 py-3"></th>
                    <th className="px-4 py-3 text-left">Name</th>
                    <th className="px-4 py-3 text-center">Class</th>
                    <th className="px-4 py-3 text-center">Level</th>
                    <th className="px-4 py-3 text-right">XP</th>
                    <th className="px-4 py-3 text-right">Title</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => renderRow(r))}
                  {myRow && !rows.some((r) => r.isMe) && (
                    <>
                      <tr className="border-t-2 border-purple/30">
                        <td colSpan={7} className="px-4 py-2 text-center text-xs text-text-dim">···</td>
                      </tr>
                      {renderRow(myRow, true)}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-6 flex justify-center gap-2">
                <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="rounded border border-border px-4 py-2 text-sm text-text-dim disabled:opacity-30 hover:text-text">
                  Prev
                </button>
                <span className="px-4 py-2 text-sm text-text-dim">Page {page} / {totalPages}</span>
                <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="rounded border border-border px-4 py-2 text-sm text-text-dim disabled:opacity-30 hover:text-text">
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
