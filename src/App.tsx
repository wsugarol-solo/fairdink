import { useState, useEffect } from 'react';
import { useSessionStore } from './store/useSessionStore';
import { Header } from './components/Header';
import { CourtsView } from './components/CourtsView';
import { PaymentTab } from './components/PaymentTab';
import { StandingsTab } from './components/StandingsTab';
import { SettingsTab } from './components/SettingsTab';
import { FinalStandingsView } from './components/FinalStandingsView';
import { ToastBanner } from './components/ToastBanner';
import { CheckInPage } from './components/CheckInPage';
import { LiveView } from './components/LiveView';

type Tab = 'courts' | 'payment' | 'standings' | 'settings';

// Detect /checkin/:code URL
const pathMatch = window.location.pathname.match(/^\/checkin\/([A-Z0-9]{4,8})$/i);
const checkInCode = pathMatch ? pathMatch[1].toUpperCase() : null;

// Detect /live/:code URL
const liveMatch = window.location.pathname.match(/^\/live\/([A-Z0-9]{4,8})$/i);
const liveCode = liveMatch ? liveMatch[1].toUpperCase() : null;

export default function App() {
  const darkMode = useSessionStore((s) => s.darkMode);
  const toggleDarkMode = useSessionStore((s) => s.toggleDarkMode);
  const endMeet = useSessionStore((s) => s.endMeet);
  const meetEnded = useSessionStore((s) => s.meetEnded);
  const sessionCode = useSessionStore((s) => s.sessionCode);
  const [tab, setTab] = useState<Tab>('courts');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const checkInUrl = `${window.location.origin}/checkin/${sessionCode}`;
  const liveViewUrl = `${window.location.origin}/live/${sessionCode}`;
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  useEffect(() => {
    if (checkInCode) return;
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Check-in page (player-facing)
  if (checkInCode) {
    return <CheckInPage sessionCode={checkInCode} />;
  }

  // Live view (display screen)
  if (liveCode) {
    return <LiveView />;
  }

  if (meetEnded) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <FinalStandingsView />
        <ToastBanner />
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'courts', label: 'Courts' },
    { key: 'payment', label: 'Payment' },
    { key: 'standings', label: 'Standings' },
    { key: 'settings', label: 'Settings' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      {isOffline && (
        <div className="bg-amber-500 text-white text-center text-sm py-1.5 px-4 font-medium">
          Offline — queue continues to work. Changes will sync when reconnected.
        </div>
      )}
      <Header />

      <div className="sticky top-[86px] z-25 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center justify-center gap-2">
        <button
          className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 transition-colors"
          onClick={() => window.open(checkInUrl, '_blank')}
        >
          <span>✅</span><span>CHECK-IN</span>
        </button>
        <button
          className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800 transition-colors"
          onClick={() => window.open(liveViewUrl, '_blank')}
        >
          <span>📺</span><span>LIVE</span>
        </button>
        <button
          className="text-xs px-2 py-1 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 font-semibold border border-red-200 dark:border-red-800 transition-colors"
          onClick={() => setConfirmEnd((v) => !v)}
        >
          END
        </button>
        <button
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors text-sm"
          onClick={toggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {darkMode ? '☀️' : '🌙'}
        </button>
      </div>

      <nav className="sticky top-[122px] z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2 flex items-center gap-0 overflow-x-hidden">
        <div className="flex items-center overflow-x-auto scrollbar-none shrink min-w-0">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`px-3 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors duration-150 ${tab === t.key ? 'border-blue-600 dark:border-lime-400 text-blue-600 dark:text-lime-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
        </div>
      </nav>

      {confirmEnd && (
        <div className="bg-red-50 dark:bg-red-900/30 border-b border-red-200 dark:border-red-800 px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-red-700 dark:text-red-300">End this meet? This cannot be undone.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              className="text-sm px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors"
              onClick={() => { endMeet(); setConfirmEnd(false); }}
            >
              Yes, End
            </button>
            <button
              className="text-sm px-4 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700 transition-colors"
              onClick={() => setConfirmEnd(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <main>
        {tab === 'courts' && <CourtsView />}
        {tab === 'payment' && <PaymentTab />}
        {tab === 'standings' && <StandingsTab />}
        {tab === 'settings' && <SettingsTab />}
      </main>

      <ToastBanner />
    </div>
  );
}
