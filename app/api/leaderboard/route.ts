import { NextRequest, NextResponse } from 'next/server';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip, 'general');
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  const supabase = await createClient();
  const user = await getAuthenticatedUser();

  const page = parseInt(req.nextUrl.searchParams.get('page') ?? '1');
  const filter = req.nextUrl.searchParams.get('filter') ?? 'all';
  const perPage = 20;
  const offset = (page - 1) * perPage;

  let query = supabase
    .from('profiles')
    .select('id, username, display_name, country, class, level, xp, title, avatar_url', { count: 'exact' })
    .order('xp', { ascending: false })
    .range(offset, offset + perPage - 1);

  if (filter === 'class' && user) {
    const { data: myProfile } = await supabase
      .from('profiles')
      .select('class')
      .eq('id', user.id)
      .maybeSingle();
    if (myProfile?.class) {
      query = query.eq('class', myProfile.class);
    }
  } else if (filter === 'country' && user) {
    const { data: myProfile } = await supabase
      .from('profiles')
      .select('country')
      .eq('id', user.id)
      .maybeSingle();
    if (myProfile?.country) {
      query = query.eq('country', myProfile.country);
    }
  }

  const { data: profiles, count, error } = await query;

  if (error) {
    return NextResponse.json(
      { data: null, error: { message: error.message } },
      { status: 500 },
    );
  }

  // Get current user's rank if authenticated
  let myRank: number | null = null;
  let myRow: any = null;
  if (user) {
    const { data: myProfile } = await supabase
      .from('profiles')
      .select('id, username, display_name, country, class, level, xp, title, avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    if (myProfile) {
      const { count: higherCount } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .gt('xp', myProfile.xp);
      myRank = (higherCount ?? 0) + 1;
      myRow = { ...myProfile, rank: myRank, isMe: true };
    }
  }

  const ranked = (profiles ?? []).map((p, i) => ({
    ...p,
    rank: offset + i + 1,
    isMe: user?.id === p.id,
  }));

  return NextResponse.json({
    data: {
      rows: ranked,
      myRow: myRow && !ranked.some((r) => r.isMe) ? myRow : null,
      total: count ?? 0,
      page,
      perPage,
      totalPages: Math.ceil((count ?? 0) / perPage),
    },
    error: null,
  });
}
