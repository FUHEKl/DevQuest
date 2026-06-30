import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(
  req: NextRequest,
  { params }: { params: { username: string } },
) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  const supabase = await createClient();
  const user = await getAuthenticatedUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', params.username)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json(
      { data: null, error: { message: 'Profile not found' } },
      { status: 404 },
    );
  }

  const { data: skills } = await supabase
    .from('skills')
    .select('skill_name')
    .eq('user_id', profile.id);

  const { data: postCount } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', profile.id);

  const isOwner = user?.id === profile.id;

  return NextResponse.json({
    data: {
      ...profile,
      skills: (skills ?? []).map((s) => s.skill_name),
      post_count: postCount ?? 0,
      email: isOwner ? (user?.email ?? null) : undefined,
    },
    error: null,
  });
}
