import { NextRequest, NextResponse } from 'next/server';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { createReactionSchema } from '@/lib/validation';
import { rateLimit, getClientIp, makeId } from '@/lib/rate-limit';
import { processXPAction } from '@/lib/xp-engine';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl = rateLimit(makeId(ip, user?.id), 'react');
  if (!rl.allowed) return NextResponse.json({ data: null, error: { message: 'Too many requests' } }, { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } });
  if (!user) return NextResponse.json({ data: null, error: { message: 'Unauthorized' } }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createReactionSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ data: null, error: { message: parsed.error.issues[0]?.message ?? 'Invalid input' } }, { status: 400 });

    const supabase = await createClient();
    const { data: post } = await supabase.from('posts').select('user_id').eq('id', parsed.data.post_id).maybeSingle();
    if (!post) return NextResponse.json({ data: null, error: { message: 'Post not found' } }, { status: 404 });

    const { data: reaction, error } = await supabase
      .from('reactions')
      .insert({ post_id: parsed.data.post_id, user_id: user.id, type: parsed.data.type })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') return NextResponse.json({ data: null, error: { message: 'Already reacted' } }, { status: 409 });
      return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });
    }

    const xpResult = await processXPAction(user.id, 'react');
    const { count } = await supabase.from('reactions').select('id', { count: 'exact', head: true }).eq('post_id', parsed.data.post_id);
    let ownerXp = null;
    if (count === 10 && post.user_id !== user.id) ownerXp = await processXPAction(post.user_id, 'react', { skipCooldown: true });

    return NextResponse.json({ data: { reaction, xp: xpResult, ownerXp }, error: null });
  } catch (err: any) {
    return NextResponse.json({ data: null, error: { message: err.message ?? 'Server error' } }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const ip = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl = rateLimit(makeId(ip, user?.id), 'react');
  if (!rl.allowed) return NextResponse.json({ data: null, error: { message: 'Too many requests' } }, { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } });
  if (!user) return NextResponse.json({ data: null, error: { message: 'Unauthorized' } }, { status: 401 });

  const reactionId = req.nextUrl.searchParams.get('id');
  if (!reactionId) return NextResponse.json({ data: null, error: { message: 'Reaction id required' } }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.from('reactions').delete().eq('id', reactionId).eq('user_id', user.id);
  if (error) return NextResponse.json({ data: null, error: { message: error.message } }, { status: 500 });

  return NextResponse.json({ data: { success: true }, error: null });
}
