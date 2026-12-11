import { useState, useEffect } from 'react';
import type { Player } from '../types';
import { useSessionStore } from '../store/useSessionStore';
import { CourtCard } from './CourtCard';
import { SwapModal } from './SwapModal';
import { ConfirmRemoveCourtModal } from './ConfirmRemoveCourtModal';
import { AddPlayerModal } from './AddPlayerModal';
import { SchedulePreviewModal } from './SchedulePreviewModal';
import { PlayerAvatar } from './PlayerAvatar';
import { sortedEligible } from '../engine/matchmaker';

export function CourtsView() {
  const courts = useSessionStore((s) => s.courts);
  const players = useSessionStore((s) => s.players);
  const setPlayerStatus = useSessionStore((s) => s.setPlayerStatus);
  const removePlayer = useSessionStore((s) => s.removePlayer);
  const addCourt = useSessionStore((s) => s.addCourt);
  const sessionCode = useSessionStore((s) => s.sessionCode);
  const pendingCheckIns = useSessionStore((s) => s.pendingCheckIns);
  const setPendingCheckIns = useSessionStore((s) => s.setPendingCheckIns);
  const approveCheckIn = useSessionStore((s) => s.approveCheckIn);
  const rejectCheckIn = useSessionStore((s) => s.rejectCheckIn);


  const setFixedPartner = useSessionStore((s) => s.setFixedPartner);

  const [swapTarget, setSwapTarget] = useState<{ player: Player; courtId: string } | null>(null);
  const [removeCourtId, setRemoveCourtId] = useState<string | null>(null);
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [showPartners, setShowPartners] = useState(false);

  function handleLinkClick(playerId: string) {
    if (linkingId === null) {
      setLinkingId(playerId);
    } else if (linkingId === playerId) {
      setLinkingId(null);
    } else {
      const player = players.find((p) => p.id === linkingId);
      if (player?.fixedPartnerId) setFixedPartner(player.fixedPartnerId, null);
      const target = players.find((p) => p.id === playerId);
      if (target?.fixedPartnerId) setFixedPartner(target.fixedPartnerId, null);
      setFixedPartner(linkingId, playerId);
      setLinkingId(null);
    }
  }

  // Poll for pending check-ins every 5 seconds
  useEffect(() => {
    async function poll() {
      try {
        const res = await fetch(`/api/checkin/pending?session=${sessionCode}`);
        if (res.ok) {
          const data = await res.json();
          setPendingCheckIns(data.entries ?? []);
        }
      } catch {
        // silent fail — no network or local dev without serverless
      }
    }
    poll();
    const id = setInterval(poll, 5000);
    return () => clearInterval(id);
  }, [sessionCode, setPendingCheckIns]);

  const eligible = sortedEligible(players, courts);
  const bench = players.filter((p) => p.status === 'active');
  const paused = players.filter((p) => p.status === 'paused');

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Courts grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {courts.map((court) => (
          <CourtCard
            key={court.id}
            court={court}
            onSwapPlayer={(player, courtId) => setSwapTarget({ player, courtId })}
            onRemoveCourt={(courtId, hasPlayers) => {
              if (hasPlayers) {
                setRemoveCourtId(courtId);
              } else {
                useSessionStore.getState().removeCourt(courtId);
              }
            }}
          />
        ))}

        {/* Add Court card */}
        {courts.length < 8 && (
          <button
            onClick={addCourt}
            className="rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-lime-500 hover:bg-blue-50 dark:hover:bg-lime-400/5 transition-colors flex flex-col items-center justify-center gap-2 py-12 text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-lime-400 group"
          >
            <span className="text-3xl font-light leading-none group-hover:scale-110 transition-transform">+</span>
            <span className="text-sm font-medium">Add Court</span>
          </button>
        )}
      </div>

      {/* Pending Check-ins */}
      {pendingCheckIns.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-700 shadow-sm">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-amber-200 dark:border-amber-700">
            <span className="text-base">🟡</span>
            <h3 className="font-semibold text-sm text-amber-800 dark:text-amber-200">
              Online Check-ins <span className="font-normal text-amber-600 dark:text-amber-400">({pendingCheckIns.length} waiting)</span>
            </h3>
          </div>
          <div className="p-2 flex flex-col gap-1">
            {pendingCheckIns.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-amber-100 dark:border-amber-800">
                <PlayerAvatar name={entry.name} size="sm" />
                <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">{entry.name}</span>
                <button
                  onClick={() => approveCheckIn(entry)}
                  className="text-xs px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors"
                >
                  ✓ Add
                </button>
                <button
                  onClick={() => rejectCheckIn(entry.id)}
                  className="text-xs px-2.5 py-1 border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg font-semibold transition-colors"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
            Queue <span className="text-slate-400 dark:text-slate-500 font-normal">({bench.length} waiting)</span>
          </h3>
          <div className="flex gap-2">
            <button
              className="text-sm px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-medium transition-colors"
              onClick={() => setShowSchedule(true)}
            >
              📋 Schedule
            </button>
            <button
              className="text-sm px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
              onClick={() => setShowAddPlayer(true)}
            >
              + Add Player
            </button>
          </div>
        </div>

        <div className="p-2">
          {eligible.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500 px-3 py-4 text-center">No players in queue.</p>
          ) : (
            <div className="flex flex-col">
              {eligible.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-default">
                  <span className="w-6 text-right text-sm font-bold text-slate-400 dark:text-slate-500 shrink-0">{i + 1}</span>
                  <PlayerAvatar name={p.name} size="sm" />
                  <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">{p.name}</span>
                  {p.manualSwapBoost && (
                    <span className="text-xs bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-semibold">⚡ #1</span>
                  )}
                  <button
                    className="text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 transition-colors text-base leading-none px-1"
                    title="Remove player"
                    onClick={() => removePlayer(p.id)}
                  >✕</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {paused.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3">
            <div className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-2">Resting ({paused.length})</div>
            <div className="flex flex-wrap gap-2">
              {paused.map((p) => (
                <div key={p.id} className="flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-full px-2 py-1">
                  <PlayerAvatar name={p.name} size="sm" />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">{p.name}</span>
                  <button
                    className="text-green-600 dark:text-green-400 hover:underline font-semibold"
                    onClick={() => setPlayerStatus(p.id, 'active')}
                  >
                    ▶
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>


      {/* Partner linking */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          onClick={() => setShowPartners(!showPartners)}
        >
          <span>Linked Partners</span>
          <span className="text-slate-400 dark:text-slate-500">{showPartners ? '▲' : '▼'}</span>
        </button>
        {showPartners && (
          <div className="border-t border-slate-100 dark:border-slate-800">
            {linkingId && (
              <div className="bg-blue-50 dark:bg-blue-900/30 border-b border-blue-100 dark:border-blue-800 px-4 py-2.5 text-sm text-blue-700 dark:text-blue-300 flex items-center justify-between">
                <span>Tap a player to pair with <strong>{players.find((p) => p.id === linkingId)?.name}</strong></span>
                <button className="text-xs text-blue-500 hover:underline ml-3" onClick={() => setLinkingId(null)}>Cancel</button>
              </div>
            )}
            {players.length === 0 ? (
              <p className="text-sm text-slate-400 dark:text-slate-500 px-4 py-4 text-center">No players in session.</p>
            ) : (
              <div className="flex flex-col">
                {players.map((p) => {
                  const partner = p.fixedPartnerId ? players.find((x) => x.id === p.fixedPartnerId) : null;
                  const isLinking = linkingId === p.id;
                  const isLinkTarget = linkingId !== null && linkingId !== p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center gap-3 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0 transition-colors ${
                        isLinking ? 'bg-blue-50 dark:bg-blue-900/20' :
                        isLinkTarget ? 'hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer' :
                        'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                      onClick={isLinkTarget ? () => handleLinkClick(p.id) : undefined}
                    >
                      <PlayerAvatar name={p.name} size="sm" />
                      <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">{p.name}</span>
                      {partner && (
                        <span className="inline-flex items-center gap-1 text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 rounded-full px-2 py-0.5">
                          🔗 {partner.name}
                          <button
                            className="ml-0.5 hover:text-red-500 transition-colors"
                            onClick={(e) => { e.stopPropagation(); setFixedPartner(p.id, null); }}
                          >✕</button>
                        </span>
                      )}
                      {!isLinkTarget && (
                        <button
                          className={`text-xs px-2 py-0.5 rounded font-semibold transition-colors ${
                            isLinking ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400' :
                            p.fixedPartnerId ? 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed' :
                            'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-purple-500 dark:hover:text-purple-400'
                          }`}
                          disabled={!!p.fixedPartnerId && !isLinking}
                          onClick={(e) => { e.stopPropagation(); handleLinkClick(p.id); }}
                        >LINK</button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {swapTarget && (
        <SwapModal
          player={swapTarget.player}
          courtId={swapTarget.courtId}
          onClose={() => setSwapTarget(null)}
        />
      )}
      {removeCourtId && (
        <ConfirmRemoveCourtModal
          courtId={removeCourtId}
          onClose={() => setRemoveCourtId(null)}
        />
      )}
      {showAddPlayer && <AddPlayerModal onClose={() => setShowAddPlayer(false)} />}
      {showSchedule && <SchedulePreviewModal onClose={() => setShowSchedule(false)} />}
    </div>
  );
}
