import { useSessionStore } from '../store/useSessionStore';
import { computeStandings } from '../engine/standings';

export function LiveView() {
  const courts = useSessionStore((s) => s.courts);
  const settings = useSessionStore((s) => s.settings);
  const players = useSessionStore((s) => s.players);
  const rows = computeStandings(players, 'wins');

  const waiting = players.filter((p) => p.status === 'active');

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-3 mb-1">
          <img src="/logo.png" alt="DinkDeck" className="h-10 w-10 object-contain" />
          <h1 className="text-3xl font-black tracking-tight">
            DinkDeck
          </h1>
        </div>
        {settings.clubName && (
          <p className="text-slate-300 font-semibold">{settings.clubName}</p>
        )}
        {settings.sessionName && (
          <p className="text-slate-400 text-sm">{settings.sessionName}</p>
        )}
        <p className="text-xs text-slate-500 mt-1">
          {settings.rotationMode === 'KOTC' ? 'King of Court' : 'Social Mix'} · Live View
        </p>
      </div>

      {/* Courts grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {courts.map((court) => (
          <div key={court.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-3">
              {court.name}
            </h2>
            {court.activeMatch ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between bg-blue-900/40 rounded-lg px-3 py-2">
                  <div className="flex flex-col gap-0.5">
                    {court.activeMatch.team1.players.map((p) => (
                      <span key={p.id} className="text-sm font-semibold text-white">{p.name}</span>
                    ))}
                  </div>
                  <span className="text-2xl font-black text-blue-300">{court.activeMatch.score1}</span>
                </div>
                <div className="text-center text-xs text-slate-500 font-semibold">vs</div>
                <div className="flex items-center justify-between bg-orange-900/40 rounded-lg px-3 py-2">
                  <div className="flex flex-col gap-0.5">
                    {court.activeMatch.team2.players.map((p) => (
                      <span key={p.id} className="text-sm font-semibold text-white">{p.name}</span>
                    ))}
                  </div>
                  <span className="text-2xl font-black text-orange-300">{court.activeMatch.score2}</span>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-slate-500 text-sm">Empty</div>
            )}
          </div>
        ))}
      </div>

      {/* Live Standings */}
      {rows.some((r) => r.gamesPlayed > 0) && (
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 mb-6">
          <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-3">
            Standings
          </h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 border-b border-slate-700">
                <th className="text-left pb-2 font-semibold">#</th>
                <th className="text-left pb-2 font-semibold">Player</th>
                <th className="text-center pb-2 font-semibold">GP</th>
                <th className="text-center pb-2 font-semibold">W–L</th>
                <th className="text-center pb-2 font-semibold">+/–</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.player.id} className="border-t border-slate-700/50">
                  <td className="py-1.5 pr-2 text-slate-500 text-xs">{i + 1}</td>
                  <td className="py-1.5 font-semibold text-white">{r.player.name}</td>
                  <td className="py-1.5 text-center text-slate-300">{r.gamesPlayed}</td>
                  <td className="py-1.5 text-center text-slate-300">{r.wins}–{r.losses}</td>
                  <td className={`py-1.5 text-center font-semibold ${r.pointDiff > 0 ? 'text-green-400' : r.pointDiff < 0 ? 'text-red-400' : 'text-slate-500'}`}>
                    {r.pointDiff > 0 ? `+${r.pointDiff}` : r.pointDiff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Waiting queue */}
      {waiting.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-3">
            Waiting ({waiting.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {waiting.map((p) => (
              <span
                key={p.id}
                className="text-sm font-semibold px-3 py-1 rounded-full bg-slate-700 text-slate-200"
              >
                {p.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
