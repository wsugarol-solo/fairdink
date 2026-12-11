import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';

export function Header() {
  const darkMode = useSessionStore((s) => s.darkMode);
  const toggleDarkMode = useSessionStore((s) => s.toggleDarkMode);
  const settings = useSessionStore((s) => s.settings);
  const endMeet = useSessionStore((s) => s.endMeet);
  const sessionCode = useSessionStore((s) => s.sessionCode);

  const [confirmEnd, setConfirmEnd] = useState(false);

  const checkInUrl = `${window.location.origin}/checkin/${sessionCode}`;
  const liveViewUrl = `${window.location.origin}/live/${sessionCode}`;

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm px-4 py-3 flex items-center gap-3">

      {/* Logo — tall, covers all three text lines */}
      <img src="/logo.png" alt="FairDink" className="h-14 w-14 object-contain shrink-0" />

      {/* Brand text block */}
      <div className="flex flex-col justify-center mr-auto">
        <span className="font-display font-black text-xl leading-tight tracking-tight text-slate-900 dark:text-white">
          FairDink <span className="font-bold text-slate-400 dark:text-slate-500">Queue</span>
        </span>
        {settings.clubName && (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 leading-tight">
            {settings.clubName}
          </span>
        )}
        {settings.sessionName && (
          <span className="text-xs text-slate-400 dark:text-slate-500 leading-tight">
            {settings.sessionName}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Game Mode button */}
        <button
          className="hidden sm:inline-flex items-center text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 transition-colors"
          title="Game Mode"
        >
          {settings.rotationMode === 'KOTC' ? 'King of Court' : 'Social Mix'}
        </button>

        {/* Online Check-in button */}
        <button
          className="hidden sm:inline-flex items-center text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 transition-colors"
          onClick={() => window.open(checkInUrl, '_blank')}
          title="Open Online Check-in"
        >
          Online Check-in
        </button>

        {/* Live View button */}
        <button
          className="hidden sm:inline-flex items-center text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800 transition-colors"
          onClick={() => window.open(liveViewUrl, '_blank')}
          title="Open Live View"
        >
          Live View
        </button>

        {/* END button */}
        {confirmEnd ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400">End meet?</span>
            <button
              className="text-xs px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
              onClick={() => { endMeet(); setConfirmEnd(false); }}
            >
              Yes
            </button>
            <button
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold transition-colors"
              onClick={() => setConfirmEnd(false)}
            >
              No
            </button>
          </div>
        ) : (
          <button
            className="text-xs px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 font-semibold border border-red-200 dark:border-red-800 transition-colors"
            onClick={() => setConfirmEnd(true)}
          >
            END
          </button>
        )}

        <button
          className="w-9 h-9 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors text-base"
          onClick={toggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {darkMode ? '☀️' : '🌙'}
        </button>
      </div>

    </header>
  );
}
