'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { COUNTRIES } from '@/lib/countries';
import type { ClassType } from '@/lib/types';
import { Search, X, Plus } from 'lucide-react';

const CLASSES: { id: ClassType; name: string; icon: string; desc: string }[] = [
  { id: 'frontend_knight',    name: 'Frontend Engineer',    icon: '⚔️', desc: 'Builds interfaces and user experiences' },
  { id: 'backend_wizard',     name: 'Backend Engineer',     icon: '🧙', desc: 'Designs APIs, databases, and server logic' },
  { id: 'fullstack_sorcerer', name: 'Full Stack Engineer',  icon: '🌀', desc: 'Covers both frontend and backend development' },
  { id: 'devops_paladin',     name: 'DevOps Engineer',      icon: '🛡️', desc: 'Manages infrastructure, CI/CD, and reliability' },
  { id: 'design_enchanter',   name: 'Product Designer',     icon: '🎨', desc: 'Crafts visual design and product experience' },
  { id: 'data_oracle',        name: 'Data Engineer / Analyst', icon: '📊', desc: 'Works with data pipelines, ML, and analytics' },
];

const ALL_SKILLS = [
  'React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Nuxt', 'TypeScript', 'JavaScript',
  'Node.js', 'Python', 'Go', 'Rust', 'Java', 'C#', 'C++', 'Ruby', 'PHP', 'Swift', 'Kotlin',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'GraphQL', 'REST APIs',
  'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'CI/CD',
  'Figma', 'UI Design', 'UX Research', 'Tailwind CSS', 'CSS', 'HTML',
  'Machine Learning', 'Data Science', 'Pandas', 'TensorFlow', 'PyTorch',
  'React Native', 'Flutter', 'iOS', 'Android', 'Testing', 'Cybersecurity',
];

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{ available: boolean; reason: string | null } | null>({ available: true, reason: null });
  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassType | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState('');
  const [lore, setLore] = useState('');
  const [honeypot, setHoneypot] = useState(''); // invisible bot trap

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const countryRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const filteredCountries = COUNTRIES.filter((c) =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setShowCountryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Debounced username check
  useEffect(() => {
    if (!username || username.length < 3) {
      setUsernameStatus({ available: true, reason: null });
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const res = await fetch(`/api/auth/check-username?username=${encodeURIComponent(username)}`);
      const json = await res.json();
      if (json.data) setUsernameStatus(json.data);
    }, 500);
    return () => clearTimeout(debounceRef.current);
  }, [username]);

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : prev.length < 8 ? [...prev, skill] : prev,
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed || skills.includes(trimmed) || skills.length >= 8) return;
    setSkills((prev) => [...prev, trimmed]);
    setCustomSkill('');
  };

  const canProceed = () => {
    if (step === 0) return email && password.length >= 6 && username.length >= 3 && displayName && !!usernameStatus?.available;
    if (step === 1) return true; // class is optional
    if (step === 2) return true;
    if (step === 3) return true;
    return false;
  };

  const handleSubmit = async () => {
    // Honeypot: real users never fill this hidden field — bots do
    if (honeypot) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email, password, username, display_name: displayName,
          country: country || undefined, class: selectedClass, lore, skills,
          _hp: honeypot,
        }),
      });
      const json = await res.json();
      if (json.error) {
        setError(json.error.message);
        setLoading(false);
        return;
      }

      // Try to sign in — may fail if email confirmation is required
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        if (signInError.message.toLowerCase().includes('email') && signInError.message.toLowerCase().includes('confirm')) {
          setEmailVerificationPending(true);
          setLoading(false);
          return;
        }
        setError(signInError.message);
        setLoading(false);
        return;
      }

      setRevealed(true);
      setTimeout(() => router.push(`/profile/${username}`), 3000);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  // ── Email verification screen ──────────────────────────────────────────────
  if (emailVerificationPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base px-4">
        <motion.div
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple/20 text-3xl">📬</div>
          <h2 className="font-pixel text-base text-purple">Check Your Inbox</h2>
          <p className="mt-3 text-sm text-text-dim">
            We sent a verification link to <span className="text-text font-semibold">{email}</span>.
            Click the link to activate your account, then come back and log in.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="mt-6 w-full rounded-lg border-2 border-purple bg-purple/10 px-4 py-3 font-pixel text-xs text-purple transition hover:bg-purple hover:text-white"
          >
            GO TO LOGIN
          </button>
          <p className="mt-3 text-xs text-text-dim">
            Didn't receive it? Check your spam folder or{' '}
            <button onClick={() => setEmailVerificationPending(false)} className="text-purple hover:underline">
              try again
            </button>.
          </p>
        </motion.div>
      </div>
    );
  }

  // ── Success screen ─────────────────────────────────────────────────────────
  if (revealed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base px-4">
        <motion.div
          initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 100 }}
          className="w-full max-w-md rounded-lg border-2 border-purple bg-card p-8 text-center glow-purple"
        >
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-purple/20 text-3xl">
            {CLASSES.find((c) => c.id === selectedClass)?.icon ?? '🧑‍💻'}
          </div>
          <h2 className="font-pixel text-lg text-text">{displayName}</h2>
          <p className="mt-1 text-sm text-text-dim">{CLASSES.find((c) => c.id === selectedClass)?.name ?? 'Developer'}</p>
          <div className="mt-6">
            <div className="mb-1 flex justify-between text-xs text-text-dim">
              <span>XP</span><span>0 / 100</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full border border-border bg-base">
              <motion.div
                initial={{ width: 0 }} animate={{ width: '10%' }} transition={{ duration: 1, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-purple to-gold"
                style={{ boxShadow: '0 0 8px rgba(245, 158, 11, 0.6)' }}
              />
            </div>
          </div>
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}
            className="mt-6 font-pixel text-sm text-gold text-glow-gold"
          >
            Your journey begins.
          </motion.p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="font-pixel text-lg text-purple text-glow-purple">CREATE ACCOUNT</h1>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`h-2 w-8 rounded-full transition ${i <= step ? 'bg-purple' : 'bg-border'}`} />
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-400">{error}</div>
        )}

        <AnimatePresence mode="wait">

          {/* ── Step 0: Basic Info ── */}
          {step === 0 && (
            <motion.div key="step0" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} className="space-y-4">
              {/* Honeypot — hidden from real users, bots fill it automatically */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                autoComplete="off"
                tabIndex={-1}
                aria-hidden="true"
                style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
              />
              <div>
                <label className="mb-1 block text-sm text-text-dim">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded border border-border bg-card px-3 py-2 text-text focus:border-purple focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-text-dim">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded border border-border bg-card px-3 py-2 text-text focus:border-purple focus:outline-none" />
                {password && password.length < 6 && (
                  <p className="mt-1 text-xs text-red-400">At least 6 characters required</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm text-text-dim">Display Name</label>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50}
                  className="w-full rounded border border-border bg-card px-3 py-2 text-text focus:border-purple focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-text-dim">Username</label>
                <input value={username} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} maxLength={20}
                  className="w-full rounded border border-border bg-card px-3 py-2 text-text focus:border-purple focus:outline-none" />
                {username.length >= 3 && (
                  <p className={`mt-1 text-xs ${usernameStatus?.available ? 'text-green' : 'text-red-400'}`}>
                    {usernameStatus?.available ? '✓ Available' : usernameStatus?.reason ?? 'Username taken'}
                  </p>
                )}
              </div>
              {/* Country with search */}
              <div ref={countryRef} className="relative">
                <label className="mb-1 block text-sm text-text-dim">Country <span className="text-text-dim/60">(optional)</span></label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-dim" />
                  <input
                    value={country ? country : countrySearch}
                    onChange={(e) => { setCountrySearch(e.target.value); setCountry(''); setShowCountryDropdown(true); }}
                    onFocus={() => setShowCountryDropdown(true)}
                    placeholder="Search country..."
                    className="w-full rounded border border-border bg-card py-2 pl-9 pr-8 text-text focus:border-purple focus:outline-none"
                  />
                  {(country || countrySearch) && (
                    <button onClick={() => { setCountry(''); setCountrySearch(''); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-dim hover:text-text">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {showCountryDropdown && filteredCountries.length > 0 && !country && (
                  <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
                    {filteredCountries.map((c) => (
                      <button key={c} onMouseDown={() => { setCountry(c); setCountrySearch(''); setShowCountryDropdown(false); }}
                        className="block w-full px-3 py-2 text-left text-sm text-text hover:bg-purple/10 hover:text-purple"
                      >{c}</button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ── Step 1: Role / Class ── */}
          {step === 1 && (
            <motion.div key="step1" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
              <p className="mb-4 text-sm text-text-dim">Select the role that best describes your expertise. You can skip this if none apply.</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {CLASSES.map((c) => (
                  <button key={c.id} onClick={() => setSelectedClass(selectedClass === c.id ? null : c.id)}
                    className={`group relative overflow-hidden rounded-lg border-2 p-4 text-left transition-all hover:-translate-y-1 ${
                      selectedClass === c.id ? 'border-purple glow-purple bg-purple/10' : 'border-border bg-card hover:border-purple/50'
                    }`}
                  >
                    <div className="text-3xl">{c.icon}</div>
                    <p className="mt-2 font-bold text-text">{c.name}</p>
                    <p className="mt-1 text-xs text-text-dim">{c.desc}</p>
                    {selectedClass === c.id && (
                      <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-purple/20 to-transparent" />
                    )}
                  </button>
                ))}
              </div>
              {selectedClass && (
                <p className="mt-4 text-center text-xs text-text-dim">
                  Selected: <span className="text-purple">{CLASSES.find(c => c.id === selectedClass)?.name}</span> —{' '}
                  <button onClick={() => setSelectedClass(null)} className="text-text-dim hover:text-text underline">clear</button>
                </p>
              )}
            </motion.div>
          )}

          {/* ── Step 2: Skills ── */}
          {step === 2 && (
            <motion.div key="step2" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
              <p className="mb-4 text-sm text-text-dim">
                Select up to 8 skills. Can't find yours?{' '}
                <span className="text-purple">Add it below.</span>
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                {ALL_SKILLS.map((skill) => {
                  const active = skills.includes(skill);
                  return (
                    <button key={skill} onClick={() => toggleSkill(skill)}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${
                        active ? 'border-green bg-green/10 text-green glow-green' : 'border-border bg-card text-text-dim hover:border-green/50'
                      }`}
                    >{skill}</button>
                  );
                })}
              </div>
              {/* Custom skill input */}
              <div className="flex gap-2 mt-4">
                <input
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCustomSkill()}
                  placeholder="Add a custom skill..."
                  maxLength={30}
                  className="flex-1 rounded border border-border bg-card px-3 py-2 text-sm text-text focus:border-green focus:outline-none"
                />
                <button onClick={addCustomSkill} disabled={!customSkill.trim() || skills.length >= 8}
                  className="flex items-center gap-1 rounded border border-green/50 bg-green/10 px-3 py-2 text-sm text-green transition hover:bg-green hover:text-base disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
              <p className="mt-2 text-xs text-text-dim">{skills.length}/8 selected</p>
              {skills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <span key={s} className="flex items-center gap-1 rounded-full border border-green/30 bg-green/10 px-2 py-0.5 text-xs text-green">
                      {s}
                      <button onClick={() => setSkills(prev => prev.filter(x => x !== s))} className="hover:text-red-400"><X className="h-2.5 w-2.5" /></button>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Step 3: Bio ── */}
          {step === 3 && (
            <motion.div key="step3" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
              <label className="mb-1 block text-sm text-text-dim">Bio <span className="text-text-dim/60">(optional)</span></label>
              <textarea
                value={lore}
                onChange={(e) => setLore(e.target.value.slice(0, 500))}
                placeholder="Tell the community about yourself — what you build, what you're learning, what drives you."
                rows={6}
                className="w-full rounded border border-border bg-card px-3 py-2 text-text focus:border-purple focus:outline-none"
              />
              <p className="mt-1 text-right text-xs text-text-dim">{lore.length}/500</p>
            </motion.div>
          )}

        </AnimatePresence>

        <div className="mt-8 flex justify-between">
          {step > 0 ? (
            <button onClick={() => setStep(step - 1)} className="rounded border border-border px-6 py-2 text-sm text-text-dim transition hover:bg-card">Back</button>
          ) : <div />}
          {step < 3 ? (
            <button
              onClick={() => canProceed() && setStep(step + 1)}
              disabled={!canProceed()}
              className="rounded-lg border-2 border-purple bg-purple/10 px-6 py-2 font-pixel text-xs text-purple transition hover:bg-purple hover:text-white disabled:opacity-40"
            >
              {step === 1 && !selectedClass ? 'SKIP' : 'NEXT'}
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="rounded-lg border-2 border-gold bg-gold/10 px-6 py-2 font-pixel text-xs text-gold transition hover:bg-gold hover:text-base disabled:opacity-50 glow-gold"
            >
              {loading ? 'CREATING...' : 'JOIN DEVQUEST'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
