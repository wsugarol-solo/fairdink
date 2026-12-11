import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Player, Court, Match, Settings, PaymentMethod, RatingMode, PendingCheckIn } from '../types';
import { buildMatch, sortedEligible, lateJoinGamesPlayed } from '../engine/matchmaker';
import { parsedToPlayer, parseReclubText, fetchReclubMeet } from '../utils/reclubParser';

function newCourt(index: number): Court {
  return { id: crypto.randomUUID(), name: `Court ${index + 1}`, activeMatch: null };
}

function defaultSettings(): Settings {
  return {
    courtCount: 1,
    rotationMode: 'SOCIAL_MIX',
    ratingMode: 'OFF',
    skillBalancing: false,
    maxConsecutiveGames: 2,
    currencySymbol: '₱',
    sessionFee: 150,
    clubName: '',
    sessionName: '',
    ratingsHidden: false,
    scoringMatch: false,
  };
}

function demoCourts(): Court[] {
  return [newCourt(0)];
}

function demoPlayers(): Player[] {
  const names = ['Alex', 'Blake', 'Casey', 'Drew', 'Emery', 'Finley', 'Jordan', 'Morgan'];
  return names.map((name, i) => ({
    id: crypto.randomUUID(),
    name,
    rating: 0,
    ratingMode: 'OFF' as RatingMode,
    status: 'active' as const,
    gamesPlayed: 0,
    roundsWaited: 0,
    consecutiveGames: 0,
    manualSwapBoost: false,
    paid: i % 2 === 0,
    paymentMethod: i % 2 === 0 ? ('Cash' as PaymentMethod) : null,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    partnersPlayed: {},
    opponentsPlayed: {},
  }));
}

interface Toast {
  id: string;
  message: string;
  undoAction?: () => void;
}

export interface SessionStore {
  players: Player[];
  courts: Court[];
  settings: Settings;
  matchHistory: Match[];
  meetEnded: boolean;
  darkMode: boolean;
  toasts: Toast[];

  // Court management
  addCourt: () => void;
  removeCourt: (courtId: string) => void;
  renameCourt: (courtId: string, name: string) => void;

  // Player management
  addPlayer: (p: Omit<Player, 'id'>) => void;
  bulkAddPlayers: (names: string[]) => void;
  removePlayer: (playerId: string) => void;
  setPlayerPaid: (playerId: string, paid: boolean, method: PaymentMethod | null) => void;
  setPlayerStatus: (playerId: string, status: Player['status']) => void;
  /** Replace outPlayerId with inPlayerId on their court; outPlayer gets bumped. */
  swapPlayers: (outPlayerId: string, inPlayerId: string) => void;
  /** Remove outPlayerId from court with no replacement; other 3 return to queue. */
  swapPlayerOut: (playerId: string, choice: 'bump' | 'sitout') => void;

  // Match management
  startMatch: (courtId: string) => void;
  /** Start a match on a court using predetermined player names (from rotating partners schedule). */
  startPresetMatch: (courtId: string, team1Names: [string, string], team2Names: [string, string]) => void;
  endMatch: (courtId: string, score1: number, score2: number) => void;

  // Settings
  updateSettings: (partial: Partial<Settings>) => void;
  toggleDarkMode: () => void;
  toggleRatingsHidden: () => void;

  // Session lifecycle
  loadDemo: () => void;
  startBlank: () => void;
  endMeet: () => void;
  reopenMeet: () => void;
  exportJSON: () => string;
  importJSON: (json: string) => void;

  // Reclub import
  importReclub: (text: string, mode: 'add' | 'replace') => { clubName: string | null; sessionTitle: string | null; count: number };
  importReclubLink: (url: string, mode: 'add' | 'replace') => Promise<{ clubName: string | null; sessionTitle: string | null; count: number }>;

  // Online check-in
  sessionCode: string;
  pendingCheckIns: PendingCheckIn[];
  setPendingCheckIns: (entries: PendingCheckIn[]) => void;
  approveCheckIn: (entry: PendingCheckIn) => void;
  rejectCheckIn: (entryId: string) => void;

  // Toast
  dismissToast: (id: string) => void;
}

export const useSessionStore = create<SessionStore>()(
  persist(
    (set, get) => ({
      players: [],
      courts: [newCourt(0)],
      settings: defaultSettings(),
      matchHistory: [],
      meetEnded: false,
      darkMode: typeof window !== 'undefined'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : false,
      toasts: [],
      sessionCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
      pendingCheckIns: [],

      addCourt: () => {
        const { courts, settings } = get();
        if (courts.length >= 8) return;
        const newC = newCourt(courts.length);
        set({ courts: [...courts, newC], settings: { ...settings, courtCount: courts.length + 1 } });
      },

      removeCourt: (courtId) => {
        const { courts, players, settings } = get();
        if (courts.length <= 1) return;
        const court = courts.find((c) => c.id === courtId);
        if (!court) return;

        const removeFn = () => {
          set((s) => {
            const remaining = s.courts.filter((c) => c.id !== courtId);
            const renamed = remaining.map((c, i) =>
              /^Court \d+$/i.test(c.name) ? { ...c, name: `Court ${i + 1}` } : c,
            );
            return { courts: renamed, settings: { ...s.settings, courtCount: renamed.length } };
          });
        };

        if (!court.activeMatch) {
          removeFn();
          const toastId = crypto.randomUUID();
          set((s) => ({
            toasts: [...s.toasts, {
              id: toastId,
              message: `Removed ${court.name}`,
              undoAction: () => {
                set((s2) => ({ courts: [...s2.courts, court], toasts: s2.toasts.filter((t) => t.id !== toastId) }));
              },
            }],
          }));
        } else {
          // Return displaced players with manualSwapBoost
          const displaced = [
            ...court.activeMatch.team1.players,
            ...court.activeMatch.team2.players,
          ];
          const updatedPlayers = players.map((p) => {
            if (displaced.some((d) => d.id === p.id)) {
              return { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0 };
            }
            return p;
          });
          const remaining = courts.filter((c) => c.id !== courtId);
          const renamed = remaining.map((c, i) =>
            /^Court \d+$/i.test(c.name) ? { ...c, name: `Court ${i + 1}` } : c,
          );
          set({
            courts: renamed,
            players: updatedPlayers,
            settings: { ...settings, courtCount: renamed.length },
          });
        }
      },

      renameCourt: (courtId, name) => {
        set((s) => ({
          courts: s.courts.map((c) => c.id === courtId ? { ...c, name } : c),
        }));
      },

      addPlayer: (p) => {
        const { players } = get();
        const active = players.filter((pl) => pl.status === 'active' || pl.status === 'playing');
        const startGP = lateJoinGamesPlayed(active);
        const newP: Player = { ...p, id: crypto.randomUUID(), gamesPlayed: startGP };
        set({ players: [...players, newP] });
      },

      bulkAddPlayers: (names) => {
        const { players, settings } = get();
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = lateJoinGamesPlayed(active);
        const existing = new Set(players.map((p) => p.name.toLowerCase()));
        const newPlayers: Player[] = names
          .filter((n) => n.trim() && !existing.has(n.trim().toLowerCase()))
          .map((name) => ({
            id: crypto.randomUUID(),
            name: name.trim(),
            rating: 0,
            ratingMode: settings.ratingMode,
            status: 'active' as const,
            gamesPlayed: startGP,
            roundsWaited: 0,
            consecutiveGames: 0,
            manualSwapBoost: false,
            paid: false,
            paymentMethod: null,
            wins: 0,
            losses: 0,
            pointsFor: 0,
            pointsAgainst: 0,
            partnersPlayed: {},
            opponentsPlayed: {},
          }));
        set({ players: [...players, ...newPlayers] });
      },

      removePlayer: (playerId) => {
        set((s) => ({ players: s.players.filter((p) => p.id !== playerId) }));
      },

      setPlayerPaid: (playerId, paid, method) => {
        set((s) => ({
          players: s.players.map((p) =>
            p.id === playerId ? { ...p, paid, paymentMethod: method } : p,
          ),
        }));
      },

      setPlayerStatus: (playerId, status) => {
        set((s) => ({
          players: s.players.map((p) =>
            p.id === playerId ? { ...p, status } : p,
          ),
        }));
      },

      swapPlayers: (outPlayerId, inPlayerId) => {
        set((s) => {
          const inPlayer = s.players.find((p) => p.id === inPlayerId);
          if (!inPlayer) return s;

          return {
            players: s.players.map((p) => {
              if (p.id === outPlayerId) return { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0 };
              if (p.id === inPlayerId) return { ...p, status: 'playing' as const };
              return p;
            }),
            courts: s.courts.map((c) => {
              if (!c.activeMatch) return c;
              const courtPlayerIds = [
                ...c.activeMatch.team1.players,
                ...c.activeMatch.team2.players,
              ].map((p) => p.id);
              if (!courtPlayerIds.includes(outPlayerId)) return c;
              const replaceInTeam = (players: [Player, Player]): [Player, Player] =>
                players.map((p) => p.id === outPlayerId ? { ...inPlayer, status: 'playing' as const } : p) as [Player, Player];
              return {
                ...c,
                activeMatch: {
                  ...c.activeMatch,
                  team1: { players: replaceInTeam(c.activeMatch.team1.players) },
                  team2: { players: replaceInTeam(c.activeMatch.team2.players) },
                },
              };
            }),
          };
        });
      },

      swapPlayerOut: (playerId, choice) => {
        set((s) => {
          // Collect the other 3 players on the same court
          const otherIds: string[] = [];
          for (const c of s.courts) {
            if (!c.activeMatch) continue;
            const all = [...c.activeMatch.team1.players, ...c.activeMatch.team2.players];
            if (all.some((p) => p.id === playerId)) {
              all.filter((p) => p.id !== playerId).forEach((p) => otherIds.push(p.id));
              break;
            }
          }
          return {
            players: s.players.map((p) => {
              if (p.id === playerId) {
                return choice === 'bump'
                  ? { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0 }
                  : { ...p, status: 'paused' as const, manualSwapBoost: false, consecutiveGames: 0 };
              }
              // Return the other 3 to active queue
              if (otherIds.includes(p.id)) return { ...p, status: 'active' as const };
              return p;
            }),
            courts: s.courts.map((c) => {
              if (!c.activeMatch) return c;
              const inMatch = [...c.activeMatch.team1.players, ...c.activeMatch.team2.players]
                .some((p) => p.id === playerId);
              if (!inMatch) return c;
              return { ...c, activeMatch: null };
            }),
          };
        });
      },

      startMatch: (courtId) => {
        const { courts, players, settings } = get();
        const court = courts.find((c) => c.id === courtId);
        if (!court || court.activeMatch) return;

        // For KOTC, determine if it's the highest court
        const courtIndex = courts.indexOf(court);
        const eligible = sortedEligible(players, courts);
        const match = buildMatch(courtId, eligible, settings, courtIndex === 0);
        if (!match) return;

        const matchPlayerIds = new Set([
          ...match.team1.players.map((p) => p.id),
          ...match.team2.players.map((p) => p.id),
        ]);

        set((s) => ({
          courts: s.courts.map((c) => c.id === courtId ? { ...c, activeMatch: match } : c),
          players: s.players.map((p) => {
            if (matchPlayerIds.has(p.id)) {
              return {
                ...p,
                status: 'playing',
                consecutiveGames: p.consecutiveGames + 1,
                manualSwapBoost: false,
              };
            }
            if (p.status === 'active') {
              return { ...p, roundsWaited: p.roundsWaited + 1 };
            }
            return p;
          }),
        }));
      },

      startPresetMatch: (courtId, team1Names, team2Names) => {
        const { courts, players } = get();
        const court = courts.find((c) => c.id === courtId);
        if (!court || court.activeMatch) return;

        const findActive = (name: string) =>
          players.find((p) => p.name === name && p.status === 'active') ?? null;

        const [t1a, t1b] = [findActive(team1Names[0]), findActive(team1Names[1])];
        const [t2a, t2b] = [findActive(team2Names[0]), findActive(team2Names[1])];
        if (!t1a || !t1b || !t2a || !t2b) return;

        const match: Match = {
          id: crypto.randomUUID(),
          courtId,
          team1: { players: [t1a, t1b] },
          team2: { players: [t2a, t2b] },
          score1: 0,
          score2: 0,
          startedAt: Date.now(),
        };
        const matchIds = new Set([t1a.id, t1b.id, t2a.id, t2b.id]);

        set((s) => ({
          courts: s.courts.map((c) => c.id === courtId ? { ...c, activeMatch: match } : c),
          players: s.players.map((p) => {
            if (matchIds.has(p.id)) return { ...p, status: 'playing' as const, consecutiveGames: p.consecutiveGames + 1, manualSwapBoost: false };
            if (p.status === 'active') return { ...p, roundsWaited: p.roundsWaited + 1 };
            return p;
          }),
        }));
      },

      endMatch: (courtId, score1, score2) => {
        const { courts, settings } = get();
        const court = courts.find((c) => c.id === courtId);
        if (!court?.activeMatch) return;
        const match = { ...court.activeMatch, score1, score2 };

        const t1won = score1 > score2;
        const t1ids = match.team1.players.map((p) => p.id);
        const t2ids = match.team2.players.map((p) => p.id);
        const allIds = new Set([...t1ids, ...t2ids]);

        set((s) => ({
          courts: s.courts.map((c) => c.id === courtId ? { ...c, activeMatch: null } : c),
          matchHistory: [...s.matchHistory, match],
          players: s.players.map((p) => {
            if (!allIds.has(p.id)) return p;
            const inT1 = t1ids.includes(p.id);
            const won = inT1 ? t1won : !t1won;
            const pf = inT1 ? score1 : score2;
            const pa = inT1 ? score2 : score1;

            const partnerIds = inT1
              ? t1ids.filter((id) => id !== p.id)
              : t2ids.filter((id) => id !== p.id);
            const opponentIds = inT1 ? t2ids : t1ids;

            const partnersPlayed = { ...p.partnersPlayed };
            for (const pid of partnerIds) partnersPlayed[pid] = (partnersPlayed[pid] ?? 0) + 1;

            const opponentsPlayed = { ...p.opponentsPlayed };
            for (const oid of opponentIds) opponentsPlayed[oid] = (opponentsPlayed[oid] ?? 0) + 1;

            const shouldRotate = settings.rotationMode === 'KOTC'
              && p.consecutiveGames >= settings.maxConsecutiveGames
              && s.players.filter((pl) => pl.status === 'active').length > 0;

            return {
              ...p,
              status: shouldRotate ? 'active' : 'active',
              gamesPlayed: p.gamesPlayed + 1,
              roundsWaited: 0,
              wins: p.wins + (won ? 1 : 0),
              losses: p.losses + (won ? 0 : 1),
              pointsFor: p.pointsFor + pf,
              pointsAgainst: p.pointsAgainst + pa,
              partnersPlayed,
              opponentsPlayed,
            };
          }),
        }));
      },

      updateSettings: (partial) => {
        const { settings, courts } = get();
        const updated = { ...settings, ...partial };
        let updatedCourts = courts;
        if (partial.courtCount !== undefined) {
          const target = Math.max(1, Math.min(8, partial.courtCount));
          if (target > courts.length) {
            const extra = Array.from({ length: target - courts.length }, (_, i) => newCourt(courts.length + i));
            updatedCourts = [...courts, ...extra];
          } else if (target < courts.length) {
            updatedCourts = courts.slice(0, target);
          }
          updated.courtCount = target;
        }
        set({ settings: updated, courts: updatedCourts });
      },

      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
      toggleRatingsHidden: () => set((s) => ({
        settings: { ...s.settings, ratingsHidden: !s.settings.ratingsHidden },
      })),

      loadDemo: () => {
        set({
          players: demoPlayers(),
          courts: demoCourts(),
          settings: defaultSettings(),
          matchHistory: [],
          meetEnded: false,
        });
      },

      startBlank: () => {
        set({
          players: [],
          courts: [newCourt(0)],
          settings: defaultSettings(),
          matchHistory: [],
          meetEnded: false,
        });
      },

      endMeet: () => set({ meetEnded: true }),
      reopenMeet: () => set({ meetEnded: false }),

      exportJSON: () => {
        const { players, courts, settings, matchHistory } = get();
        return JSON.stringify({ players, courts, settings, matchHistory }, null, 2);
      },

      importJSON: (json) => {
        try {
          const data = JSON.parse(json);
          set({
            players: data.players ?? [],
            courts: data.courts ?? [newCourt(0)],
            settings: { ...defaultSettings(), ...data.settings },
            matchHistory: data.matchHistory ?? [],
            meetEnded: false,
          });
        } catch {
          // ignore malformed
        }
      },

      importReclub: (text, mode) => {
        const { players, settings } = get();
        const result = parseReclubText(text, settings.ratingMode);
        const all = [...result.confirmed, ...result.waitlist.map((p) => ({ ...p, isWaitlist: true }))];
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = lateJoinGamesPlayed(active);
        const existingNames = new Set(
          mode === 'replace' ? [] : players.map((p) => p.name.toLowerCase()),
        );

        const newPlayers: Player[] = all
          .filter((pp) => !existingNames.has(pp.name.toLowerCase()))
          .map((pp) => ({
            id: crypto.randomUUID(),
            ...parsedToPlayer(pp, settings.ratingMode, startGP),
          }));

        if (mode === 'replace') {
          set({ players: newPlayers });
        } else {
          set({ players: [...players, ...newPlayers] });
        }

        const updated: Partial<Settings> = {};
        if (result.clubName) updated.clubName = result.clubName;
        if (result.sessionTitle) updated.sessionName = result.sessionTitle;
        if (Object.keys(updated).length) {
          set((s) => ({ settings: { ...s.settings, ...updated } }));
        }

        return {
          clubName: result.clubName,
          sessionTitle: result.sessionTitle,
          count: newPlayers.length,
        };
      },

      importReclubLink: async (url, mode) => {
        const { players, settings } = get();
        const result = await fetchReclubMeet(url, settings.ratingMode);
        const all = result.confirmed;
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = lateJoinGamesPlayed(active);
        const existingNames = new Set(
          mode === 'replace' ? [] : players.map((p) => p.name.toLowerCase()),
        );

        const newPlayers: Player[] = all
          .filter((pp) => !existingNames.has(pp.name.toLowerCase()))
          .map((pp) => ({
            id: crypto.randomUUID(),
            ...parsedToPlayer(pp, settings.ratingMode, startGP),
          }));

        if (mode === 'replace') {
          set({ players: newPlayers });
        } else {
          set({ players: [...players, ...newPlayers] });
        }

        const updated: Partial<Settings> = {};
        if (result.clubName) updated.clubName = result.clubName;
        if (result.sessionTitle) updated.sessionName = result.sessionTitle;
        if (Object.keys(updated).length) {
          set((s) => ({ settings: { ...s.settings, ...updated } }));
        }

        return { clubName: result.clubName, sessionTitle: result.sessionTitle, count: newPlayers.length };
      },

      setPendingCheckIns: (entries) => set({ pendingCheckIns: entries }),

      approveCheckIn: (entry) => {
        const { pendingCheckIns } = get();
        set({ pendingCheckIns: pendingCheckIns.filter((e) => e.id !== entry.id) });
        // Add as a player
        const { players, settings } = get();
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = active.length > 0 ? Math.min(...active.map((p) => p.gamesPlayed)) : 0;
        const exists = players.some((p) => p.name.toLowerCase() === entry.name.toLowerCase());
        if (!exists) {
          const newP = {
            id: crypto.randomUUID(),
            name: entry.name,
            rating: 0,
            ratingMode: settings.ratingMode,
            status: 'active' as const,
            gamesPlayed: startGP,
            roundsWaited: 0,
            consecutiveGames: 0,
            manualSwapBoost: false,
            paid: false,
            paymentMethod: null,
            wins: 0,
            losses: 0,
            pointsFor: 0,
            pointsAgainst: 0,
            partnersPlayed: {},
            opponentsPlayed: {},
          };
          set((s) => ({ players: [...s.players, newP] }));
        }
        // Remove from Redis in the background
        const { sessionCode } = get();
        fetch('/api/checkin/approve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionCode, entryId: entry.id }),
        }).catch(() => {});
      },

      rejectCheckIn: (entryId) => {
        const { pendingCheckIns, sessionCode } = get();
        set({ pendingCheckIns: pendingCheckIns.filter((e) => e.id !== entryId) });
        fetch('/api/checkin/approve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionCode, entryId }),
        }).catch(() => {});
      },

      dismissToast: (id) => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },
    }),
    {
      name: 'fairdink-session',
      version: 1,
      migrate: (persisted: unknown) => {
        const s = persisted as Record<string, unknown>;
        if (!s.sessionCode) s.sessionCode = Math.random().toString(36).slice(2, 8).toUpperCase();
        return s;
      },
      partialize: (s) => ({
        players: s.players,
        courts: s.courts,
        settings: s.settings,
        matchHistory: s.matchHistory,
        meetEnded: s.meetEnded,
        darkMode: s.darkMode,
        sessionCode: s.sessionCode,
      }),
    },
  ),
);
