/**
 * POST /api/upload
 * Returns a signed Cloudinary upload signature so the browser can upload
 * directly to Cloudinary without ever exposing the API secret client-side.
 * 
 * Flow:
 *   1. Browser calls this endpoint → gets { signature, timestamp, api_key, cloud_name, folder }
 *   2. Browser POSTs directly to Cloudinary with those params + the file
 *   3. Cloudinary validates the signature server-side before accepting the file
 *
 * This means even if someone knows your cloud_name, they cannot upload to your
 * account without a valid signature from this server.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createHash, createHmac } from 'crypto';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { rateLimit, getClientIp, makeId } from '@/lib/rate-limit';

const CLOUD_NAME  = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!;
const API_KEY     = process.env.CLOUDINARY_API_KEY!;
const API_SECRET  = process.env.CLOUDINARY_API_SECRET!;

const ALLOWED_FOLDERS = ['devquest/posts', 'devquest/avatars'];
const ALLOWED_TYPES   = ['image', 'video'];

export async function POST(req: NextRequest) {
  const ip   = getClientIp(req);
  const user = await getAuthenticatedUser();
  const rl   = rateLimit(makeId(ip, user?.id), { max: 30, windowMs: 60 * 60_000 });
  if (!rl.allowed) return NextResponse.json({ error: 'Too many upload requests' }, { status: 429 });
  if (!user)       return NextResponse.json({ error: 'Unauthorized' },             { status: 401 });

  const { folder = 'devquest/posts', resource_type = 'image' } = await req.json().catch(() => ({}));

  if (!ALLOWED_FOLDERS.includes(folder))
    return NextResponse.json({ error: 'Invalid folder' }, { status: 400 });
  if (!ALLOWED_TYPES.includes(resource_type))
    return NextResponse.json({ error: 'Invalid resource type' }, { status: 400 });

  if (!API_SECRET) {
    // Fallback: return unsigned preset (dev mode, no secret configured)
    return NextResponse.json({
      signed: false,
      cloud_name: CLOUD_NAME,
      upload_preset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET,
    });
  }

  const timestamp = Math.round(Date.now() / 1000);
  // Params that must match what the browser sends to Cloudinary
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = createHmac('sha256', API_SECRET)
    .update(paramsToSign)
    .digest('hex');

  return NextResponse.json({
    signed: true,
    signature,
    timestamp,
    api_key: API_KEY,
    cloud_name: CLOUD_NAME,
    folder,
    resource_type,
  });
}
