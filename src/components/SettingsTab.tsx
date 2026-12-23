import { useState } from 'react';
import type { RotationMode, RatingMode } from '../types';
import { useSessionStore } from '../store/useSessionStore';

export function SettingsTab() {
  const settings = useSessionStore((s) => s.settings);
  const updateSettings = useSessionStore((s) => s.updateSettings);
  const courts = useSessionStore((s) => s.courts);
  const players = useSessionStore((s) => s.players);
  const toggleRatingsHidden = useSessionStore((s) => s.toggleRatingsHidden);
  const startBlank = useSessionStore((s) => s.startBlank);
  const endMeet = useSessionStore((s) => s.endMeet);
  const importReclubLink = useSessionStore((s) => s.importReclubLink);
  const sessionCode = useSessionStore((s) => s.sessionCode);
  const pendingCheckIns = useSessionStore((s) => s.pendingCheckIns);

  const [reclubUrl, setReclubUrl] = useState('');
  const [reclubMode, setReclubMode] = useState<'add' | 'replace'>('add');
  const [reclubStatus, setReclubStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [reclubLoading, setReclubLoading] = useState(false);

  async function handleReclubImport() {
    if (!reclubUrl.trim()) return;
    setReclubLoading(true);
    setReclubStatus(null);
    try {
      const result = await importReclubLink(reclubUrl.trim(), reclubMode);
      setReclubStatus({ ok: true, msg: `Imported ${result.count} player(s).${result.clubName ? ` Club: ${result.clubName}.` : ''}` });
      setReclubUrl('');
    } catch (err) {
      setReclubStatus({ ok: false, msg: err instanceof Error ? err.message : 'Import failed.' });
    } finally {
      setReclubLoading(false);
    }
  }

  const activePlaying = players.filter((p) => p.status === 'playing');

  return (
    <div className="p-4 flex flex-col gap-6 max-w-xl">
      {/* Session info */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Session Info</h2>
        <label className="flex flex-col gap-1 text-sm dark:text-gray-200">
          Club Name
          <input className="border dark:border-gray-600 rounded px-3 py-1 bg-transparent dark:text-white" value={settings.clubName} onChange={(e) => updateSettings({ clubName: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm dark:text-gray-200">
          Session Title
          <input className="border dark:border-gray-600 rounded px-3 py-1 bg-transparent dark:text-white" value={settings.sessionName} onChange={(e) => updateSettings({ sessionName: e.target.value })} />
        </label>
      </section>

      {/* Online Check-In */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Online Check-In</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400">Share this link so players can check in from their own device. Approve them in the Courts tab.</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
            <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400 tracking-widest">{sessionCode}</span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 flex-1 truncate">{window.location.origin}/checkin/{sessionCode}</span>
            <button
              onClick={() => navigator.clipboard.writeText(`${window.location.origin}/checkin/${sessionCode}`)}
              className="text-xs px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold transition-colors shrink-0"
            >
              Copy
            </button>
          </div>
          {pendingCheckIns.length > 0 && (
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              {pendingCheckIns.length} player{pendingCheckIns.length > 1 ? 's' : ''} waiting to be approved in Courts tab
            </p>
          )}
        </div>
      </section>

      {/* Courts */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Courts</h2>
        <div className="flex items-center gap-3">
          <button className="px-3 py-1 bg-gray-100 dark:bg-gray-700 rounded text-sm" onClick={() => updateSettings({ courtCount: courts.length - 1 })} disabled={courts.length <= 1}>− Remove Court</button>
          <span className="font-mono dark:text-white">{courts.length}</span>
          <button className="px-3 py-1 bg-gray-100 dark:bg-gray-700 rounded text-sm" onClick={() => updateSettings({ courtCount: courts.length + 1 })} disabled={courts.length >= 8}>+ Add Court</button>
        </div>
      </section>

      {/* Rotation */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Game Mode</h2>
        <div className="flex gap-2">
          {(['SOCIAL_MIX', 'KOTC'] as RotationMode[]).map((m) => (
            <button key={m} className={`px-3 py-1 rounded text-sm font-semibold border ${settings.rotationMode === m ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400'}`} onClick={() => updateSettings({ rotationMode: m })}>
              {m === 'SOCIAL_MIX' ? 'Social Mix' : 'King of the Court'}
            </button>
          ))}
        </div>
        {settings.rotationMode === 'KOTC' && (
          <label className="flex items-center gap-2 text-sm dark:text-gray-200">
            Max Consecutive Games:
            <input type="number" min={1} max={10} className="w-16 border dark:border-gray-600 rounded px-2 py-1 bg-transparent dark:text-white" value={settings.maxConsecutiveGames} onChange={(e) => updateSettings({ maxConsecutiveGames: parseInt(e.target.value) || 2 })} />
          </label>
        )}
        <label className="flex items-center gap-2 text-sm dark:text-gray-200 cursor-pointer pt-1 border-t border-gray-100 dark:border-gray-700">
          <input
            type="checkbox"
            checked={settings.scoringMatch}
            onChange={(e) => updateSettings({ scoringMatch: e.target.checked })}
          />
          Scoring Match (enter scores instead of Win/Lose)
        </label>
        <div className="flex items-center gap-3 pt-1 border-t border-gray-100 dark:border-gray-700">
          <label className="text-sm dark:text-gray-200 flex-1">Game Duration (minutes)</label>
          <input
            type="number"
            min={1}
            max={60}
            className="w-20 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-sm dark:bg-gray-700 dark:text-white text-right"
            value={settings.gameDuration}
            onChange={(e) => updateSettings({ gameDuration: Math.max(1, parseInt(e.target.value) || 15) })}
          />
        </div>
      </section>

      {/* Ratings */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Ratings</h2>
        <div className="flex gap-2 flex-wrap">
          {(['OFF', 'SCALE_1_5', 'DUPR'] as RatingMode[]).map((m) => (
            <button key={m} className={`px-3 py-1 rounded text-sm font-semibold border ${settings.ratingMode === m ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400'}`} onClick={() => updateSettings({ ratingMode: m })}>
              {m === 'OFF' ? 'OFF' : m === 'SCALE_1_5' ? '1–5 Scale' : 'DUPR'}
            </button>
          ))}
        </div>
        {settings.ratingMode !== 'OFF' && (
          <div className="flex gap-3 items-center">
            <label className="flex items-center gap-2 text-sm dark:text-gray-200 cursor-pointer">
              <input type="checkbox" checked={settings.skillBalancing} onChange={(e) => updateSettings({ skillBalancing: e.target.checked })} />
              Skill Balancing
            </label>
            <button className="text-sm text-blue-600 dark:text-blue-400 hover:underline" onClick={toggleRatingsHidden}>
              {settings.ratingsHidden ? 'Ratings Hidden' : 'Ratings Shown'}
            </button>
          </div>
        )}
      </section>

      {/* Fees */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Open-Play Fees</h2>
        <label className="flex flex-col gap-1 text-sm dark:text-gray-200">
          {settings.splitFee ? 'Total Fee (split among checked-in players)' : 'Session Fee (per player)'}
          <div className="flex rounded border border-gray-300 dark:border-gray-600 overflow-hidden w-40">
            <input
              className="w-14 px-2 py-1 text-center bg-gray-50 dark:bg-gray-700 dark:text-white border-r border-gray-300 dark:border-gray-600 focus:outline-none text-sm"
              value={settings.currencySymbol}
              onChange={(e) => updateSettings({ currencySymbol: e.target.value })}
              placeholder="₱"
            />
            <input
              type="number"
              className="flex-1 px-2 py-1 bg-transparent dark:text-white focus:outline-none text-sm"
              value={settings.sessionFee}
              onChange={(e) => updateSettings({ sessionFee: parseFloat(e.target.value) || 0 })}
              placeholder="0"
            />
          </div>
        </label>
        <label className="flex items-center gap-2 text-sm dark:text-gray-200 cursor-pointer select-none">
          <input
            type="checkbox"
            className="w-4 h-4 accent-blue-600 dark:accent-lime-500 cursor-pointer"
            checked={settings.splitFee}
            onChange={(e) => updateSettings({ splitFee: e.target.checked })}
          />
          Split total fee equally among checked-in players
        </label>
      </section>

      {/* Reclub Importer */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Import from Reclub.co</h2>
        <input
          className="border dark:border-gray-600 rounded px-3 py-2 text-sm bg-transparent dark:text-white"
          placeholder="T53O1W or https://reclub.co/m/T53O1W"
          value={reclubUrl}
          onChange={(e) => { setReclubUrl(e.target.value); setReclubStatus(null); }}
          onKeyDown={(e) => e.key === 'Enter' && handleReclubImport()}
          disabled={reclubLoading}
        />
        <div className="flex gap-2 items-center flex-wrap">
          {(['add', 'replace'] as const).map((m) => (
            <button
              key={m}
              className={`px-3 py-1 rounded text-sm border ${reclubMode === m ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400'}`}
              onClick={() => setReclubMode(m)}
              disabled={reclubLoading}
            >
              {m === 'add' ? 'Add to Roster' : 'Replace Roster'}
            </button>
          ))}
          <button
            className="px-4 py-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded text-sm font-semibold"
            onClick={handleReclubImport}
            disabled={!reclubUrl.trim() || reclubLoading}
          >
            {reclubLoading ? 'Importing…' : 'Import'}
          </button>
        </div>
        {reclubStatus && (
          <p className={`text-xs ${reclubStatus.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
            {reclubStatus.msg}
          </p>
        )}
      </section>

      {/* Session actions */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-4 flex flex-col gap-3">
        <h2 className="font-semibold dark:text-white">Session</h2>
        <div className="flex gap-2 flex-wrap">
          <button className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm font-semibold" onClick={startBlank}>Start Blank</button>
          <button
            className="px-3 py-1 bg-orange-600 hover:bg-orange-700 text-white rounded text-sm font-semibold"
            onClick={() => {
              if (activePlaying.length > 0) {
                if (!window.confirm(`${activePlaying.length} player(s) are still on a court. End meet anyway?`)) return;
              }
              endMeet();
            }}
          >
            End Meet & View Final Standings
          </button>
        </div>
      </section>
    </div>
  );
}
