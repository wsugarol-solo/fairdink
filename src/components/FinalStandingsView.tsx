
import { useSessionStore } from '../store/useSessionStore';
import { computeStandings, computeAwards } from '../engine/standings';

export function FinalStandingsView() {
  const players = useSessionStore((s) => s.players);
  const settings = useSessionStore((s) => s.settings);
  const reopenMeet = useSessionStore((s) => s.reopenMeet);

  const rows = computeStandings(players, 'wins');
  const awards = computeAwards(rows);

  function copyReport() {
    const lines = [
      `🏓 FairDink — Official Final Meet Standings`,
      settings.sessionName ? `Session: ${settings.sessionName}` : '',
      '',
      '# AWARDS',
      awards.meetLeader ? `🥇 Meet Leader: ${awards.meetLeader.player.name} (${awards.meetLeader.wins}W–${awards.meetLeader.losses}L)` : '',
      awards.bestPointDiff ? `📈 Best Point Diff: ${awards.bestPointDiff.player.name} (+${awards.bestPointDiff.pointDiff})` : '',
      awards.socialButterfly ? `🦋 Social Butterfly: ${awards.socialButterfly.player.name} (${awards.socialButterfly.uniquePartners} partners)` : '',
      '',
      '# STANDINGS',
      'Rank  Player               W   L  Win%  PF  PA   +/-',
      ...rows.map((r, i) =>
        `${String(i + 1).padStart(4)}  ${r.player.name.padEnd(20)} ${String(r.wins).padStart(2)}  ${String(r.losses).padStart(2)}  ${(r.winPct * 100).toFixed(0).padStart(3)}%  ${String(r.pointsFor).padStart(3)} ${String(r.pointsAgainst).padStart(3)}  ${(r.pointDiff >= 0 ? '+' : '') + r.pointDiff}`,
      ),
    ].filter((l) => l !== undefined && l !== null);
    navigator.clipboard.writeText(lines.join('\n'));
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
      <div className="text-center">
        <h1 className="text-2xl font-bold dark:text-white">Official Final Meet Standings</h1>
        {settings.sessionName && <p className="text-gray-500 dark:text-gray-400 text-sm">{settings.sessionName}</p>}
      </div>

      {/* Awards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {awards.meetLeader && (
          <div className="bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-center">
            <div className="text-2xl mb-1">🥇</div>
            <div className="font-bold text-sm dark:text-yellow-200">Meet Leader</div>
            <div className="text-base font-semibold dark:text-white">{awards.meetLeader.player.name}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{awards.meetLeader.wins}W–{awards.meetLeader.losses}L</div>
          </div>
        )}
        {awards.bestPointDiff && (
          <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-xl p-3 text-center">
            <div className="text-2xl mb-1">📈</div>
            <div className="font-bold text-sm dark:text-blue-200">Best Point Diff</div>
            <div className="text-base font-semibold dark:text-white">{awards.bestPointDiff.player.name}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">+{awards.bestPointDiff.pointDiff}</div>
          </div>
        )}
        {awards.socialButterfly && (
          <div className="bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 rounded-xl p-3 text-center">
            <div className="text-2xl mb-1">🦋</div>
            <div className="font-bold text-sm dark:text-purple-200">Social Butterfly</div>
            <div className="text-base font-semibold dark:text-white">{awards.socialButterfly.player.name}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{awards.socialButterfly.uniquePartners} partners</div>
          </div>
        )}
      </div>

      {/* Standings table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700 text-xs text-gray-500 dark:text-gray-400">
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
              <tr key={r.player.id} className={`border-t border-gray-100 dark:border-gray-700 ${i === 0 ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''}`}>
                <td className="px-3 py-2 font-semibold dark:text-gray-200">{i + 1}</td>
                <td className="px-3 py-2 font-medium dark:text-gray-100">{r.player.name}</td>
                <td className="px-2 py-2 text-center dark:text-gray-300">{r.wins}–{r.losses}</td>
                <td className="px-2 py-2 text-center dark:text-gray-300">{(r.winPct * 100).toFixed(0)}%</td>
                <td className="px-2 py-2 text-center dark:text-gray-300">{r.pointsFor}–{r.pointsAgainst}</td>
                <td className={`px-2 py-2 text-center font-semibold ${r.pointDiff > 0 ? 'text-green-600 dark:text-green-400' : r.pointDiff < 0 ? 'text-red-500 dark:text-red-400' : 'text-gray-400'}`}>
                  {r.pointDiff > 0 ? `+${r.pointDiff}` : r.pointDiff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      <div className="flex gap-3 flex-wrap justify-center">
        <button className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold" onClick={copyReport}>
          Copy Report
        </button>
        <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold" onClick={exportCSV}>
          Export CSV
        </button>
        <button className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm" onClick={reopenMeet}>
          Reopen Meet
        </button>
      </div>
    </div>
  );
}
