
import { useRef } from 'react';
import { toPng } from 'html-to-image';
import { useSessionStore } from '../store/useSessionStore';
import { computeStandings, computeAwards } from '../engine/standings';
import { Match } from '../types';

const MEDAL: Record<number, string> = { 0: '🥇', 1: '🥈', 2: '🥉' };

export function FinalStandingsView() {
  const players = useSessionStore((s) => s.players);
  const settings = useSessionStore((s) => s.settings);
  const matchHistory: Match[] = useSessionStore((s) => s.matchHistory);
  const courts = useSessionStore((s) => s.courts);
  const reopenMeet = useSessionStore((s) => s.reopenMeet);
  const cardRef = useRef<HTMLDivElement>(null);

  const rows = computeStandings(players, 'wins');
  const awards = computeAwards(rows);

  const totalGames = matchHistory.length;
  const totalMinutes = totalGames * (settings.gameDuration ?? 15);
  const numCourts = courts.length;

  async function shareResults() {
    const el = cardRef.current;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'fairdink-results.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('Share failed:', err);
      alert('Could not generate image. Try again.');
    }
  }

  function exportCSV() {
    const header = 'Rank,Name,Wins,Losses,Win%,PF,PA,+/-,Partners\n';
    const csvRows = rows.map((r, i) =>
      `${i + 1},"${r.player.name}",${r.wins},${r.losses},${(r.winPct * 100).toFixed(0)}%,${r.pointsFor},${r.pointsAgainst},${r.pointDiff},${r.uniquePartners}`,
    );
    const blob = new Blob([header + csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fairdink-standings.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-4 flex flex-col gap-6 max-w-2xl mx-auto">
      {/* Shareable card */}
      <div ref={cardRef} className="bg-gray-800 rounded-2xl p-5 flex flex-col gap-5" style={{ backgroundColor: '#1f2937' }}>
        {/* Header branding */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="FairDink" className="h-10 w-10 object-contain" />
            <div>
              <div className="text-white font-bold text-xl leading-tight">Fair Dink Queue</div>
              {settings.clubName && (
                <div className="text-green-400 text-sm font-semibold">{settings.clubName}</div>
              )}
            </div>
          </div>
          {settings.sessionName && (
            <div className="text-gray-300 text-sm mt-1 italic">{settings.sessionName}</div>
          )}
          <div className="text-gray-400 text-xs mt-0.5">Official Final Standings</div>
        </div>

        {/* Session stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-gray-700/60 rounded-lg py-2 px-1">
            <div className="text-white font-bold text-lg leading-tight">{totalGames}</div>
            <div className="text-gray-400 text-xs">Games Played</div>
          </div>
          <div className="bg-gray-700/60 rounded-lg py-2 px-1">
            <div className="text-white font-bold text-lg leading-tight">{totalMinutes}</div>
            <div className="text-gray-400 text-xs">Total Minutes</div>
          </div>
          <div className="bg-gray-700/60 rounded-lg py-2 px-1">
            <div className="text-white font-bold text-lg leading-tight">{numCourts}</div>
            <div className="text-gray-400 text-xs">Courts Used</div>
          </div>
        </div>

        {/* Awards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {awards.meetLeader && (
            <div className="bg-yellow-900/40 border border-yellow-600 rounded-xl p-3 text-center">
              <div className="text-2xl mb-1">🥇</div>
              <div className="font-bold text-xs text-yellow-300">Meet Leader</div>
              <div className="text-sm font-semibold text-white">{awards.meetLeader.player.name}</div>
              <div className="text-xs text-gray-400">{awards.meetLeader.wins}W–{awards.meetLeader.losses}L</div>
            </div>
          )}
          {awards.bestPointDiff && (
            <div className="bg-blue-900/40 border border-blue-600 rounded-xl p-3 text-center">
              <div className="text-2xl mb-1">📈</div>
              <div className="font-bold text-xs text-blue-300">Best Point Diff</div>
              <div className="text-sm font-semibold text-white">{awards.bestPointDiff.player.name}</div>
              <div className="text-xs text-gray-400">+{awards.bestPointDiff.pointDiff}</div>
            </div>
          )}
          {awards.socialButterfly && (
            <div className="bg-purple-900/40 border border-purple-600 rounded-xl p-3 text-center">
              <div className="text-2xl mb-1">🦋</div>
              <div className="font-bold text-xs text-purple-300">Social Butterfly</div>
              <div className="text-sm font-semibold text-white">{awards.socialButterfly.player.name}</div>
              <div className="text-xs text-gray-400">{awards.socialButterfly.uniquePartners} partners</div>
            </div>
          )}
        </div>

        {/* Standings table */}
        <div className="bg-gray-900 rounded-xl border border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-700 text-xs text-gray-400">
                <th className="text-left px-3 py-2">#</th>
                <th className="text-left px-3 py-2">Player</th>
                <th className="text-center px-2 py-2">W–L</th>
                <th className="text-center px-2 py-2">Win%</th>
                <th className="text-center px-2 py-2">PF–PA</th>
                <th className="text-center px-2 py-2">+/–</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.player.id}
                  className={`border-t border-gray-700 ${
                    i === 0 ? 'bg-yellow-900/25' : i === 1 ? 'bg-gray-700/20' : i === 2 ? 'bg-orange-900/20' : ''
                  }`}
                >
                  <td className="px-3 py-2 font-semibold text-gray-200 w-10">
                    {MEDAL[i] ?? <span className="text-gray-500 text-xs">{i + 1}</span>}
                  </td>
                  <td className="px-3 py-2 font-medium text-gray-100">{r.player.name}</td>
                  <td className="px-2 py-2 text-center text-gray-300">{r.wins}–{r.losses}</td>
                  <td className="px-2 py-2 text-center text-gray-300">{(r.winPct * 100).toFixed(0)}%</td>
                  <td className="px-2 py-2 text-center text-gray-300">{r.pointsFor}–{r.pointsAgainst}</td>
                  <td className={`px-2 py-2 text-center font-semibold ${r.pointDiff > 0 ? 'text-green-400' : r.pointDiff < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                    {r.pointDiff > 0 ? `+${r.pointDiff}` : r.pointDiff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer watermark */}
        <div className="text-center text-gray-600 text-xs">fairdink.app</div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 flex-wrap justify-center">
        <button
          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
          onClick={shareResults}
        >
          <span>⬇︎</span> Share Results
        </button>
        <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold" onClick={exportCSV}>
          Export CSV
        </button>
        <button
          className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm"
          onClick={reopenMeet}
        >
          Reopen Meet
        </button>
      </div>
    </div>
  );
}
