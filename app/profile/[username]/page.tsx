'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/providers/AuthProvider';
import { useXpEvents } from '@/components/xp/XpEventProvider';
import { XpBar } from '@/components/xp/XpBar';
import type { Profile, PostWithMeta, Achievement, ClassType, ReactionType } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';
import { Flame, Zap, Trophy, Send, Trash2, Loader2, Camera } from 'lucide-react';
import { uploadToCloudinary, validateMediaFile } from '@/lib/cloudinary';
import { MediaPicker, type MediaPickerItem } from '@/components/MediaPicker';
import { PostMediaGrid } from '@/components/PostMediaGrid';

const CLASS_ICONS: Record<ClassType, string> = {
  frontend_knight: '⚔️', backend_wizard: '🧙', fullstack_sorcerer: '🌀',
  devops_paladin: '🛡️', design_enchanter: '🎨', data_oracle: '📊',
};

const getFlag = (country: string) => {
  const flags: Record<string, string> = {
    USA: '🇺🇸', Canada: '🇨🇦', 'United Kingdom': '🇬🇧', UK: '🇬🇧', Germany: '🇩🇪',
    France: '🇫🇷', Japan: '🇯🇵', Brazil: '🇧🇷', India: '🇮🇳', Australia: '🇦🇺',
    Netherlands: '🇳🇱', Spain: '🇪🇸', Italy: '🇮🇹', Sweden: '🇸🇪', Singapore: '🇸🇬',
    Tunisia: '🇹🇳', Morocco: '🇲🇦', Egypt: '🇪🇬', Turkey: '🇹🇷', Poland: '🇵🇱',
    Ukraine: '🇺🇦', Russia: '🇷🇺', China: '🇨🇳', 'South Korea': '🇰🇷', Taiwan: '🇹🇼',
    Philippines: '🇵🇭', Vietnam: '🇻🇳', Thailand: '🇹🇭', Malaysia: '🇲🇾',
    'New Zealand': '🇳🇿', 'South Africa': '🇿🇦', Nigeria: '🇳🇬', Other: '🌍',
  };
  return flags[country] ?? '🌍';
};

const REACTION_ICONS = {
  flame: <Flame className="h-4 w-4" />,
  power: <Zap className="h-4 w-4" />,
  epic: <Trophy className="h-4 w-4" />,
};

export default function ProfilePage() {
  const params = useParams();
  const username = params.username as string;
  const { user } = useAuth();
  const { emitXp } = useXpEvents();
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile & { skills: string[]; post_count: number } | null>(null);
  const [posts, setPosts] = useState<PostWithMeta[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [quests, setQuests] = useState<any[]>([]);
  const [myReactions, setMyReactions] = useState<Record<string, { type: ReactionType; id: string }>>({});
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [newPost, setNewPost] = useState('');
  const [posting, setPosting] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [mediaItems, setMediaItems] = useState<MediaPickerItem[]>([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [profileRes, postsRes, achRes] = await Promise.all([
      fetch(`/api/profile/${username}`),
      fetch(`/api/posts?username=${username}`),
      fetch('/api/achievements'),
    ]);

    const profileJson = await profileRes.json();
    if (profileJson.error) { setNotFound(true); setLoading(false); return; }
    setProfile(profileJson.data);

    const postsJson = await postsRes.json();
    const fetchedPosts: PostWithMeta[] = postsJson.data ?? [];
    setPosts(fetchedPosts);

    if (user && fetchedPosts.length > 0) {
      const { data: reactions } = await supabase
        .from('reactions').select('id, post_id, type')
        .eq('user_id', user.id)
        .in('post_id', fetchedPosts.map((p) => p.id));
      const map: Record<string, { type: ReactionType; id: string }> = {};
      for (const r of reactions ?? []) map[r.post_id] = { type: r.type, id: r.id };
      setMyReactions(map);
    }

    const achJson = await achRes.json();
    setAchievements(achJson.data ?? []);

    if (user?.id === profileJson.data.id) {
      const questsRes = await fetch('/api/quests');
      setQuests((await questsRes.json()).data ?? []);
    }

    if (user && user.id !== profileJson.data.id) {
      const { data: conn } = await supabase
        .from('connections').select('id')
        .eq('follower_id', user.id).eq('following_id', profileJson.data.id).maybeSingle();
      setIsFollowing(!!conn);
    }
    setLoading(false);
  }, [username, user, supabase]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.type.startsWith('video/')) return;
    setUploadingAvatar(true);
    try {
      const result = await uploadToCloudinary(file, 'devquest/avatars');
      await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar_url: result.secure_url }),
      });
      setProfile((prev) => prev ? { ...prev, avatar_url: result.secure_url } : prev);
    } catch { /* silently fail */ }
    finally { setUploadingAvatar(false); if (avatarInputRef.current) avatarInputRef.current.value = ''; }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.trim() || posting) return;
    setPosting(true);

    // Upload all media files
    const uploaded: { url: string; type: 'image' | 'video' }[] = [];
    const validItems = mediaItems.filter((m) => !m.error);

    for (let i = 0; i < validItems.length; i++) {
      setUploadStatus(`Uploading ${i + 1}/${validItems.length}…`);
      setMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: true } : m));
      try {
        const result = await uploadToCloudinary(validItems[i].file, 'devquest/posts');
        uploaded.push({ url: result.secure_url, type: validItems[i].type });
        setMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: false } : m));
      } catch {
        setMediaItems((prev) => prev.map((m, idx) => idx === i ? { ...m, uploading: false, error: 'Upload failed' } : m));
        setPosting(false);
        setUploadStatus('');
        return;
      }
    }

    setUploadStatus('');
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newPost, media: uploaded }),
    });
    const json = await res.json();
    if (json.data) {
      setNewPost('');
      setMediaItems([]);
      emitXp(json.data.xp);
      fetchData();
    }
    setPosting(false);
  };

  const handleDeletePost = async (id: string) => {
    await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleReact = async (postId: string, type: ReactionType, e: React.MouseEvent) => {
    if (!user) return;
    const existing = myReactions[postId];
    setPosts((prev) => prev.map((p) => {
      if (p.id !== postId) return p;
      const counts = { ...(p.reaction_counts ?? {}) };
      if (existing) counts[existing.type] = Math.max(0, (counts[existing.type] ?? 0) - 1);
      if (!existing || existing.type !== type) counts[type] = (counts[type] ?? 0) + 1;
      return { ...p, reaction_counts: counts };
    }));
    setMyReactions((prev) => {
      const next = { ...prev };
      if (existing?.type === type) delete next[postId];
      else next[postId] = { type, id: 'optimistic' };
      return next;
    });
    if (existing) {
      await fetch(`/api/reactions?id=${existing.id}`, { method: 'DELETE' });
      if (existing.type === type) return;
    }
    const res = await fetch('/api/reactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post_id: postId, type }),
    });
    const json = await res.json();
    if (json.data?.xp) emitXp(json.data.xp, e.clientX, e.clientY);
    if (json.data?.reaction) setMyReactions((prev) => ({ ...prev, [postId]: { type, id: json.data.reaction.id } }));
  };

  const handleFollow = async () => {
    if (!profile) return;
    if (isFollowing) {
      await fetch(`/api/connections?following_id=${profile.id}`, { method: 'DELETE' });
      setIsFollowing(false);
    } else {
      const res = await fetch('/api/connections', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ following_id: profile.id }),
      });
      const json = await res.json();
      if (json.data) emitXp(json.data.xp);
      setIsFollowing(true);
    }
    fetchData();
  };

  if (loading) return <div className="min-h-screen bg-base p-4"><div className="mx-auto h-64 max-w-6xl animate-pulse rounded-lg bg-card" /></div>;
  if (notFound) return <div className="flex min-h-screen flex-col items-center justify-center bg-base"><h1 className="font-pixel text-2xl text-purple text-glow-purple">404</h1><p className="mt-4 text-text-dim">Hero not found.</p></div>;
  if (!profile) return null;

  const isOwn = user?.id === profile.id;
  const stats = [
    { label: 'STR', value: profile.stat_str, color: 'bg-red-500' },
    { label: 'INT', value: profile.stat_int, color: 'bg-blue-500' },
    { label: 'CHA', value: profile.stat_cha, color: 'bg-pink-500' },
    { label: 'WIS', value: profile.stat_wis, color: 'bg-green-500' },
  ];

  return (
    <div className="min-h-screen bg-base px-4 py-6">
      <div className="mx-auto max-w-6xl grid grid-cols-1 gap-6 md:grid-cols-3">

        {/* Left: Character Card */}
        <div className="md:col-span-1">
          <div className="rounded-lg border border-border bg-card p-6">
            <div className="flex flex-col items-center">
              <div className="relative group">
                {profile.avatar_url
                  ? <img src={profile.avatar_url} alt={profile.display_name} className="h-24 w-24 rounded-full border-2 border-purple object-cover" />
                  : <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-purple bg-purple/20 font-pixel text-2xl text-purple">{profile.display_name.slice(0, 2).toUpperCase()}</div>
                }
                {isOwn && (
                  <>
                    <button onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}
                      className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity">
                      {uploadingAvatar ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <Camera className="h-6 w-6 text-white" />}
                    </button>
                    <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  </>
                )}
              </div>
              <h2 className="mt-3 text-lg font-bold text-text">{profile.display_name}</h2>
              <p className="text-sm text-text-dim">@{profile.username}</p>
              {profile.class && (
                <div className="mt-2 flex items-center gap-1.5 rounded-full border border-purple/50 bg-purple/10 px-3 py-1 text-xs text-purple">
                  <span>{CLASS_ICONS[profile.class]}</span>
                  <span className="capitalize">{profile.class.replace('_', ' ')}</span>
                </div>
              )}
              <div className="mt-3 rounded-lg border-2 border-gold bg-gold/10 px-4 py-1.5">
                <span className="font-pixel text-sm text-gold text-glow-gold">LV {profile.level}</span>
              </div>
              <p className="mt-2 text-sm font-bold text-purple">{profile.title}</p>
            </div>
            <div className="mt-4">
              <XpBar current={profile.xp - Math.floor(100 * Math.pow(profile.level - 1, 1.5))} max={profile.xp_to_next_level} />
            </div>
            {profile.country && <p className="mt-3 text-center text-sm text-text-dim">{getFlag(profile.country)} {profile.country}</p>}
            <p className="mt-1 text-center text-xs text-text-dim">Joined: {new Date(profile.created_at).toLocaleDateString()}</p>
            <div className="mt-4 flex justify-around border-t border-border pt-4">
              <div className="text-center"><p className="text-lg font-bold text-text">{profile.allies_count}</p><p className="text-xs text-text-dim">Allies</p></div>
              <div className="text-center"><p className="text-lg font-bold text-text">{profile.following_count}</p><p className="text-xs text-text-dim">Following</p></div>
            </div>
            {profile.lore && (
              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-1 text-xs font-bold text-gold">BIO</p>
                <p className="text-sm text-text-dim">{profile.lore}</p>
              </div>
            )}
            {profile.skills.length > 0 && (
              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-xs font-bold text-green">SKILLS</p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((s) => <span key={s} className="rounded-full border border-green/30 bg-green/10 px-2 py-0.5 text-xs text-green">{s}</span>)}
                </div>
              </div>
            )}
            {!isOwn && user && (
              <button onClick={handleFollow}
                className={`mt-4 w-full rounded-lg border-2 py-2 text-sm font-bold transition ${isFollowing ? 'border-border text-text-dim' : 'border-green bg-green/10 text-green hover:bg-green hover:text-base'}`}>
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>
        </div>

        {/* Center: Posts */}
        <div className="md:col-span-1">
          {isOwn && (
            <form onSubmit={handlePost} className="mb-4 rounded-lg border border-border bg-card p-4">
              <textarea value={newPost} onChange={(e) => setNewPost(e.target.value.slice(0, 1000))}
                placeholder="Share an update, project, or insight..."
                rows={3} className="w-full resize-none rounded border border-border bg-base px-3 py-2 text-text focus:border-purple focus:outline-none" />
              <MediaPicker items={mediaItems} onChange={setMediaItems} disabled={posting} />
              {uploadStatus && <p className="mt-1 text-xs text-gold">{uploadStatus}</p>}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-text-dim">{newPost.length}/1000</span>
                <button type="submit" disabled={posting || !newPost.trim()}
                  className="flex items-center gap-1.5 rounded-lg border-2 border-purple bg-purple/10 px-4 py-1.5 text-sm text-purple transition hover:bg-purple hover:text-white disabled:opacity-50">
                  {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {posting ? (uploadStatus ? 'Uploading…' : 'Posting…') : 'Post'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {posts.length === 0
              ? <div className="rounded-lg border border-border bg-card p-8 text-center text-text-dim">No posts yet.</div>
              : posts.map((post) => (
                <div key={post.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-center gap-2">
                    {post.author_avatar_url
                      ? <img src={post.author_avatar_url} className="h-8 w-8 rounded-full object-cover" alt="" />
                      : <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple/20 text-xs text-purple">{(post.author_display_name ?? profile.display_name).slice(0, 2).toUpperCase()}</div>
                    }
                    <div>
                      <p className="text-sm font-bold text-text">{post.author_display_name ?? profile.display_name}</p>
                      <p className="text-xs text-text-dim">{new Date(post.created_at).toLocaleString()}</p>
                    </div>
                    {isOwn && (
                      <button onClick={() => handleDeletePost(post.id)} className="ml-auto text-text-dim hover:text-red-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 text-sm text-text">{post.content}</p>
                  <PostMediaGrid media={post.media ?? []} />
                  {post.xp_earned > 0 && <p className="mt-1 text-xs text-gold">+{post.xp_earned} XP</p>}
                  <div className="mt-3 flex gap-2">
                    {(['flame', 'power', 'epic'] as ReactionType[]).map((type) => {
                      const count = post.reaction_counts?.[type] ?? 0;
                      const isActive = myReactions[post.id]?.type === type;
                      return (
                        <motion.button key={type} whileTap={{ scale: 0.85 }} onClick={(e) => handleReact(post.id, type, e)}
                          className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition ${isActive ? 'border-purple bg-purple/20 text-purple font-bold' : 'border-border text-text-dim hover:border-purple hover:text-purple'}`}>
                          <AnimatePresence mode="wait">
                            <motion.span key={count} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.15 }} className="flex items-center gap-1">
                              {REACTION_ICONS[type]} {count}
                            </motion.span>
                          </AnimatePresence>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))
            }
          </div>
        </div>

        {/* Right: Stats */}
        <div className="md:col-span-1">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-3 font-pixel text-xs text-purple">STATS</h3>
            <div className="space-y-3">
              {stats.map((s) => (
                <div key={s.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-pixel text-text-dim">{s.label}</span>
                    <span className="text-text">{s.value}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full border border-border bg-base">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, s.value * 2)}%` }} transition={{ duration: 0.6 }}
                      className={`h-full ${s.color}`} style={{ boxShadow: '0 0 6px currentColor' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-border bg-card p-4">
            <h3 className="mb-3 font-pixel text-xs text-gold">ACHIEVEMENTS</h3>
            <div className="grid grid-cols-4 gap-2">
              {achievements.length === 0
                ? <p className="col-span-4 text-center text-xs text-text-dim">No achievements yet</p>
                : achievements.map((a) => (
                  <div key={a.id} title={`${a.title} — ${a.description}`}
                    className={`flex aspect-square items-center justify-center rounded-lg border text-xl ${a.unlocked ? 'border-gold bg-gold/10 glow-gold' : 'border-border bg-base opacity-30'}`}>
                    {a.unlocked ? ({ scroll: '📜', megaphone: '📢', flame: '🔥', users: '👥', network: '🌐', shield: '🛡️', sword: '⚔️', crown: '👑', zap: '⚡', feather: '🪶' }[a.icon] ?? '🏆') : '?'}
                  </div>
                ))
              }
            </div>
          </div>
          {isOwn && quests.filter((q) => !q.completed).length > 0 && (
            <div className="mt-4 rounded-lg border border-border bg-card p-4">
              <h3 className="mb-3 font-pixel text-xs text-green">ACTIVE QUESTS</h3>
              <div className="space-y-3">
                {quests.filter((q) => !q.completed).slice(0, 5).map((q) => (
                  <div key={q.user_quest_id}>
                    <div className="flex justify-between text-xs">
                      <span className="text-text">{q.title}</span>
                      <span className="text-gold">+{q.xp_reward} XP</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-base">
                      <div className="h-full rounded-full bg-green" style={{ width: `${Math.min(100, (q.progress / q.required_count) * 100)}%` }} />
                    </div>
                    <p className="mt-0.5 text-xs text-text-dim">{q.progress}/{q.required_count}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
