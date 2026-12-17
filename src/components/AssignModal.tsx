import type { Player } from '../types';
import { useSessionStore } from '../store/useSessionStore';

interface Props {
  courtId: string;
  slotIdx: number;
  onClose: () => void;
}

export function AssignModal({ courtId, slotIdx, onClose }: Props) {
  const players = useSessionStore((s) => s.players);
  const courts = useSessionStore((s) => s.courts);
  const setCourtSlot = useSessionStore((s) => s.setCourtSlot);

  // Build a map: playerId -> court name (for players currently on a court)
  const playerCourtLabel = new Map<string, string>();
  for (const c of courts) {
    if (c.activeMatch) {
      for (const p of [...c.activeMatch.team1.players, ...c.activeMatch.team2.players]) {
        playerCourtLabel.set(p.id, c.name);
      }
    }
    // also players in slots (pre-match)
    for (const p of c.slots) {
      if (p) playerCourtLabel.set(p.id, c.name);
    }
  }

  // Players already in slots on THIS court (to exclude)
  const thisCourt = courts.find((c) => c.id === courtId);
  const inThisCourtSlots = new Set((thisCourt?.slots ?? []).filter(Boolean).map((p) => p!.id));

  const eligible = players.filter(
    (p) => (p.status === 'active' || p.status === 'paused') && !inThisCourtSlots.has(p.id)
  );

  const onCourt = eligible.filter((p) => playerCourtLabel.has(p.id));
  const bench = eligible.filter((p) => !playerCourtLabel.has(p.id));

  // Fixed-partner pairs on bench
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

  function assign(p: Player) {
    setCourtSlot(courtId, slotIdx, p);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold dark:text-white">Assign Player</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Pick a player to fill this slot.</p>
        </div>

        <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
          {onCourt.length > 0 && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-orange-500 dark:text-orange-400">On Another Court</p>
              {onCourt.map((p) => (
                <button
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/40 border border-orange-200 dark:border-orange-700 text-left"
                  onClick={() => assign(p)}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-sm dark:text-gray-100">{p.name}</span>
                    <span className="text-xs text-orange-400">{playerCourtLabel.get(p.id)}</span>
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
                      onClick={() => assign(p1)}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-sm dark:text-gray-100">{p1.name} &amp; {p2.name}</span>
                        <span className="text-xs text-purple-500 dark:text-purple-400">Fixed partners</span>
                      </div>
                      <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0 ml-2">GP:{p1.gamesPlayed}/{p2.gamesPlayed}</span>
                    </button>
                  );
                }
                const p = entry.single;
                return (
                  <button
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-green-50 dark:hover:bg-green-900/30 border border-gray-200 dark:border-gray-600 text-left"
                    onClick={() => assign(p)}
                  >
                    <span className="font-medium text-sm dark:text-gray-100">{p.name}</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500">GP:{p.gamesPlayed} W:{p.roundsWaited}</span>
                  </button>
                );
              })}
            </>
          )}
          {onCourt.length === 0 && benchEntries.length === 0 && (
            <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">No players available.</p>
          )}
        </div>

        <button className="text-sm text-gray-400 dark:text-gray-500 hover:underline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
