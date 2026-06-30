'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('username')
      .eq('email', email)
      .maybeSingle();

    router.push(profile?.username ? `/profile/${profile.username}` : '/quests');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-8">
        <h1 className="mb-6 text-center font-pixel text-xl text-purple text-glow-purple">LOGIN</h1>

        {error && (
          <div className="mb-4 rounded border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-text-dim">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded border border-border bg-base px-3 py-2 text-text focus:border-purple focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-text-dim">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded border border-border bg-base px-3 py-2 text-text focus:border-purple focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg border-2 border-purple bg-purple/10 py-3 font-pixel text-xs text-purple transition hover:bg-purple hover:text-white disabled:opacity-50"
          >
            {loading ? 'ENTERING...' : 'ENTER THE REALM'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-text-dim">
          No account?{' '}
          <Link href="/register" className="text-purple hover:underline">
            Begin your quest
          </Link>
        </p>
      </div>
    </div>
  );
}
