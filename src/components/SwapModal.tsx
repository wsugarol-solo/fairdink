import type { Player } from '../types';
import { useSessionStore } from '../store/useSessionStore';

interface Props {
  player: Player;
  courtId: string;
  onClose: () => void;
}

export function SwapModal({ player, onClose }: Props) {
  const players = useSessionStore((s) => s.players);
  const swapPlayers = useSessionStore((s) => s.swapPlayers);
  const swapPlayerOut = useSessionStore((s) => s.swapPlayerOut);

  const bench = players.filter((p) => p.status === 'active');

  function handleSwapIn(inPlayer: Player) {
    swapPlayers(player.id, inPlayer.id);
    onClose();
  }

  function handleRemove(choice: 'bump' | 'sitout') {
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

        {bench.length > 0 ? (
          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {bench.map((p) => (
              <button
                key={p.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-green-50 dark:hover:bg-green-900/30 border border-gray-200 dark:border-gray-600 text-left"
                onClick={() => handleSwapIn(p)}
              >
                <span className="font-medium text-sm dark:text-gray-100">{p.name}</span>
                <span className="text-xs text-gray-400 dark:text-gray-500">GP:{p.gamesPlayed} W:{p.roundsWaited}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">No bench players available.</p>
        )}

        <div className="border-t border-gray-100 dark:border-gray-700 pt-3 flex flex-col gap-2">
          <p className="text-xs text-gray-400 dark:text-gray-500 font-semibold uppercase tracking-wide">Remove without replacement</p>
          <div className="flex gap-2">
            <button
              className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold"
              onClick={() => handleRemove('bump')}
            >
              #1 Priority
            </button>
            <button
              className="flex-1 px-3 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded text-sm"
              onClick={() => handleRemove('sitout')}
            >
              Sit Out
            </button>
          </div>
        </div>

        <button className="text-sm text-gray-400 dark:text-gray-500 hover:underline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
