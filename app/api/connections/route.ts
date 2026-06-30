import { NextRequest, NextResponse } from 'next/server';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { createConnectionSchema } from '@/lib/validation';
import { rateLimit, getClientIp, makeId } from '@/lib/rate-limit';
import { processXPAction } from '@/lib/xp-engine';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl = rateLimit(makeId(ip, user?.id), 'connect');
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { data: null, error: { message: 'Unauthorized' } },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const parsed = createConnectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: { message: parsed.error.issues[0]?.message ?? 'Invalid input' } },
        { status: 400 },
      );
    }

    if (parsed.data.following_id === user.id) {
      return NextResponse.json(
        { data: null, error: { message: 'Cannot follow yourself' } },
        { status: 400 },
      );
    }

    const supabase = await createClient();

    const { data: conn, error } = await supabase
      .from('connections')
      .insert({
        follower_id: user.id,
        following_id: parsed.data.following_id,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { data: null, error: { message: 'Already following' } },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { data: null, error: { message: error.message } },
        { status: 500 },
      );
    }

    // Update counts manually
    const { count: followingCount } = await supabase
      .from('connections')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', user.id);
    await supabase.from('profiles').update({ following_count: followingCount ?? 0 }).eq('id', user.id);

    const { count: alliesCount } = await supabase
      .from('connections')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', parsed.data.following_id);
    await supabase.from('profiles').update({ allies_count: alliesCount ?? 0 }).eq('id', parsed.data.following_id);

    const xpResult = await processXPAction(user.id, 'connect');

    return NextResponse.json({ data: { connection: conn, xp: xpResult }, error: null });
  } catch (err: any) {
    return NextResponse.json(
      { data: null, error: { message: err.message ?? 'Server error' } },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const ip = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl = rateLimit(makeId(ip, user?.id), 'connect');
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { data: null, error: { message: 'Unauthorized' } },
      { status: 401 },
    );
  }

  const followingId = req.nextUrl.searchParams.get('following_id');
  if (!followingId) {
    return NextResponse.json(
      { data: null, error: { message: 'following_id required' } },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('connections')
    .delete()
    .eq('follower_id', user.id)
    .eq('following_id', followingId);

  if (error) {
    return NextResponse.json(
      { data: null, error: { message: error.message } },
      { status: 500 },
    );
  }

  // Update counts
  const { count: followingCount } = await supabase
    .from('connections')
    .select('id', { count: 'exact', head: true })
    .eq('follower_id', user.id);
  await supabase.from('profiles').update({ following_count: followingCount ?? 0 }).eq('id', user.id);

  const { count: alliesCount } = await supabase
    .from('connections')
    .select('id', { count: 'exact', head: true })
    .eq('following_id', followingId);
  await supabase.from('profiles').update({ allies_count: alliesCount ?? 0 }).eq('id', followingId);

  return NextResponse.json({ data: { success: true }, error: null });
}
