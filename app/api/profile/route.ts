import { NextRequest, NextResponse } from 'next/server';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { updateProfileSchema } from '@/lib/validation';
import { sanitizeText } from '@/lib/sanitize';
import { rateLimit, getClientIp, makeId } from '@/lib/rate-limit';

export async function PUT(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = rateLimit(ip);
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
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: { message: parsed.error.issues[0]?.message ?? 'Invalid input' } },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const update: Record<string, string | string[] | null> = {};

    if (parsed.data.display_name) update.display_name = sanitizeText(parsed.data.display_name, 50);
    if (parsed.data.country !== undefined) update.country = parsed.data.country;
    if (parsed.data.class) update.class = parsed.data.class;
    if (parsed.data.lore !== undefined) update.lore = sanitizeText(parsed.data.lore, 500);
    if (parsed.data.avatar_url !== undefined) {
      if (parsed.data.avatar_url !== null) {
        try {
          const host = new URL(parsed.data.avatar_url).hostname;
          if (host !== 'res.cloudinary.com') {
            return NextResponse.json({ data: null, error: { message: 'Invalid avatar URL host' } }, { status: 400 });
          }
        } catch {
          return NextResponse.json({ data: null, error: { message: 'Invalid avatar URL' } }, { status: 400 });
        }
      }
      update.avatar_url = parsed.data.avatar_url;
    }

    if (Object.keys(update).length > 0) {
      const { error } = await supabase.from('profiles').update(update).eq('id', user.id);
      if (error) {
        return NextResponse.json(
          { data: null, error: { message: error.message } },
          { status: 500 },
        );
      }
    }

    if (parsed.data.skills) {
      await supabase.from('skills').delete().eq('user_id', user.id);
      if (parsed.data.skills.length > 0) {
        await supabase.from('skills').insert(
          parsed.data.skills.map((s) => ({
            user_id: user.id,
            skill_name: sanitizeText(s, 40),
          })),
        );
      }
    }

    return NextResponse.json({ data: { success: true }, error: null });
  } catch (err: any) {
    return NextResponse.json(
      { data: null, error: { message: err.message ?? 'Server error' } },
      { status: 500 },
    );
  }
}
