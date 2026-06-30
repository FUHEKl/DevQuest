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

  const { data: achievements, error } = await supabase.from('achievements').select('*');
  if (error) {
    return NextResponse.json(
      { data: null, error: { message: error.message } },
      { status: 500 },
    );
  }

  const unlockedIds = new Set<string>();
  if (user) {
    const { data: unlocked } = await supabase
      .from('user_achievements')
      .select('achievement_id, unlocked_at')
      .eq('user_id', user.id);
    for (const u of unlocked ?? []) {
      unlockedIds.add((u as any).achievement_id);
    }
  }

  const result = (achievements ?? []).map((a) => ({
    ...(a as any),
    unlocked: unlockedIds.has((a as any).id),
  }));

  return NextResponse.json({ data: result, error: null });
}
