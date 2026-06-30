import { NextRequest, NextResponse } from 'next/server';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { createPostSchema } from '@/lib/validation';
import { sanitizeText } from '@/lib/sanitize';
import { rateLimit, getClientIp, makeId } from '@/lib/rate-limit';
import { processXPAction } from '@/lib/xp-engine';

const ALLOWED_MEDIA_HOST = 'res.cloudinary.com';

function validateMediaUrls(media: { url: string; type: string }[]): string | null {
  for (const item of media) {
    try {
      const host = new URL(item.url).hostname;
      if (host !== ALLOWED_MEDIA_HOST) return `Invalid media host: ${host}`;
    } catch { return 'Invalid media URL'; }
  }
  return null;
}

/** Extract #hashtags from post content automatically */
function extractHashtags(content: string): string[] {
  const matches = content.match(/#([a-zA-Z][a-zA-Z0-9_]{0,39})/g) ?? [];
  return [...new Set(matches.map((h) => h.slice(1).toLowerCase()))].slice(0, 10);
}

function mapPost(p: any) {
  return {
    id: p.id,
    content: p.content,
    media: p.media ?? [],
    hashtags: p.hashtags ?? [],
    xp_earned: p.xp_earned,
    created_at: p.created_at,
    user_id: p.user_id,
    author_username: p.profiles?.username,
    author_display_name: p.profiles?.display_name,
    author_avatar_url: p.profiles?.avatar_url,
    author_class: p.profiles?.class,
    author_is_platform: p.profiles?.is_platform ?? false,
    reaction_counts: (p.reactions ?? []).reduce((acc: any, r: any) => {
      acc[r.type] = (acc[r.type] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip, 'general');
  if (!rl.allowed) return NextResponse.json({ data: null, error: { message: 'Too many requests' } }, { status: 429 });

  const username  = req.nextUrl.searchParams.get('username');
  const hashtag   = req.nextUrl.searchParams.get('hashtag');
  const feedMode  = req.nextUrl.searchParams.get('feed') === 'true';
  const supabase  = await createClient();

  const SELECT = `
    id, content, media, hashtags, xp_earned, created_at, user_id,
    profiles!inner(username, display_name, avatar_url, class, is_platform),
    reactions(type)
  `;

  // ── Profile view: posts by one user ──────────────────────────────────────
  if (username) {
    const { data, error } = await supabase
      .from('posts')
      .select(SELECT)
      .eq('profiles.username', username)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });
    return NextResponse.json({ data: (data ?? []).map(mapPost), error: null });
  }

  // ── Hashtag filter ────────────────────────────────────────────────────────
  if (hashtag) {
    const { data, error } = await supabase
      .from('posts')
      .select(SELECT)
      .contains('hashtags', [hashtag.toLowerCase()])
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });
    return NextResponse.json({ data: (data ?? []).map(mapPost), error: null });
  }

  // ── Personalised feed algorithm ───────────────────────────────────────────
  if (feedMode) {
    const authUser = await getAuthenticatedUser();

    if (authUser) {
      // Get user's skills + who they follow
      const [skillsRes, followingRes] = await Promise.all([
        supabase.from('skills').select('skill_name').eq('user_id', authUser.id),
        supabase.from('connections').select('following_id').eq('follower_id', authUser.id),
      ]);

      const userSkills   = (skillsRes.data ?? []).map((s) => s.skill_name.toLowerCase());
      const followingIds = (followingRes.data ?? []).map((c) => c.following_id);

      // Fetch all recent posts (we rank client-side for flexibility)
      const { data: allPosts, error } = await supabase
        .from('posts')
        .select(SELECT)
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });

      const mapped = (allPosts ?? []).map(mapPost);

      // Score each post
      const scored = mapped.map((p) => {
        let score = 0;
        // Platform posts always rank high
        if (p.author_is_platform) score += 100;
        // Followed users
        if (followingIds.includes(p.user_id)) score += 50;
        // Hashtag / skill overlap
        const overlap = (p.hashtags ?? []).filter((h: string) =>
          userSkills.some((s) => s.includes(h) || h.includes(s))
        ).length;
        score += overlap * 20;
        // Recency bonus: decay by hour
        const ageHours = (Date.now() - new Date(p.created_at).getTime()) / 3_600_000;
        score += Math.max(0, 10 - ageHours * 0.5);
        return { post: p, score };
      });

      const sorted = scored
        .sort((a, b) => b.score - a.score)
        .map((s) => s.post)
        .slice(0, 50);

      return NextResponse.json({ data: sorted, error: null });
    }
  }

  // ── Default: all posts, chronological ────────────────────────────────────
  const { data, error } = await supabase
    .from('posts')
    .select(SELECT)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });
  return NextResponse.json({ data: (data ?? []).map(mapPost), error: null });
}

export async function POST(req: NextRequest) {
  const ip   = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl   = rateLimit(makeId(ip, user?.id), 'post');
  if (!rl.allowed) return NextResponse.json({ data: null, error: { message: 'Too many posts. Please slow down.' } }, { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } });
  if (!user) return NextResponse.json({ data: null, error: { message: 'Unauthorized' } }, { status: 401 });

  try {
    const body   = await req.json();
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ data: null, error: { message: parsed.error.issues[0]?.message ?? 'Invalid input' } }, { status: 400 });

    const media = parsed.data.media ?? [];
    const mediaErr = validateMediaUrls(media);
    if (mediaErr) return NextResponse.json({ data: null, error: { message: mediaErr } }, { status: 400 });

    const content  = sanitizeText(parsed.data.content, 1000);
    // Auto-extract hashtags from content; allow explicit override
    const hashtags = parsed.data.hashtags ?? extractHashtags(content);

    const supabase = await createClient();
    const { data: post, error } = await supabase
      .from('posts')
      .insert({ user_id: user.id, content, media, hashtags, xp_earned: 20 })
      .select('*')
      .single();
    if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });

    const xpResult = await processXPAction(user.id, 'post');
    return NextResponse.json({ data: { post, xp: xpResult }, error: null });
  } catch (err: any) {
    return NextResponse.json({ data: null, error: { message: err.message ?? 'Server error' } }, { status: 500 });
  }
}
