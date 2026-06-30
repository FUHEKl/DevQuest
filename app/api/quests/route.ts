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

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { data: null, error: { message: 'Unauthorized' } },
      { status: 401 },
    );
  }

  const supabase = await createClient();

  const { data: userQuests, error } = await supabase
    .from('user_quests')
    .select('*, quests(*)')
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json(
      { data: null, error: { message: error.message } },
      { status: 500 },
    );
  }

  const quests = (userQuests ?? []).map((uq) => ({
    ...uq.quests,
    progress: uq.progress,
    completed: uq.completed,
    completed_at: uq.completed_at,
    reset_at: uq.reset_at,
    user_quest_id: uq.id,
  }));

  return NextResponse.json({ data: quests, error: null });
}
