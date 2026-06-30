'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { useXpEvents } from '@/components/xp/XpEventProvider';
import { createClient } from '@/lib/supabase/client';
import type { PostWithMeta, ClassType } from '@/lib/types';
import { Flame, Zap, Trophy, Map, Users, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { MediaPicker, type MediaPickerItem } from '@/components/MediaPicker';
import { PostMediaGrid } from '@/components/PostMediaGrid';

// ─── Constants ────────────────────────────────────────────────────────────────

const CLASS_ICONS: Record<ClassType, string> = {
  frontend_knight: '⚔️',
  backend_wizard: '🧙',
  fullstack_sorcerer: '🌀',
  devops_paladin: '🛡️',
  design_enchanter: '🎨',
  data_oracle: '📊',
};

const REACTION_ICONS = { flame: '🔥', power: '⚡', epic: '👑' };

const FAKE_CARDS = [
  { name: 'Byte Blade', class: 'Frontend Knight', level: 12, color: '#7C3AED', top: '15%', left: '8%', speed: 'animate-float-slow' },
  { name: 'Codemancer', class: 'Backend Wizard', level: 18, color: '#10B981', top: '20%', right: '10%', speed: 'animate-float' },
  { name: 'Pixel Witch', class: 'Design Enchanter', level: 15, color: '#F59E0B', bottom: '18%', left: '15%', speed: 'animate-float-fast' },
];

const TICKER_EVENTS = [
  'Byte Blade reached Level 12',
  'Codemancer unlocked "Senior Slayer"',
  'Pixel Witch posted a new spell',
  'Stack Sage gained 50 XP',
  'Deploymancer connected with a new ally',
  'A new quest appeared on the board',
  'Code Knight achievement unlocked',
  'XP Hunter reached 1000 XP',
];

// ─── Landing Page ─────────────────────────────────────────────────────────────

function LandingPage() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const particles = Array.from({ length: 80 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size: Math.random() * 2 + 0.5,
      color: ['#7C3AED', '#10B981', '#F59E0B'][Math.floor(Math.random() * 3)],
    }));
    let raf: number;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.4;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(animate);
    };
    animate();
    const onResize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, []);

  const handleStart = () => { setFlash(true); setTimeout(() => router.push('/register'), 400); };

  return (
    <div className="relative min-h-screen overflow-hidden bg-base">
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />
      {flash && <div className="absolute inset-0 z-50 bg-white animate-screen-flash" />}
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4">
        <motion.h1
          initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}
          className="text-center font-pixel text-2xl leading-relaxed text-purple text-glow-purple md:text-5xl md:leading-relaxed"
        >
          Your Career.<br />Your Quest.
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="mt-8 max-w-md text-center text-text-dim"
        >
          Level up your developer career. Earn XP, complete quests, unlock achievements, and build your legend.
        </motion.p>
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.8, type: 'spring' }}
          onClick={handleStart}
          className="mt-12 rounded-lg border-2 border-gold bg-gold/10 px-10 py-4 font-pixel text-sm text-gold transition hover:bg-gold hover:text-base glow-gold"
        >
          ⚔ NEW GAME
        </motion.button>
        <motion.button
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}
          onClick={() => router.push('/login')}
          className="mt-4 rounded-lg border border-purple/50 bg-purple/10 px-10 py-3 font-pixel text-xs text-purple transition hover:border-purple hover:bg-purple/20 hover:text-text"
        >
          ↩ CONTINUE QUEST
        </motion.button>
        {FAKE_CARDS.map((card, i) => (
          <div key={i} className={`pointer-events-none absolute hidden lg:block ${card.speed}`}
            style={{ top: card.top, left: card.left, right: (card as any).right, bottom: (card as any).bottom, animationDelay: `${i * 0.5}s` }}
          >
            <div className="w-48 rounded-lg border border-border bg-card/80 p-4 backdrop-blur-sm" style={{ boxShadow: `0 0 16px ${card.color}40` }}>
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 rounded-full" style={{ background: card.color }} />
                <div>
                  <p className="text-sm font-bold text-text">{card.name}</p>
                  <p className="text-xs text-text-dim">{card.class}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-pixel text-[10px] text-gold">LV {card.level}</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-base">
                  <div className="h-full rounded-full" style={{ width: '60%', background: card.color }} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 right-0 z-10 overflow-hidden border-t border-border bg-card/50 py-3">
        <div className="animate-marquee whitespace-nowrap font-pixel text-[10px] text-text-dim">
          {TICKER_EVENTS.map((e, i) => <span key={i} className="mx-8">{e}</span>)}
        </div>
      </div>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

function Dashboard() {
  const { user, profile } = useAuth();
  const supabase = createClient();
  const { emitXp } = useXpEvents();

  const [feed, setFeed] = useState<PostWithMeta[]>([]);
  const [quests, setQuests] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [suggested, setSuggested] = useState<any[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [newPost, setNewPost] = useState('');
  const [posting, setPosting] = useState(false);
  const [myReactions, setMyReactions] = useState<Record<string, {type: string; id: string}>>({});
  const [feedMediaItems, setFeedMediaItems] = useState<MediaPickerItem[]>([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [feedTab, setFeedTab] = useState<'foryou' | 'all'>('foryou');
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);

  const fetchFeed = useCallback(async (tab: 'foryou' | 'all', hashtag?: string | null) => {
    setLoadingFeed(true);
    let url = '/api/posts';
    if (hashtag)         url = `/api/posts?hashtag=${encodeURIComponent(hashtag)}`;
    else if (tab === 'foryou') url = '/api/posts?feed=true';

    const feedRes  = await fetch(url);
    const feedJson = await feedRes.json();
    const posts    = feedJson.data ?? [];
    setFeed(posts);
    setLoadingFeed(false);

    if (user && posts.length > 0) {
      const { data: reactions } = await supabase
        .from('reactions').select('id, post_id, type')
        .eq('user_id', user.id)
        .in('post_id', posts.map((p: any) => p.id));
      const map: Record<string, {type: string; id: string}> = {};
      for (const r of reactions ?? []) map[r.post_id] = { type: r.type, id: r.id };
      setMyReactions(map);
    }
  }, [user, supabase]);

  const fetchAll = useCallback(async () => {
    await fetchFeed(feedTab, activeHashtag);

    const [questsRes, lbRes] = await Promise.all([
      fetch('/api/quests'),
      fetch('/api/leaderboard?page=1&filter=all'),
    ]);

    const questsJson = await questsRes.json();
    setQuests(questsJson.data ?? []);

    const lbJson = await lbRes.json();
    setLeaderboard((lbJson.data?.rows ?? []).slice(0, 5));

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, class, level, title')
      .neq('id', user?.id ?? '')
      .limit(20);
    setSuggested((profiles ?? []).sort(() => Math.random() - 0.5).slice(0, 3));
  }, [user, fetchFeed, feedTab, activeHashtag]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // When tab or hashtag changes, re-fetch only the feed
  useEffect(() => { fetchFeed(feedTab, activeHashtag); }, [feedTab, activeHashtag]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handlePost = async () => {
    if (!newPost.trim() || posting) return;
    setPosting(true);

    const uploaded: { url: string; type: 'image' | 'video' }[] = [];
    const validItems = feedMediaItems.filter((m) => !m.error);

    for (let i = 0; i < validItems.length; i++) {
      setUploadStatus(`Uploading ${i + 1}/${validItems.length}…`);
      setFeedMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: true } : m));
      try {
        const result = await uploadToCloudinary(validItems[i].file, 'devquest/posts');
        uploaded.push({ url: result.secure_url, type: validItems[i].type });
        setFeedMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: false } : m));
      } catch {
        setFeedMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: false, error: 'Upload failed' } : m));
        setPosting(false);
        setUploadStatus('');
        return;
      }
    }

    setUploadStatus('');
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newPost.trim(), media: uploaded }),
    });
    const json = await res.json();
    if (json.data?.xp) emitXp(json.data.xp);
    setNewPost('');
    setFeedMediaItems([]);
    setPosting(false);
    await fetchFeed(feedTab, activeHashtag);
  };

  const handleReact = async (postId: string, type: string, e?: React.MouseEvent) => {
    if (!user) return;
    const existing = myReactions[postId];

    // ── Optimistic update ──────────────────────────────────
    setFeed((prev) => prev.map((p) => {
      if (p.id !== postId) return p;
      const counts = { ...(p.reaction_counts ?? {}) } as any;
      if (existing) counts[existing.type] = Math.max(0, (counts[existing.type] ?? 0) - 1);
      if (!existing || existing.type !== type) counts[type] = (counts[type] ?? 0) + 1;
      return { ...p, reaction_counts: counts };
    }));

    setMyReactions((prev) => {
      const next = { ...prev };
      if (existing?.type === type) { delete next[postId]; }
      else next[postId] = { type, id: 'optimistic' };
      return next;
    });

    // ── API calls ──────────────────────────────────────────
    if (existing) {
      await fetch(`/api/reactions?id=${existing.id}`, { method: 'DELETE' });
      if (existing.type === type) return; // just undoing
    }

    const res = await fetch('/api/reactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post_id: postId, type }),
    });
    const json = await res.json();
    if (json.data?.xp) emitXp(json.data.xp, e?.clientX, e?.clientY);
    if (json.data?.reaction) {
      setMyReactions((prev) => ({ ...prev, [postId]: { type, id: json.data.reaction.id } }));
    }
  };

  const dailyQuests = quests.filter((q) => q.type === 'daily').slice(0, 3);
  const xpForLevel = (level: number) => level <= 1 ? 0 : Math.floor(100 * Math.pow(level - 1, 1.5));
  const currentLevelXp = profile ? (profile as any).xp - xpForLevel((profile as any).level) : 0;
  const xpToNext = profile ? ((profile as any).xp_to_next_level || 100) : 100;
  const xpPercent = Math.min(100, Math.round((currentLevelXp / xpToNext) * 100));

  return (
    <div className="min-h-screen bg-base px-4 py-8">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-[280px_1fr_260px]">

        {/* ── Left: Character + Daily Quests ── */}
        <div className="flex flex-col gap-4">

          {/* Character card */}
          {profile && (
            <Link href={`/profile/${profile.username}`}>
              <motion.div
                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                className="rounded-xl border border-border bg-card p-5 transition hover:border-purple/50 glow-purple cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  {(profile as any).avatar_url ? (
                    <img src={(profile as any).avatar_url} className="h-14 w-14 rounded-full border-2 border-purple" alt="" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-purple bg-purple/20 text-xl">
                      {(profile as any).display_name?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-text">{(profile as any).display_name}</p>
                    <p className="text-xs text-text-dim">{(profile as any).title}</p>
                    {(profile as any).class && (
                      <p className="mt-1 text-xs text-purple">
                        {CLASS_ICONS[(profile as any).class as ClassType]} {(profile as any).class?.replace(/_/g, ' ')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-text-dim">
                    <span>XP</span>
                    <span className="font-pixel text-[10px] text-gold">LV {(profile as any).level}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-base">
                    <motion.div
                      initial={{ width: 0 }} animate={{ width: `${xpPercent}%` }} transition={{ duration: 1, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-purple to-green"
                    />
                  </div>
                  <p className="mt-1 text-right text-[10px] text-text-dim">
                    {currentLevelXp} / {xpToNext} XP
                  </p>
                </div>
              </motion.div>
            </Link>
          )}

          {/* Daily quests */}
          <motion.div
            initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
            className="rounded-xl border border-border bg-card p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Map className="h-4 w-4 text-gold" />
              <h2 className="font-pixel text-[11px] text-gold">DAILY QUESTS</h2>
            </div>
            {dailyQuests.length === 0 ? (
              <p className="text-xs text-text-dim">No quests loaded.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {dailyQuests.map((q) => (
                  <div key={q.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {q.completed
                          ? <CheckCircle2 className="h-3.5 w-3.5 text-green flex-shrink-0" />
                          : <Circle className="h-3.5 w-3.5 text-text-dim flex-shrink-0" />}
                        <span className={`text-xs ${q.completed ? 'text-text-dim line-through' : 'text-text'}`}>{q.title}</span>
                      </div>
                      <span className="ml-2 flex-shrink-0 rounded bg-gold/10 px-1.5 py-0.5 font-pixel text-[9px] text-gold">+{q.xp_reward}</span>
                    </div>
                    <div className="ml-5 h-1 overflow-hidden rounded-full bg-base">
                      <div
                        className="h-full rounded-full bg-purple transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round((q.progress / (q.required_count || 1)) * 100))}%` }}
                      />
                    </div>
                    <p className="ml-5 text-[10px] text-text-dim">{q.progress}/{q.required_count}</p>
                  </div>
                ))}
              </div>
            )}
            <Link href="/quests" className="mt-4 block text-center text-xs text-purple hover:underline">
              View all quests →
            </Link>
          </motion.div>
        </div>

        {/* ── Center: Feed ── */}
        <div className="flex flex-col gap-4">

          {/* Feed tabs */}
          <div className="mb-3 flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            {(['foryou', 'all'] as const).map((tab) => (
              <button key={tab} onClick={() => { setFeedTab(tab); setActiveHashtag(null); }}
                className={`flex-1 rounded-lg py-1.5 font-pixel text-[10px] transition ${feedTab === tab && !activeHashtag ? 'bg-purple text-white' : 'text-text-dim hover:text-text'}`}>
                {tab === 'foryou' ? '✦ FOR YOU' : '◈ ALL'}
              </button>
            ))}
          </div>

          {/* Active hashtag filter pill */}
          {activeHashtag && (
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-full border border-purple bg-purple/10 px-3 py-1 font-pixel text-[10px] text-purple">
                #{activeHashtag}
              </span>
              <button onClick={() => setActiveHashtag(null)} className="text-xs text-text-dim hover:text-text">
                ✕ clear
              </button>
            </div>
          )}

          {/* Post composer */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-border bg-card p-4"
          >
            <textarea
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              placeholder="What's on your mind? (+20 XP)"
              rows={3}
              maxLength={1000}
              className="w-full resize-none rounded-lg border border-border bg-base px-3 py-2 text-sm text-text placeholder-text-dim focus:border-purple focus:outline-none"
            />
            <MediaPicker items={feedMediaItems} onChange={setFeedMediaItems} disabled={posting} />
            {uploadStatus && <p className="mt-1 text-xs text-gold">{uploadStatus}</p>}
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-text-dim">{newPost.length}/1000</span>
              <button
                onClick={handlePost}
                disabled={posting || !newPost.trim()}
                className="flex items-center gap-1.5 rounded-lg border-2 border-purple bg-purple/10 px-4 py-1.5 font-pixel text-[10px] text-purple transition hover:bg-purple hover:text-white disabled:opacity-40"
              >
                {posting ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {posting ? (uploadStatus ? 'UPLOADING…' : 'POSTING…') : 'POST'}
              </button>
            </div>
          </motion.div>

          {/* Feed */}
          {loadingFeed ? (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-card" />)}
            </div>
          ) : feed.length === 0 ? (
            <p className="text-center text-sm text-text-dim">The realm is quiet. Be the first to post.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {feed.map((post, i) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="rounded-xl border border-border bg-card p-4 transition hover:border-border/80"
                >
                  <div className="flex items-start gap-3">
                    <Link href={`/profile/${post.author_username}`}>
                      {post.author_avatar_url ? (
                        <img src={post.author_avatar_url} className="h-9 w-9 rounded-full border border-border" alt="" />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-purple/20 text-xs text-purple font-bold">
                          {(post.author_display_name ?? '??').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/profile/${post.author_username}`} className="font-bold text-sm text-text hover:text-purple">
                          {post.author_display_name}
                        </Link>
                        {post.author_class && (
                          <span className="text-xs text-text-dim">
                            {CLASS_ICONS[post.author_class as ClassType]} {post.author_class.replace(/_/g, ' ')}
                          </span>
                        )}
                        <span className="ml-auto text-xs text-text-dim">
                          {new Date(post.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {post.author_is_platform && (
                        <span className="mb-1 inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/10 px-2 py-0.5 font-pixel text-[9px] text-gold">⚡ DEVQUEST</span>
                      )}
                      <p className="mt-1 text-sm text-text-dim leading-relaxed whitespace-pre-wrap">{post.content}</p>
                      <PostMediaGrid media={post.media ?? []} />
                      {(post.hashtags ?? []).length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(post.hashtags ?? []).map((tag: string) => (
                            <button key={tag} onClick={() => { setActiveHashtag(tag); setFeedTab('foryou'); }}
                              className="rounded-full border border-purple/30 bg-purple/5 px-2 py-0.5 text-[11px] text-purple hover:bg-purple/20 transition">
                              #{tag}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mt-3 flex items-center gap-3">
                        {(['flame', 'power', 'epic'] as const).map((type) => {
                          const isActive = myReactions[post.id]?.type === type;
                          return (
                            <motion.button
                              key={type}
                              whileTap={{ scale: 0.85 }}
                              onClick={(e) => handleReact(post.id, type, e)}
                              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition ${
                                isActive
                                  ? 'border-purple bg-purple/20 text-purple font-bold'
                                  : 'border-border text-text-dim hover:border-purple/50 hover:bg-purple/10 hover:text-text'
                              }`}
                            >
                              <span>{REACTION_ICONS[type]}</span>
                              <AnimatePresence mode="wait">
                                <motion.span
                                  key={post.reaction_counts?.[type] ?? 0}
                                  initial={{ opacity: 0, y: -4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 4 }}
                                  transition={{ duration: 0.12 }}
                                >
                                  {post.reaction_counts?.[type] ?? 0}
                                </motion.span>
                              </AnimatePresence>
                            </motion.button>
                          );
                        })}
                        <span className="ml-auto text-[10px] text-text-dim font-pixel">+{post.xp_earned} XP</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* ── Right: Leaderboard + Suggested ── */}
        <div className="flex flex-col gap-4">

          {/* Leaderboard top 5 */}
          <motion.div
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            className="rounded-xl border border-border bg-card p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-gold" />
              <h2 className="font-pixel text-[11px] text-gold">TOP HEROES</h2>
            </div>
            <div className="flex flex-col gap-2">
              {leaderboard.map((row, i) => (
                <Link key={row.id} href={`/profile/${row.username}`}
                  className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-card-2"
                >
                  <span className="w-5 text-center text-sm">{['👑', '🥈', '🥉'][i] ?? `#${i + 1}`}</span>
                  {row.avatar_url ? (
                    <img src={row.avatar_url} className="h-7 w-7 rounded-full" alt="" />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-purple/20 text-[10px] text-purple font-bold">
                      {row.display_name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-bold text-text">{row.display_name}</p>
                    <p className="text-[10px] text-text-dim">{row.xp.toLocaleString()} XP</p>
                  </div>
                  <span className="font-pixel text-[9px] text-gold">LV{row.level}</span>
                </Link>
              ))}
            </div>
            <Link href="/leaderboard" className="mt-3 block text-center text-xs text-purple hover:underline">
              Full leaderboard →
            </Link>
          </motion.div>

          {/* Suggested allies */}
          <motion.div
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
            className="rounded-xl border border-border bg-card p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Users className="h-4 w-4 text-green" />
              <h2 className="font-pixel text-[11px] text-green">SUGGESTED ALLIES</h2>
            </div>
            <div className="flex flex-col gap-3">
              {suggested.map((p) => (
                <div key={p.id} className="flex items-center gap-2">
                  <Link href={`/profile/${p.username}`} className="flex items-center gap-2 flex-1 min-w-0 hover:opacity-80">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} className="h-8 w-8 rounded-full border border-border" alt="" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green/20 text-[10px] text-green font-bold flex-shrink-0">
                        {p.display_name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-text">{p.display_name}</p>
                      <p className="text-[10px] text-text-dim">{p.class ? `${CLASS_ICONS[p.class as ClassType]} ${p.class.replace(/_/g, ' ')}` : p.title}</p>
                    </div>
                  </Link>
                  <Link href={`/profile/${p.username}`}
                    className="flex-shrink-0 rounded border border-green/50 px-2 py-0.5 text-[10px] text-green transition hover:bg-green hover:text-base"
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}

// ─── Page Root ────────────────────────────────────────────────────────────────

export default function Page() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base">
        <div className="font-pixel text-xs text-text-dim animate-pulse">LOADING REALM…</div>
      </div>
    );
  }

  return user ? <Dashboard /> : <LandingPage />;
}
