import type { Player } from '../types';
import { useSessionStore } from '../store/useSessionStore';

interface Props {
  player: Player;
  courtId: string;
  onClose: () => void;
}

export function SwapModal({ player, courtId, onClose }: Props) {
  const players = useSessionStore((s) => s.players);
  const courts = useSessionStore((s) => s.courts);
  const swapPlayers = useSessionStore((s) => s.swapPlayers);
  const swapPair = useSessionStore((s) => s.swapPair);
  const swapPlayerOut = useSessionStore((s) => s.swapPlayerOut);
  const removeFromSlot = useSessionStore((s) => s.removeFromSlot);

  // All active/paused players except the one being swapped
  const eligible = players.filter((p) => (p.status === 'active' || p.status === 'paused') && p.id !== player.id);

  // Build a map: playerId -> court name (for players currently on a court)
  const playerCourtLabel = new Map<string, string>();
  for (const c of courts) {
    if (c.activeMatch) {
      const label = c.name;
      for (const p of [...c.activeMatch.team1.players, ...c.activeMatch.team2.players]) {
        if (p.id !== player.id) playerCourtLabel.set(p.id, label);
      }
    }
  }

  // Find the teammate of the player being swapped out (same team on the court)
  const court = courts.find((c) => c.id === courtId);
  let teammateId: string | null = null;
  if (court?.activeMatch) {
    const { team1, team2 } = court.activeMatch;
    if (team1.players.some((p) => p.id === player.id)) {
      teammateId = team1.players.find((p) => p.id !== player.id)?.id ?? null;
    } else if (team2.players.some((p) => p.id === player.id)) {
      teammateId = team2.players.find((p) => p.id !== player.id)?.id ?? null;
    }
  }

  // Split into on-court (other courts) and queue
  const onCourt = eligible.filter((p) => playerCourtLabel.has(p.id));
  const bench = eligible.filter((p) => !playerCourtLabel.has(p.id));

  // Build a deduplicated list: fixed-partner pairs appear as one entry
  const seen = new Set<string>();
  const benchEntries: Array<{ single: Player } | { pair: [Player, Player] }> = [];

  for (const p of bench) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    if (p.fixedPartnerId) {
      const partner = bench.find((b) => b.id === p.fixedPartnerId);
      if (partner && !seen.has(partner.id)) {
        seen.add(partner.id);
        benchEntries.push({ pair: [p, partner] });
        continue;
      }
    }
    benchEntries.push({ single: p });
  }

  function handleSwapIn(inPlayer: Player) {
    swapPlayers(player.id, inPlayer.id);
    onClose();
  }

  function handleSwapPairIn(pair: [Player, Player]) {
    // Swap out the player being replaced and their teammate; bring in the fixed pair
    const out2 = teammateId ?? player.id; // fallback: same player (1-for-1 if no teammate found)
    swapPair([player.id, out2], [pair[0].id, pair[1].id]);
    onClose();
  }

  function handleRemoveFromSlot(choice: 'bump' | 'sitout') {
    removeFromSlot(player.id, choice);
    onClose();
  }

  function handleClearCourt(choice: 'bump' | 'sitout') {
    swapPlayerOut(player.id, choice);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold dark:text-white">Swap: {player.name}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Pick a bench player to swap in.</p>
        </div>

        <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
          {onCourt.length > 0 && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-orange-500 dark:text-orange-400">On Another Court</p>
              {onCourt.map((p) => (
                <button
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/40 border border-orange-200 dark:border-orange-700 text-left"
                  onClick={() => handleSwapIn(p)}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-sm dark:text-gray-100">{p.name}</span>
                    <span className="text-xs text-orange-400 dark:text-orange-400">{playerCourtLabel.get(p.id)}</span>
                  </div>
                  <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0 ml-2">GP:{p.gamesPlayed}</span>
                </button>
              ))}
            </>
          )}
          {benchEntries.length > 0 && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 mt-1">Queue / Bench</p>
              {benchEntries.map((entry) => {
                if ('pair' in entry) {
                  const [p1, p2] = entry.pair;
                  return (
                    <button
                      key={`pair-${p1.id}-${p2.id}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-800/40 border border-purple-300 dark:border-purple-600 text-left"
                      onClick={() => handleSwapPairIn([p1, p2])}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-sm dark:text-gray-100">
                          {p1.name} &amp; {p2.name}
                        </span>
                        <span className="text-xs text-purple-500 dark:text-purple-400">Fixed partners — swaps whole team</span>
                      </div>
                      <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0 ml-2">
                        GP:{p1.gamesPlayed}/{p2.gamesPlayed}
                      </span>
                    </button>
                  );
                }
                const p = entry.single;
                return (
                  <button
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-green-50 dark:hover:bg-green-900/30 border border-gray-200 dark:border-gray-600 text-left"
                    onClick={() => handleSwapIn(p)}
                  >
                    <span className="font-medium text-sm dark:text-gray-100">{p.name}</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500">GP:{p.gamesPlayed} W:{p.roundsWaited}</span>
                  </button>
                );
              })}
            </>
          )}
          {onCourt.length === 0 && benchEntries.length === 0 && (
            <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">No other players available.</p>
          )}
        </div>

        <div className="border-t border-gray-100 dark:border-gray-700 pt-3 flex flex-col gap-2">
          <p className="text-xs text-gray-400 dark:text-gray-500 font-semibold uppercase tracking-wide">Remove from slot — others stay on court</p>
          <div className="flex gap-2">
            <button
              className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold"
              onClick={() => handleRemoveFromSlot('bump')}
            >
              #1 Priority
            </button>
            <button
              className="flex-1 px-3 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded text-sm"
              onClick={() => handleRemoveFromSlot('sitout')}
            >
              Sit Out
            </button>
          </div>
          <details className="mt-1">
            <summary className="text-xs text-gray-400 dark:text-gray-500 cursor-pointer hover:text-gray-600 dark:hover:text-gray-300 select-none">
              Clear whole court (all 3 others back to queue)
            </summary>
            <div className="flex gap-2 mt-2">
              <button
                className="flex-1 px-3 py-1.5 bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 rounded text-sm"
                onClick={() => handleClearCourt('bump')}
              >
                #1 Priority
              </button>
              <button
                className="flex-1 px-3 py-1.5 bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 rounded text-sm"
                onClick={() => handleClearCourt('sitout')}
              >
                Sit Out
              </button>
            </div>
          </details>
        </div>

        <button className="text-sm text-gray-400 dark:text-gray-500 hover:underline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
