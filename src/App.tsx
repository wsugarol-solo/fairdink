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
  const meetEnded = useSessionStore((s) => s.meetEnded);
  const [tab, setTab] = useState<Tab>('courts');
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {isOffline && (
        <div className="bg-amber-500 text-white text-center text-sm py-1.5 px-4 font-medium">
          Offline — queue continues to work. Changes will sync when reconnected.
        </div>
      )}
      <Header />

      <nav className="sticky top-[53px] z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex gap-0 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors duration-150 ${tab === t.key ? 'border-blue-600 dark:border-lime-400 text-blue-600 dark:text-lime-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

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
