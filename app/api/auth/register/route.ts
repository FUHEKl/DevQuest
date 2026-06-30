import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { registerSchema } from '@/lib/validation';
import { sanitizeText } from '@/lib/sanitize';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { xpToNext, titleForLevel } from '@/lib/xp-engine';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip, 'register');
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
    );
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: { message: parsed.error.issues[0]?.message ?? 'Invalid input' } },
        { status: 400 },
      );
    }

    const { email, password, username, display_name, country, class: cls, lore, skills } = parsed.data;

    const supabase = await createClient();
    const adminSupabase = createAdminClient();

    // Check username uniqueness
    const { data: existing } = await adminSupabase
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (existing) {
      return NextResponse.json(
        { data: null, error: { message: 'Username already taken' } },
        { status: 409 },
      );
    }

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });
    if (authError || !authData.user) {
      return NextResponse.json(
        { data: null, error: { message: authError?.message ?? 'Signup failed' } },
        { status: 400 },
      );
    }

    const userId = authData.user.id;
    const cleanLore = sanitizeText(lore ?? '', 500);
    const cleanName = sanitizeText(display_name, 50);

    // Create profile
    const { error: profileError } = await adminSupabase.from('profiles').insert({
      id: userId,
      username,
      display_name: cleanName,
      country: country ?? null,
      class: cls,
      lore: cleanLore,
      level: 1,
      xp: 0,
      xp_to_next_level: xpToNext(1),
      title: titleForLevel(1),
    });
    if (profileError) {
      return NextResponse.json(
        { data: null, error: { message: profileError.message } },
        { status: 500 },
      );
    }

    // Insert skills
    if (skills.length > 0) {
      await adminSupabase.from('skills').insert(
        skills.map((s) => ({ user_id: userId, skill_name: sanitizeText(s, 40) })),
      );
    }

    // Initialize user_quests for all quests
    const { data: allQuests } = await adminSupabase.from('quests').select('id');
    if (allQuests && allQuests.length > 0) {
      await adminSupabase.from('user_quests').insert(
        allQuests.map((q) => ({
          user_id: userId,
          quest_id: q.id,
          progress: 0,
          completed: false,
        })),
      );
    }

    return NextResponse.json({ data: { userId, username }, error: null });
  } catch (err: any) {
    return NextResponse.json(
      { data: null, error: { message: err.message ?? 'Server error' } },
      { status: 500 },
    );
  }
}
