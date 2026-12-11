import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { PlayerAvatar } from './PlayerAvatar';

type Filter = 'All' | 'Unpaid' | 'Active' | 'Paused';

export function RosterTab() {
  const players = useSessionStore((s) => s.players);
  const settings = useSessionStore((s) => s.settings);
  const setPlayerPaid = useSessionStore((s) => s.setPlayerPaid);
  const setPlayerStatus = useSessionStore((s) => s.setPlayerStatus);
  const removePlayer = useSessionStore((s) => s.removePlayer);
  const bulkAddPlayers = useSessionStore((s) => s.bulkAddPlayers);
  const updateSettings = useSessionStore((s) => s.updateSettings);

  const [filter, setFilter] = useState<Filter>('All');
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [editingFee, setEditingFee] = useState(false);
  const [feeVal, setFeeVal] = useState(String(settings.sessionFee));

  const filtered = players.filter((p) => {
    if (filter === 'Unpaid') return !p.paid;
    if (filter === 'Active') return p.status === 'active' || p.status === 'playing';
    if (filter === 'Paused') return p.status === 'paused';
    return true;
  });

  const paidCount = players.filter((p) => p.paid).length;
  const collected = paidCount * settings.sessionFee;
  const unpaidCount = players.filter((p) => !p.paid).length;
  const pending = unpaidCount * settings.sessionFee;

  function handleBulkAdd() {
    const names = bulkText.split('\n').map((n) => n.trim()).filter(Boolean);
    bulkAddPlayers(names);
    setBulkText('');
    setShowBulk(false);
  }

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Fee summary */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Fee:</span>
            {editingFee ? (
              <input
                className="border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 w-20 text-sm bg-transparent dark:text-white focus:outline-none"
                value={feeVal}
                autoFocus
                onChange={(e) => setFeeVal(e.target.value)}
                onBlur={() => { updateSettings({ sessionFee: parseFloat(feeVal) || 0 }); setEditingFee(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { updateSettings({ sessionFee: parseFloat(feeVal) || 0 }); setEditingFee(false); } }}
              />
            ) : (
              <button
                className="font-bold text-sm text-slate-800 dark:text-slate-100 hover:underline"
                onClick={() => { setFeeVal(String(settings.sessionFee)); setEditingFee(true); }}
              >
                {settings.currencySymbol}{settings.sessionFee}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 bg-green-50 dark:bg-green-900/20 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Collected:</span>
            <span className="font-bold text-sm text-green-600 dark:text-green-400">{settings.currencySymbol}{collected}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Pending:</span>
            <span className="font-bold text-sm text-red-500 dark:text-red-400">{settings.currencySymbol}{pending}</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">({unpaidCount} unpaid)</span>
          </div>
        </div>
      </div>

      {/* Filter pills + actions */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['All', 'Unpaid', 'Active', 'Paused'] as Filter[]).map((f) => (
          <button
            key={f}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${filter === f ? 'bg-blue-600 dark:bg-lime-500 dark:text-slate-900 text-white border-blue-600 dark:border-lime-500' : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-blue-400'}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
        <button
          className="ml-auto text-sm px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
          onClick={() => setShowBulk(!showBulk)}
        >
          Bulk Add
        </button>
      </div>

      {showBulk && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-2">
          <textarea
            className="border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm w-full h-28 bg-transparent dark:text-white resize-none focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="One name per line"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <div className="flex gap-2">
            <button className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors" onClick={handleBulkAdd}>Add Players</button>
            <button className="px-3 py-1.5 text-slate-500 dark:text-slate-400 text-sm hover:underline" onClick={() => setShowBulk(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Player list */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-400 dark:text-slate-500">No players match this filter.</div>
        ) : (
          <div className="flex flex-col">
            {filtered.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <PlayerAvatar name={p.name} size="md" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{p.name}</div>
                  <div className="text-xs text-slate-400 dark:text-slate-500">GP:{p.gamesPlayed} · {p.wins}–{p.losses}</div>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                  p.status === 'playing' ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400' :
                  p.status === 'active' ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400' :
                  'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}>
                  {p.status === 'playing' ? 'On Court' : p.status === 'active' ? 'Queue' : 'Resting'}
                </span>
                <button
                  className={`text-xs px-2 py-0.5 rounded font-semibold transition-colors shrink-0 ${p.paid ? 'bg-green-500 hover:bg-green-600 text-white' : 'border border-red-400 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'}`}
                  onClick={() => setPlayerPaid(p.id, !p.paid, null)}
                >
                  {p.paid ? 'PAID' : 'UNPAID'}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {p.status === 'paused' ? (
                    <button className="text-xs text-green-600 dark:text-green-400 hover:underline font-medium" onClick={() => setPlayerStatus(p.id, 'active')}>Rejoin</button>
                  ) : p.status === 'active' ? (
                    <button className="text-xs text-slate-400 hover:underline" onClick={() => setPlayerStatus(p.id, 'paused')}>Rest</button>
                  ) : null}
                  <button className="text-xs text-slate-300 dark:text-slate-600 hover:text-red-400 dark:hover:text-red-400 ml-1 transition-colors" onClick={() => removePlayer(p.id)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
