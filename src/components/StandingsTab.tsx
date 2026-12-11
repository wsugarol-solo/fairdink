import { useState } from 'react';
import type { SortKey } from '../types';
import { useSessionStore } from '../store/useSessionStore';
import { computeStandings } from '../engine/standings';

const RANK_BADGES = ['🥇', '🥈', '🥉'];

export function StandingsTab() {
  const players = useSessionStore((s) => s.players);
  const [sortKey, setSortKey] = useState<SortKey>('wins');

  const rows = computeStandings(players, sortKey);
  const maxWinPct = rows.length > 0 ? Math.max(...rows.map((r) => r.winPct)) : 1;

  return (
    <div className="p-4 flex flex-col gap-4">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sort by:</span>
        {(['wins', 'winPct', 'pointDiff'] as SortKey[]).map((k) => (
          <button
            key={k}
            className={`text-xs px-3 py-1 rounded-full border transition-colors ${sortKey === k ? 'bg-blue-600 dark:bg-lime-500 dark:text-slate-900 text-white border-blue-600 dark:border-lime-500' : 'text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-blue-400'}`}
            onClick={() => setSortKey(k)}
          >
            {k === 'wins' ? 'Most Wins' : k === 'winPct' ? 'Win %' : 'Point Diff'}
          </button>
        ))}
        <span className="ml-auto text-xs px-2 py-0.5 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 rounded font-semibold">LIVE</span>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
        {rows.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-400 dark:text-slate-500">No standings yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
                <th className="text-left px-3 py-2.5 font-semibold">#</th>
                <th className="text-left px-3 py-2.5 font-semibold">Player</th>
                <th className="text-center px-2 py-2.5 font-semibold">W–L</th>
                <th className="text-left px-3 py-2.5 font-semibold">Win%</th>
                <th className="text-center px-2 py-2.5 font-semibold">GP</th>
                <th className="text-center px-2 py-2.5 font-semibold">PF–PA</th>
                <th className="text-center px-2 py-2.5 font-semibold">+/–</th>
                <th className="text-center px-2 py-2.5 font-semibold">Ptrs</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.player.id} className={`border-t border-slate-100 dark:border-slate-800 ${i % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900/50' : ''}`}>
                  <td className="px-3 py-2.5 text-base">
                    {i < 3 ? RANK_BADGES[i] : <span className="text-xs text-slate-400 dark:text-slate-500">{i + 1}</span>}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-100">{r.player.name}</td>
                  <td className="px-2 py-2.5 text-center text-slate-600 dark:text-slate-300">{r.wins}–{r.losses}</td>
                  <td className="px-3 py-2.5">
                    <div className="relative flex items-center gap-2 min-w-[80px]">
                      <div className="relative h-1.5 flex-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-blue-500 dark:bg-lime-400 rounded-full"
                          style={{ width: `${maxWinPct > 0 ? (r.winPct / maxWinPct) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-600 dark:text-slate-300 w-9 shrink-0">{(r.winPct * 100).toFixed(0)}%</span>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-center text-slate-600 dark:text-slate-300">{r.gamesPlayed}</td>
                  <td className="px-2 py-2.5 text-center text-slate-600 dark:text-slate-300">{r.pointsFor}–{r.pointsAgainst}</td>
                  <td className={`px-2 py-2.5 text-center font-semibold ${r.pointDiff > 0 ? 'text-green-600 dark:text-green-400' : r.pointDiff < 0 ? 'text-red-500 dark:text-red-400' : 'text-slate-400'}`}>
                    {r.pointDiff > 0 ? `+${r.pointDiff}` : r.pointDiff}
                  </td>
                  <td className="px-2 py-2.5 text-center text-slate-600 dark:text-slate-300">{r.uniquePartners}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
