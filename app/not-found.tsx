import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-base px-4 text-center">
      <h1 className="font-pixel text-4xl text-purple text-glow-purple md:text-6xl">404</h1>
      <p className="mt-6 text-lg text-text-dim">This quest path does not exist.</p>
      <Link
        href="/"
        className="mt-8 rounded-lg border-2 border-purple px-6 py-3 font-pixel text-xs text-purple transition hover:bg-purple hover:text-white glow-purple"
      >
        RETURN HOME
      </Link>
    </div>
  );
}
