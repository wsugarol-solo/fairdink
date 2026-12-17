import { useSessionStore } from '../store/useSessionStore';

export function Header() {
  const settings = useSessionStore((s) => s.settings);

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm px-4 py-3">
      <div className="flex flex-col items-center text-center gap-1">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="DinkDeck" className="h-10 w-10 object-contain" />
          <span className="font-display font-black text-2xl leading-tight tracking-tight text-slate-900 dark:text-white">
            DinkDeck <span className="font-bold text-slate-400 dark:text-slate-500">Queue</span>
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
    </header>
  );
}
