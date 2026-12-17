import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { normalizeRating } from '../utils/reclubParser';

interface Props {
  onClose: () => void;
}

export function AddPlayerModal({ onClose }: Props) {
  const addPlayer = useSessionStore((s) => s.addPlayer);
  const settings = useSessionStore((s) => s.settings);
  const [name, setName] = useState('');
  const [ratingRaw, setRatingRaw] = useState('');
  const [paid, setPaid] = useState(false);
  const [pinPriority, setPinPriority] = useState(false);

  function save(andAnother: boolean) {
    if (!name.trim()) return;
    const rating = normalizeRating(ratingRaw || 'NR', settings.ratingMode);
    addPlayer({
      name: name.trim(),
      rating,
      ratingMode: settings.ratingMode,
      status: 'active',
      gamesPlayed: 0,
      roundsWaited: 0,
      consecutiveGames: 0,
      manualSwapBoost: pinPriority,
      paid,
      paymentMethod: null,
      wins: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      partnersPlayed: {},
      opponentsPlayed: {},
      fixedPartnerId: null,
      restGamesRemaining: 0,
      queuedAt: Date.now(),
    });
    if (andAnother) {
      setName('');
      setRatingRaw('');
      setPaid(false);
      setPinPriority(false);
    } else {
      onClose();
    }
  }

  const ratingLabel = settings.ratingMode === 'SCALE_1_5' ? 'Rating (1–5)' :
    settings.ratingMode === 'DUPR' ? 'DUPR Rating' : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4 flex flex-col gap-3">
        <h2 className="text-lg font-bold dark:text-white">Add Player</h2>

        <input
          className="border dark:border-gray-600 rounded px-3 py-2 text-sm bg-transparent dark:text-white"
          placeholder="Player name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          onKeyDown={(e) => e.key === 'Enter' && save(false)}
        />

        {ratingLabel && (
          <div className="flex gap-2 items-center">
            <input
              className="border dark:border-gray-600 rounded px-3 py-2 text-sm flex-1 bg-transparent dark:text-white"
              placeholder={ratingLabel}
              value={ratingRaw}
              onChange={(e) => setRatingRaw(e.target.value)}
            />
            <button
              className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded"
              onClick={() => setRatingRaw('+1')}
            >
              +1 / NR (2.0)
            </button>
          </div>
        )}

        <label className="flex items-center gap-1 text-sm dark:text-gray-200 cursor-pointer">
          <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
          Paid
        </label>

        <label className="flex items-center gap-1 text-sm dark:text-gray-200 cursor-pointer">
          <input type="checkbox" checked={pinPriority} onChange={(e) => setPinPriority(e.target.checked)} />
          Pin #1 Priority
        </label>

        <div className="flex gap-2 mt-1">
          <button
            className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-semibold"
            onClick={() => save(false)}
          >
            Save
          </button>
          <button
            className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
            onClick={() => save(true)}
          >
            + Save & Add Another
          </button>
          <button
            className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400 hover:underline"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
