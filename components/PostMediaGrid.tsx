'use client';

import { useState } from 'react';
import type { PostMedia } from '@/lib/types';
import { Play } from 'lucide-react';

interface Props {
  media: PostMedia[];
}

function MediaItem({ item, onClick }: { item: PostMedia; onClick?: () => void }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-lg bg-white/5 cursor-pointer" onClick={onClick}>
      {/* Skeleton shown until loaded */}
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-white/5 via-white/10 to-white/5 bg-[length:200%_100%]"
          style={{ animation: 'shimmer 1.5s infinite' }} />
      )}

      {item.type === 'image' ? (
        <img
          src={item.url}
          alt=""
          onLoad={() => setLoaded(true)}
          className={`w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          style={{ maxHeight: 320 }}
        />
      ) : (
        <div className="relative">
          <video
            src={item.url}
            className={`w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            style={{ maxHeight: 320 }}
            onLoadedData={() => setLoaded(true)}
            controls
            preload="metadata"
          />
          {!loaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="rounded-full bg-purple/30 p-3 backdrop-blur-sm">
                <Play className="h-6 w-6 text-purple" />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PostMediaGrid({ media }: Props) {
  const [lightbox, setLightbox] = useState<PostMedia | null>(null);
  if (!media || media.length === 0) return null;

  const count = media.length;

  // Layout classes based on count
  const gridClass =
    count === 1 ? 'grid-cols-1' :
    count === 2 ? 'grid-cols-2' :
    count === 3 ? 'grid-cols-2' :
    'grid-cols-2';

  return (
    <>
      <div className={`mt-3 grid gap-1.5 ${gridClass}`}>
        {media.slice(0, 4).map((item, i) => {
          const isThird = count === 3 && i === 2;
          const isOverflow = i === 3 && count > 4;
          return (
            <div key={i} className={isThird ? 'col-span-2' : ''}>
              {isOverflow ? (
                <div
                  className="relative overflow-hidden rounded-lg cursor-pointer"
                  onClick={() => setLightbox(item)}
                >
                  <img src={item.url} alt="" className="w-full object-cover opacity-40" style={{ maxHeight: 160 }} />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg">
                    <span className="font-pixel text-2xl text-white">+{count - 3}</span>
                  </div>
                </div>
              ) : (
                <MediaItem
                  item={item}
                  onClick={() => item.type === 'image' ? setLightbox(item) : undefined}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightbox && lightbox.type === 'image' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox.url} alt="" className="max-h-screen max-w-full rounded-lg object-contain" />
        </div>
      )}

      <style jsx>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </>
  );
}
