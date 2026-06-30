/**
 * Cloudinary upload utility.
 *
 * Uses signed uploads: the browser first asks our /api/upload endpoint for a
 * short-lived signature, then uploads directly to Cloudinary with that
 * signature. The API secret never leaves the server.
 */

export const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!;

export type UploadResult = {
  secure_url: string;
  public_id: string;
  resource_type: 'image' | 'video';
  format: string;
  duration?: number;
};

export async function uploadToCloudinary(
  file: File,
  folder: 'devquest/posts' | 'devquest/avatars' = 'devquest/posts',
): Promise<UploadResult> {
  const resourceType = file.type.startsWith('video/') ? 'video' : 'image';

  // 1. Get signature from our server
  const sigRes = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder, resource_type: resourceType }),
  });
  if (!sigRes.ok) throw new Error('Could not get upload signature');
  const sig = await sigRes.json();

  // 2. Build FormData for Cloudinary
  const url = `https://api.cloudinary.com/v1_1/${sig.cloud_name}/${resourceType}/upload`;
  const form = new FormData();
  form.append('file', file);

  if (sig.signed) {
    form.append('api_key',   sig.api_key);
    form.append('timestamp', String(sig.timestamp));
    form.append('signature', sig.signature);
    form.append('folder',    sig.folder);
  } else {
    // Fallback: unsigned preset (dev without API secret)
    form.append('upload_preset', sig.upload_preset);
    form.append('folder', folder);
  }

  // 3. Upload directly to Cloudinary
  const res = await fetch(url, { method: 'POST', body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message ?? 'Upload failed');
  }
  return res.json();
}

export const MAX_IMAGE_MB = 10;
export const MAX_VIDEO_MB = 100;

export function validateMediaFile(file: File): string | null {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isImage && !isVideo) return 'Only images and videos are supported.';
  const maxBytes = isVideo ? MAX_VIDEO_MB * 1024 * 1024 : MAX_IMAGE_MB * 1024 * 1024;
  if (file.size > maxBytes) return `File too large. Max ${isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB} MB.`;
  return null;
}
