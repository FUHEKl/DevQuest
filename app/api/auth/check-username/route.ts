import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { usernameSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip, 'lookup');
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  const username = req.nextUrl.searchParams.get('username');
  if (!username) {
    return NextResponse.json(
      { data: null, error: { message: 'Username required' } },
      { status: 400 },
    );
  }

  const check = usernameSchema.safeParse(username);
  if (!check.success) {
    return NextResponse.json(
      { data: { available: false, reason: check.error.issues[0]?.message } },
      { status: 200 },
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();

  return NextResponse.json({
    data: { available: !data, reason: data ? 'Already taken' : null },
    error: null,
  });
}
