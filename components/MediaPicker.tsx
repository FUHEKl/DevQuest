'use client';

import { useRef } from 'react';
import { ImagePlus, X, Loader2, Play } from 'lucide-react';
import { validateMediaFile } from '@/lib/cloudinary';
import type { PostMedia } from '@/lib/types';

export interface MediaPickerItem {
  file: File;
  preview: string;
  type: 'image' | 'video';
  uploading?: boolean;
  error?: string;
}

interface Props {
  items: MediaPickerItem[];
  onChange: (items: MediaPickerItem[]) => void;
  maxFiles?: number;
  disabled?: boolean;
}

export function MediaPicker({ items, onChange, maxFiles = 10, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const remaining = maxFiles - items.length;
    const toAdd = files.slice(0, remaining).map((file): MediaPickerItem => {
      const err = validateMediaFile(file);
      return {
        file,
        preview: URL.createObjectURL(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
        error: err ?? undefined,
      };
    });
    onChange([...items, ...toAdd]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const remove = (i: number) => {
    const next = [...items];
    URL.revokeObjectURL(next[i].preview);
    next.splice(i, 1);
    onChange(next);
  };

  return (
    <div>
      {items.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {items.map((item, i) => (
            <div key={i} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-white/5">
              {item.type === 'image'
                ? <img src={item.preview} alt="" className="h-full w-full object-cover" />
                : (
                  <div className="flex h-full w-full items-center justify-center bg-black/40">
                    <Play className="h-6 w-6 text-purple" />
                  </div>
                )
              }
              {item.uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                </div>
              )}
              {item.error && (
                <div className="absolute inset-0 flex items-center justify-center bg-red-900/70 p-1">
                  <p className="text-center text-[9px] text-white">{item.error}</p>
                </div>
              )}
              {!item.uploading && (
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white hover:bg-black"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {items.length < maxFiles && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="mt-2 flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-text-dim hover:border-purple hover:text-purple transition disabled:opacity-40"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          {items.length > 0 ? `Add more (${items.length}/${maxFiles})` : 'Add photos/videos'}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={handlePick}
      />
    </div>
  );
}
