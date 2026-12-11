import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { simulateRounds } from '../engine/matchmaker';
import { PlayerAvatar } from './PlayerAvatar';

interface Props {
  onClose: () => void;
}

export function SchedulePreviewModal({ onClose }: Props) {
  const players = useSessionStore((s) => s.players);
  const courts = useSessionStore((s) => s.courts);
  const settings = useSessionStore((s) => s.settings);
  const startPresetMatch = useSessionStore((s) => s.startPresetMatch);

  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const eligible = players.filter((p) => p.status === 'active' || p.status === 'playing');
  const N = eligible.length;
  const C = courts.length;

  // Generate enough rounds for each player to play ~7-8 games
  const targetGames = Math.min(N - 1, 8);
  const numRounds = N >= 4 ? Math.ceil((N * targetGames) / (4 * C)) : 0;
  const rounds = N >= 4 ? simulateRounds(players, courts, settings, numRounds) : [];

  const totalMatches = rounds.reduce((sum, r) => sum + r.matches.length, 0);

  function toggleRound(roundNumber: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(roundNumber)) next.delete(roundNumber);
      else next.add(roundNumber);
      return next;
    });
  }

  function handleStartRound(roundIndex: number) {
    const round = rounds[roundIndex];
    if (!round) return;
    for (const match of round.matches) {
      startPresetMatch(
        match.courtId,
        [match.team1[0].name, match.team1[1].name],
        [match.team2[0].name, match.team2[1].name],
      );
    }
    onClose();
  }

  function canStartRound(roundIndex: number): boolean {
    const round = rounds[roundIndex];
    if (!round || round.matches.length === 0) return false;
    return round.matches.every((match) => {
      const court = courts.find((c) => c.id === match.courtId);
      if (!court || court.activeMatch) return false;
      return [...match.team1, ...match.team2].every(
        (p) => players.some((lp) => lp.id === p.id && lp.status === 'active'),
      );
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 overflow-y-auto py-6 px-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-base text-slate-900 dark:text-white">Schedule Preview</h2>
          <button
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-lg leading-none"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        {N < 4 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-400 dark:text-slate-500">
            Need at least 4 active players to generate a schedule.
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-4 divide-x divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800">
              {([
                { label: 'Players', value: N },
                { label: 'Courts', value: C },
                { label: 'Rounds', value: rounds.length },
                { label: 'Matches', value: totalMatches },
              ] as const).map(({ label, value }) => (
                <div key={label} className="flex flex-col items-center py-4 gap-0.5">
                  <span className="text-2xl font-bold text-slate-900 dark:text-white">{value}</span>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{label}</span>
                </div>
              ))}
            </div>

            {/* Round accordion */}
            <div className="flex flex-col overflow-y-auto max-h-[60vh] divide-y divide-slate-100 dark:divide-slate-800">
              {rounds.map((round, ri) => {
                const isOpen = expanded.has(round.roundNumber);
                const startable = canStartRound(ri);
                // Count players sitting out this round
                const playingIds = new Set(round.matches.flatMap((m) => [...m.team1, ...m.team2].map((p) => p.id)));
                const sittingOut = eligible.filter((p) => !playingIds.has(p.id));

                return (
                  <div key={round.roundNumber}>
                    {/* Round row */}
                    <div className="flex items-center px-4 py-3 gap-3">
                      <button
                        className="flex items-center gap-2 flex-1 text-left min-w-0"
                        onClick={() => toggleRound(round.roundNumber)}
                      >
                        <span
                          className={`text-slate-400 dark:text-slate-500 text-[10px] transition-transform duration-150 shrink-0 ${isOpen ? 'rotate-90' : ''}`}
                        >
                          ▶
                        </span>
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wide">
                          Round {round.roundNumber}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 truncate">
                          {round.matches.length} {round.matches.length === 1 ? 'match' : 'matches'}
                          {sittingOut.length > 0 && ` · ${sittingOut.length} out`}
                        </span>
                      </button>
                      <button
                        className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors shrink-0 ${
                          startable
                            ? 'bg-green-600 hover:bg-green-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                        }`}
                        disabled={!startable}
                        onClick={() => handleStartRound(ri)}
                        title={startable ? 'Start this round on all courts' : 'Players unavailable or courts occupied'}
                      >
                        Start
                      </button>
                    </div>

                    {/* Expanded details */}
                    {isOpen && (
                      <div className="bg-slate-50 dark:bg-slate-800/40 flex flex-col divide-y divide-slate-100 dark:divide-slate-700/50">
                        {round.matches.map((match, mi) => (
                          <div key={mi} className="px-5 py-3 flex items-center gap-3">
                            {/* Court label */}
                            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 w-9 shrink-0">
                              {match.courtName.replace(/Court /i, 'Ct ')}
                            </span>

                            {/* Team 1 */}
                            <div className="flex-1 flex flex-col gap-1 min-w-0">
                              {match.team1.map((p) => (
                                <div key={p.id} className="flex items-center gap-1.5">
                                  <PlayerAvatar name={p.name} size="sm" />
                                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                                    {p.name.split(' ')[0]}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {/* Vertical divider */}
                            <div className="w-px h-10 bg-slate-200 dark:bg-slate-700 shrink-0" />

                            {/* Team 2 */}
                            <div className="flex-1 flex flex-col gap-1 items-end min-w-0">
                              {match.team2.map((p) => (
                                <div key={p.id} className="flex items-center gap-1.5 justify-end">
                                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                                    {p.name.split(' ')[0]}
                                  </span>
                                  <PlayerAvatar name={p.name} size="sm" />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        {sittingOut.length > 0 && (
                          <div className="px-5 py-2 text-xs text-slate-400 dark:text-slate-500 italic">
                            Sitting out: {sittingOut.map((p) => p.name.split(' ')[0]).join(', ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
              Schedule respects current wait order · Start enabled when courts are free
            </div>
          </>
        )}
      </div>
    </div>
  );
}
