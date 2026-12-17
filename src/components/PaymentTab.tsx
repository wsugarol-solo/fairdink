import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { PlayerAvatar } from './PlayerAvatar';

type Filter = 'All' | 'Paid' | 'Unpaid';

export function PaymentTab() {
  const players = useSessionStore((s) => s.players);
  const settings = useSessionStore((s) => s.settings);
  const setPlayerPaid = useSessionStore((s) => s.setPlayerPaid);
  const updateSettings = useSessionStore((s) => s.updateSettings);

  const [filter, setFilter] = useState<Filter>('All');
  const [editingFee, setEditingFee] = useState(false);
  const [feeVal, setFeeVal] = useState(String(settings.sessionFee));
  const [editingOpenPlay, setEditingOpenPlay] = useState(false);
  const [openPlayVal, setOpenPlayVal] = useState(String(settings.openPlayFee ?? 0));
  const [editingCourtRental, setEditingCourtRental] = useState(false);
  const [courtRentalVal, setCourtRentalVal] = useState(String(settings.courtRentalFee ?? 0));

  const paidCount = players.filter((p) => p.paid).length;
  const unpaidCount = players.filter((p) => !p.paid).length;
  const perPlayerFee = settings.splitFee && players.length > 0
    ? Math.ceil(settings.sessionFee / players.length)
    : settings.sessionFee;
  const collected = paidCount * perPlayerFee;
  const pending = unpaidCount * perPlayerFee;

  const filtered = players.filter((p) => {
    if (filter === 'Paid') return p.paid;
    if (filter === 'Unpaid') return !p.paid;
    return true;
  });

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Fee summary */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 flex flex-col gap-3">
        {/* Open-Play Fee & Court Rental Fee */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Open-Play Fee:</span>
            {editingOpenPlay ? (
              <input
                className="border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 w-20 text-sm bg-transparent dark:text-white focus:outline-none"
                value={openPlayVal}
                autoFocus
                onChange={(e) => setOpenPlayVal(e.target.value)}
                onBlur={() => { updateSettings({ openPlayFee: parseFloat(openPlayVal) || 0 }); setEditingOpenPlay(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { updateSettings({ openPlayFee: parseFloat(openPlayVal) || 0 }); setEditingOpenPlay(false); } }}
              />
            ) : (
              <button
                className="font-bold text-sm text-slate-800 dark:text-slate-100 hover:underline"
                onClick={() => { setOpenPlayVal(String(settings.openPlayFee ?? 0)); setEditingOpenPlay(true); }}
              >
                {settings.currencySymbol}{settings.openPlayFee ?? 0}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Court Rental Fee:</span>
            {editingCourtRental ? (
              <input
                className="border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 w-20 text-sm bg-transparent dark:text-white focus:outline-none"
                value={courtRentalVal}
                autoFocus
                onChange={(e) => setCourtRentalVal(e.target.value)}
                onBlur={() => { updateSettings({ courtRentalFee: parseFloat(courtRentalVal) || 0 }); setEditingCourtRental(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { updateSettings({ courtRentalFee: parseFloat(courtRentalVal) || 0 }); setEditingCourtRental(false); } }}
              />
            ) : (
              <button
                className="font-bold text-sm text-slate-800 dark:text-slate-100 hover:underline"
                onClick={() => { setCourtRentalVal(String(settings.courtRentalFee ?? 0)); setEditingCourtRental(true); }}
              >
                {settings.currencySymbol}{settings.courtRentalFee ?? 0}
              </button>
            )}
          </div>
        </div>

        {/* Session fee + collected/pending */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">{settings.splitFee ? 'Total Fee:' : 'Fee:'}</span>
            {editingFee ? (
              <input
                className="border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 w-20 text-sm bg-transparent dark:text-white focus:outline-none"
                value={feeVal}
                autoFocus
                onChange={(e) => setFeeVal(e.target.value)}
                onBlur={() => { updateSettings({ sessionFee: parseFloat(feeVal) || 0 }); setEditingFee(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { updateSettings({ sessionFee: parseFloat(feeVal) || 0 }); setEditingFee(false); } }}
              />
            ) : (
              <button
                className="font-bold text-sm text-slate-800 dark:text-slate-100 hover:underline"
                onClick={() => { setFeeVal(String(settings.sessionFee)); setEditingFee(true); }}
              >
                {settings.currencySymbol}{settings.sessionFee}
              </button>
            )}
            {settings.splitFee && players.length > 0 && (
              <span className="text-xs text-blue-500 dark:text-blue-400 font-semibold">
                = {settings.currencySymbol}{perPlayerFee}/player
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 bg-green-50 dark:bg-green-900/20 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Collected:</span>
            <span className="font-bold text-sm text-green-600 dark:text-green-400">{settings.currencySymbol}{collected}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Pending:</span>
            <span className="font-bold text-sm text-red-500 dark:text-red-400">{settings.currencySymbol}{pending}</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">({unpaidCount} unpaid)</span>
          </div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2">
        {(['All', 'Paid', 'Unpaid'] as Filter[]).map((f) => (
          <button
            key={f}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${filter === f ? 'bg-blue-600 dark:bg-lime-500 dark:text-slate-900 text-white border-blue-600 dark:border-lime-500' : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-blue-400'}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Player list */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-400 dark:text-slate-500">No players.</div>
        ) : (
          <div className="flex flex-col">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <PlayerAvatar name={p.name} size="md" />
                <span className="flex-1 text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{p.name}</span>
                <button
                  className={`text-xs px-3 py-1 rounded font-semibold transition-colors ${p.paid ? 'bg-green-500 hover:bg-green-600 text-white' : 'border border-red-400 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'}`}
                  onClick={() => setPlayerPaid(p.id, !p.paid, null)}
                >
                  {p.paid ? 'PAID' : 'UNPAID'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
