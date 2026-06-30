'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-base px-4 text-center">
      <h1 className="font-pixel text-2xl text-gold text-glow-gold md:text-4xl">QUEST FAILED</h1>
      <p className="mt-6 text-text-dim">Something went wrong on this adventure.</p>
      <button
        onClick={reset}
        className="mt-8 rounded-lg border-2 border-green px-6 py-3 font-pixel text-xs text-green transition hover:bg-green hover:text-base glow-green"
      >
        TRY AGAIN
      </button>
    </div>
  );
}
