import { useState } from 'react';

interface Props {
  sessionCode: string;
}

export function CheckInPage({ sessionCode }: Props) {
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setStatus('loading');
    try {
      const res = await fetch('/api/checkin/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionCode, name: name.trim() }),
      });
      if (!res.ok) throw new Error('Failed to check in');
      setStatus('done');
    } catch {
      setErrorMsg('Could not check in. Try again.');
      setStatus('error');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        {/* Brand */}
        <div className="flex flex-col items-center gap-2">
          <img src="/logo.png" alt="DinkDeck" className="h-16 w-16 object-contain" />
          <span className="font-display font-black text-2xl tracking-tight text-slate-900">
            DinkDeck <span className="font-bold text-slate-400">Queue</span>
          </span>
          <span className="text-sm text-slate-500">Player Check-In</span>
        </div>

        {status === 'done' ? (
          <div className="w-full bg-green-50 border border-green-200 rounded-2xl p-6 flex flex-col items-center gap-3 text-center">
            <span className="text-3xl">✅</span>
            <p className="font-semibold text-green-800 text-lg">You're checked in!</p>
            <p className="text-sm text-green-600">
              The organizer will add you to the queue shortly. You can close this page.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-slate-700" htmlFor="name">
                Your Name
              </label>
              <input
                id="name"
                type="text"
                autoFocus
                autoComplete="name"
                className="border border-slate-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => { setName(e.target.value); setStatus('idle'); }}
                disabled={status === 'loading'}
              />
            </div>

            {status === 'error' && (
              <p className="text-sm text-red-500">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={!name.trim() || status === 'loading'}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl text-base transition-colors"
            >
              {status === 'loading' ? 'Checking in…' : 'Check In'}
            </button>
          </form>
        )}

        <p className="text-xs text-slate-400 text-center">
          Session · {sessionCode}
        </p>
      </div>
    </div>
  );
}
