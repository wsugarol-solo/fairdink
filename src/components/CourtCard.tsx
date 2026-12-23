import { useState } from 'react';
import type { Court, Player } from '../types';
import { useSessionStore } from '../store/useSessionStore';
import { PlayerAvatar } from './PlayerAvatar';
import { AssignModal } from './AssignModal';

interface Props {
  court: Court;
  onSwapPlayer: (player: Player, courtId: string) => void;
  onRemoveCourt: (courtId: string, hasPlayers: boolean) => void;
}

export function CourtCard({ court, onSwapPlayer, onRemoveCourt }: Props) {
  const startMatch = useSessionStore((s) => s.startMatch);
  const courts = useSessionStore((s) => s.courts);
  const setCourtSlot = useSessionStore((s) => s.setCourtSlot);
  const removeFromSlot = useSessionStore((s) => s.removeFromSlot);
  const scoringMatch = useSessionStore((s) => s.settings.scoringMatch);
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState(court.name);
  const renameCourt = useSessionStore((s) => s.renameCourt);
  const [showResult, setShowResult] = useState(false);
  const [assignSlot, setAssignSlot] = useState<number | null>(null);
  const [s1, setS1] = useState('11');
  const [s2, setS2] = useState('7');
  const endMatch = useSessionStore((s) => s.endMatch);

  const isOnly = courts.length === 1;
  const isActive = !!court.activeMatch;

  function handleEndMatch(winner: 1 | 2) {
    endMatch(court.id, winner === 1 ? 1 : 0, winner === 2 ? 1 : 0);
    setShowResult(false);
  }

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden transition-colors duration-200 ${isActive ? 'border-t-2 border-t-blue-500 dark:border-t-lime-400' : 'border-t-2 border-t-transparent'}`}>
      {/* Court name + controls */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
        {editingName ? (
          <input
            className="border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 text-sm flex-1 bg-transparent dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            value={nameVal}
            autoFocus
            onChange={(e) => setNameVal(e.target.value)}
            onBlur={() => { renameCourt(court.id, nameVal || court.name); setEditingName(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { renameCourt(court.id, nameVal || court.name); setEditingName(false); } }}
          />
        ) : (
          <button
            className="font-semibold text-sm flex-1 text-left hover:underline text-slate-800 dark:text-slate-100"
            onClick={() => { setNameVal(court.name); setEditingName(true); }}
          >
            {court.name}
          </button>
        )}
        {isActive && (
          <span className="text-xs font-semibold px-2 py-0.5 bg-blue-100 dark:bg-lime-400/20 text-blue-700 dark:text-lime-400 rounded-full">LIVE</span>
        )}
        <button
          className="text-xs px-2 py-0.5 rounded-md text-red-500 dark:text-red-400 border border-red-200 dark:border-red-800 dark:bg-red-900/20 hover:bg-red-50 dark:hover:bg-red-900/40 disabled:opacity-30 transition-colors"
          disabled={isOnly}
          onClick={() => onRemoveCourt(court.id, !!court.activeMatch)}
        >
          Remove
        </button>
      </div>

      {/* Active match */}
      {court.activeMatch ? (
        <div className="flex flex-col gap-0 flex-1">
          <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800">
            {([court.activeMatch.team1, court.activeMatch.team2] as const).map((team, ti) => (
              <div key={ti} className="px-4 py-3 flex flex-col gap-2">
                <div className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">Team {ti + 1}</div>
                {team.players.map((p) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <PlayerAvatar name={p.name} size="sm" />
                    <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{p.name}</span>
                    <button
                      title="Swap player"
                      className="text-base leading-none text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-lime-400 transition-colors"
                      onClick={() => onSwapPlayer(p, court.id)}
                    >
                      ⇄
                    </button>
                    <button
                      title="Remove from court"
                      className="text-xs leading-none text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                      onClick={() => removeFromSlot(p.id, 'bump')}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex gap-2 items-center flex-wrap justify-center">
            {!showResult ? (
              <button
                className="px-4 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-semibold transition-colors"
                onClick={() => setShowResult(true)}
              >
                End Match
              </button>
            ) : scoringMatch ? (
              <>
                <input
                  type="number"
                  className="w-16 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-sm text-center bg-white dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={s1}
                  onChange={(e) => setS1(e.target.value)}
                  placeholder="T1"
                />
                <span className="text-slate-400 text-sm font-medium">vs</span>
                <input
                  type="number"
                  className="w-16 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-sm text-center bg-white dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={s2}
                  onChange={(e) => setS2(e.target.value)}
                  placeholder="T2"
                />
                <button
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 dark:bg-lime-500 dark:hover:bg-lime-600 dark:text-slate-900 text-white rounded-lg text-sm font-semibold transition-colors"
                  onClick={() => { endMatch(court.id, parseInt(s1) || 0, parseInt(s2) || 0); setShowResult(false); }}
                >
                  Save
                </button>
                <button
                  className="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  onClick={() => setShowResult(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Winner:</span>
                <button
                  className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors"
                  onClick={() => handleEndMatch(1)}
                >
                  Team 1
                </button>
                <button
                  className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors"
                  onClick={() => handleEndMatch(2)}
                >
                  Team 2
                </button>
                <button
                  className="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  onClick={() => setShowResult(false)}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      ) : (() => {
        const filledSlots = court.slots.filter(Boolean);
        const hasSlottedPlayers = filledSlots.length > 0;
        const canStart = court.slots.every(Boolean);

        if (hasSlottedPlayers) {
          // Show slots for manual reassignment
          const teamSlots = [court.slots.slice(0, 2), court.slots.slice(2, 4)];
          return (
            <div className="flex flex-col flex-1">
              <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800">
                {teamSlots.map((team, ti) => (
                  <div key={ti} className="px-4 py-3 flex flex-col gap-2">
                    <div className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">Team {ti + 1}</div>
                    {team.map((slotPlayer, si) => {
                      const slotIdx = ti * 2 + si;
                      if (slotPlayer) {
                        return (
                          <div key={slotPlayer.id} className="flex items-center gap-2">
                            <PlayerAvatar name={slotPlayer.name} size="sm" />
                            <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{slotPlayer.name}</span>
                            <button
                              title="Remove from slot"
                              className="text-xs text-slate-400 hover:text-red-500 transition-colors"
                              onClick={() => setCourtSlot(court.id, slotIdx, null)}
                            >
                              ✕
                            </button>
                          </div>
                        );
                      }
                      // Empty slot — open AssignModal to pick a player
                      return (
                        <div key={`empty-${slotIdx}`} className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-600 shrink-0" />
                          <button
                            className="flex-1 text-xs border border-dashed border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 text-slate-400 dark:text-slate-500 hover:border-blue-400 hover:text-blue-500 transition-colors text-left"
                            onClick={() => setAssignSlot(slotIdx)}
                          >
                            + assign player
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                <button
                  className="px-5 py-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white rounded-lg text-sm font-semibold transition-colors"
                  disabled={!canStart}
                  onClick={() => startMatch(court.id)}
                >
                  ▶ Start Match
                </button>
                {!canStart && (
                  <span className="text-xs text-slate-400 dark:text-slate-500 self-center">Fill all slots to start</span>
                )}
              </div>
            </div>
          );
        }

        return (
          <div className="flex flex-col flex-1 items-center justify-center px-4 py-6 gap-3">
            <p className="text-sm text-slate-400 dark:text-slate-500">Court is open</p>
            <button
              className="px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-semibold transition-colors"
              onClick={() => startMatch(court.id)}
            >
              ▶ Start Match
            </button>
          </div>
        );
      })()}
      {assignSlot !== null && (
        <AssignModal
          courtId={court.id}
          slotIdx={assignSlot}
          onClose={() => setAssignSlot(null)}
        />
      )}
    </div>
  );
}
