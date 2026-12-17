import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { PlayerAvatar } from './PlayerAvatar';

type Filter = 'All' | 'Waitlisted' | 'Active' | 'Paused';

export function RosterTab() {
  const players = useSessionStore((s) => s.players);
  const setPlayerStatus = useSessionStore((s) => s.setPlayerStatus);
  const checkInPlayer = useSessionStore((s) => s.checkInPlayer);
  const removePlayer = useSessionStore((s) => s.removePlayer);
  const bulkAddPlayers = useSessionStore((s) => s.bulkAddPlayers);
  const setFixedPartner = useSessionStore((s) => s.setFixedPartner);
  const restPlayer = useSessionStore((s) => s.restPlayer);
  const clearPlayers = useSessionStore((s) => s.clearPlayers);

  const [filter, setFilter] = useState<Filter>('All');
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  function handleFixedPartnerChange(playerId: string, targetId: string) {
    // Unlink current partner first
    const player = players.find((p) => p.id === playerId);
    if (player?.fixedPartnerId) setFixedPartner(player.fixedPartnerId, null);
    if (!targetId) {
      setFixedPartner(playerId, null);
    } else {
      const target = players.find((p) => p.id === targetId);
      if (target?.fixedPartnerId) setFixedPartner(target.fixedPartnerId, null);
      setFixedPartner(playerId, targetId);
    }
  }

  const waitlistedCount = players.filter((p) => p.status === 'waitlisted').length;

  const filtered = players.filter((p) => {
    if (filter === 'Waitlisted') return p.status === 'waitlisted';
    if (filter === 'Active') return p.status === 'active' || p.status === 'playing' || p.status === 'slotted';
    if (filter === 'Paused') return p.status === 'paused';
    return true;
  });

  function handleBulkAdd() {
    const names = bulkText.split('\n').map((n) => n.trim()).filter(Boolean);
    bulkAddPlayers(names);
    setBulkText('');
    setShowBulk(false);
  }

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Filter pills + actions */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['All', 'Waitlisted', 'Active', 'Paused'] as Filter[]).map((f) => (
          <button
            key={f}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1 ${filter === f ? 'bg-blue-600 dark:bg-lime-500 dark:text-slate-900 text-white border-blue-600 dark:border-lime-500' : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-blue-400'}`}
            onClick={() => setFilter(f)}
          >
            {f}
            {f === 'Waitlisted' && waitlistedCount > 0 && (
              <span className={`rounded-full px-1.5 py-0 text-xs font-bold ${filter === 'Waitlisted' ? 'bg-white/30 text-white dark:text-slate-900' : 'bg-amber-500 text-white'}`}>
                {waitlistedCount}
              </span>
            )}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <button
              className="text-sm px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
              onClick={() => setShowMenu((v) => !v)}
            >
              ⋯
            </button>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 mt-1 z-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 min-w-[140px]">
                  <button
                    className="w-full text-left text-sm px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    onClick={() => { setShowBulk(true); setShowMenu(false); }}
                  >
                    Bulk Add
                  </button>
                  {players.length > 0 && (
                    <button
                      className="w-full text-left text-sm px-4 py-2 hover:bg-red-50 dark:hover:bg-red-900/30 text-red-500 dark:text-red-400 transition-colors"
                      onClick={() => { setShowMenu(false); if (confirm('Clear all players and reset courts?')) clearPlayers(); }}
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          <button
            className="text-sm px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand roster' : 'Collapse roster'}
          >
            {collapsed ? '▼ Show' : '▲ Hide'}
          </button>
        </div>
      </div>

      {!collapsed && <>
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
            {filtered.map((p) => {
              const availablePartners = players.filter((x) => x.id !== p.id && (!x.fixedPartnerId || x.fixedPartnerId === p.id));
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <PlayerAvatar name={p.name} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{p.name}</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs text-slate-400 dark:text-slate-500">GP:{p.gamesPlayed} · {p.wins}–{p.losses}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      className="text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-0.5 pr-6 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-purple-400 dark:hover:border-purple-500 transition-colors focus:outline-none focus:ring-1 focus:ring-purple-400 cursor-pointer"
                      value={p.fixedPartnerId ?? ''}
                      onChange={(e) => handleFixedPartnerChange(p.id, e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <option value="">Fixed Partner…</option>
                      {availablePartners.map((x) => (
                        <option key={x.id} value={x.id}>{x.name}</option>
                      ))}
                    </select>
                    {p.status === 'waitlisted' ? (
                      <button className="text-xs px-2 py-0.5 rounded font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-colors" onClick={(e) => { e.stopPropagation(); checkInPlayer(p.id); }}>Check In</button>
                    ) : p.status === 'paused' ? (
                      <button className="text-xs text-green-600 dark:text-green-400 hover:underline font-medium" onClick={(e) => { e.stopPropagation(); setPlayerStatus(p.id, 'active'); }}>Rejoin</button>
                    ) : p.status === 'active' ? (
                      <>
                        <button className="text-xs px-2 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors" onClick={(e) => { e.stopPropagation(); restPlayer(p.id, 1); }}>Rest</button>
                      </>
                    ) : null}
                    <button className="text-xs px-2 py-0.5 rounded font-semibold bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 ml-1 transition-colors" onClick={(e) => { e.stopPropagation(); removePlayer(p.id); }}>✕</button>
                  </div>
                  {p.status !== 'active' && p.status !== 'waitlisted' && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                      p.status === 'playing' ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400' :
                      p.status === 'slotted' ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400' :
                      'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}>
                      {p.status === 'playing' ? 'On Court' : p.status === 'slotted' ? 'In Slot' : p.restGamesRemaining > 0 ? `Resting (${p.restGamesRemaining}g left)` : 'Paused'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>}
    </div>

  );
}
