import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';

export function Header() {
  const settings = useSessionStore((s) => s.settings);
  const sessionCode = useSessionStore((s) => s.sessionCode);
  const [showCloud, setShowCloud] = useState(false);
  const [loadCode, setLoadCode] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    setLoading(true);
    setStatus(null);
    try {
      const raw = localStorage.getItem('dinkdeck-session');
      const state = raw ? JSON.parse(raw).state : null;
      if (!state) throw new Error('No session data found');
      const res = await fetch('/api/session/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionCode, state }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Save failed (${res.status})`);
      }
      setStatus(`Saved! Code: ${sessionCode}`);
    } catch (e: unknown) {
      setStatus('Error: ' + (e instanceof Error ? e.message : 'unknown'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLoad() {
    const code = loadCode.trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/session/load?code=${encodeURIComponent(code)}`);
      if (res.status === 404) throw new Error('Session not found — check the code');
      if (!res.ok) throw new Error('Load failed');
      const { state } = await res.json();
      const existing = localStorage.getItem('dinkdeck-session');
      const parsed = existing ? JSON.parse(existing) : {};
      parsed.state = state;
      parsed.version = 2;
      localStorage.setItem('dinkdeck-session', JSON.stringify(parsed));
      setStatus('Loaded! Reloading…');
      setTimeout(() => window.location.reload(), 800);
    } catch (e: unknown) {
      setStatus('Error: ' + (e instanceof Error ? e.message : 'unknown'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col items-center text-center gap-1 flex-1">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="DinkDeck" className="h-10 w-10 object-contain" />
              <span className="font-display font-black text-2xl leading-tight tracking-tight text-slate-900 dark:text-white">
                DinkDeck
              </span>
            </div>
            {settings.clubName && (
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-tight">
                {settings.clubName}
              </span>
            )}
            {settings.sessionName && (
              <span className="text-xs text-slate-400 dark:text-slate-500 leading-tight">
                {settings.sessionName}
              </span>
            )}
          </div>
          <button
            onClick={() => { setShowCloud(true); setStatus(null); }}
            className="ml-2 p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
            title="Save / Load session to cloud"
          >
            ☁
          </button>
        </div>
      </header>

      {showCloud && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-sm p-6 flex flex-col gap-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cloud Sync</h2>

            <div className="flex flex-col gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <strong>Save</strong> your current session to the cloud so you can continue on another device.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-500">Your session code: <strong className="font-mono">{sessionCode}</strong></p>
              <button
                onClick={handleSave}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Saving…' : '☁ Save to Cloud'}
              </button>
            </div>

            <hr className="border-slate-200 dark:border-slate-700" />

            <div className="flex flex-col gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <strong>Load</strong> a session from the cloud using the code from your other device.
              </p>
              <input
                type="text"
                value={loadCode}
                onChange={(e) => setLoadCode(e.target.value.toUpperCase())}
                placeholder="Enter session code"
                maxLength={12}
                className="w-full border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-center font-mono text-lg tracking-widest bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase"
              />
              <button
                onClick={handleLoad}
                disabled={loading || loadCode.trim().length < 3}
                className="w-full py-2.5 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Loading…' : '⬇ Load from Cloud'}
              </button>
            </div>

            {status && (
              <p className={`text-sm text-center font-medium ${status.startsWith('Error') ? 'text-red-500' : 'text-green-600'}`}>
                {status}
              </p>
            )}

            <button
              onClick={() => setShowCloud(false)}
              className="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-center"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
