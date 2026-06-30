'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { Swords, Trophy, Map, LogOut, User as UserIcon, Flame } from 'lucide-react';

export function NavHeader() {
  const { user, profile, signOut, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  // Hide on register and login; show on / only if logged out
  if (pathname === '/register' || pathname === '/login') return null;
  if (pathname === '/' && !user && !loading) return null;

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-base/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <Swords className="h-6 w-6 text-purple" />
          <span className="font-pixel text-sm text-text">DevQuest</span>
        </Link>

        <nav className="flex items-center gap-1 md:gap-4">
          {user && (
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded px-3 py-2 text-sm transition hover:bg-card ${
                pathname === '/' ? 'text-purple' : 'text-text-dim'
              }`}
            >
              <Flame className="h-4 w-4" />
              <span className="hidden md:inline">Realm</span>
            </Link>
          )}
          {profile && (
            <Link
              href={`/profile/${profile.username}`}
              className={`flex items-center gap-1.5 rounded px-3 py-2 text-sm transition hover:bg-card ${
                pathname.startsWith('/profile') ? 'text-purple' : 'text-text-dim'
              }`}
            >
              <UserIcon className="h-4 w-4" />
              <span className="hidden md:inline">Profile</span>
            </Link>
          )}
          <Link
            href="/quests"
            className={`flex items-center gap-1.5 rounded px-3 py-2 text-sm transition hover:bg-card ${
              pathname === '/quests' ? 'text-purple' : 'text-text-dim'
            }`}
          >
            <Map className="h-4 w-4" />
            <span className="hidden md:inline">Quests</span>
          </Link>
          <Link
            href="/leaderboard"
            className={`flex items-center gap-1.5 rounded px-3 py-2 text-sm transition hover:bg-card ${
              pathname === '/leaderboard' ? 'text-purple' : 'text-text-dim'
            }`}
          >
            <Trophy className="h-4 w-4" />
            <span className="hidden md:inline">Leaderboard</span>
          </Link>

          {!loading && user ? (
            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded px-3 py-2 text-sm text-text-dim transition hover:bg-card hover:text-text"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          ) : (
            !loading && (
              <Link
                href="/login"
                className="rounded-lg border-2 border-purple px-4 py-2 text-sm font-bold text-purple transition hover:bg-purple hover:text-white"
              >
                Login
              </Link>
            )
          )}
        </nav>
      </div>
    </header>
  );
}
