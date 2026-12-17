import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Player, Court, Match, Settings, PaymentMethod, RatingMode, PendingCheckIn, PlayerStatus } from '../types';
import { buildMatch, sortedEligible } from '../engine/matchmaker';
import { parsedToPlayer, parseReclubText, fetchReclubMeet } from '../utils/reclubParser';

function newCourt(index: number): Court {
  return { id: crypto.randomUUID(), name: `Court ${index + 1}`, activeMatch: null, slots: [null, null, null, null] };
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
    openPlayFee: 100,
    courtRentalFee: 50,
    clubName: '',
    sessionName: '',
    ratingsHidden: false,
    scoringMatch: false,
    gameDuration: 15,
    splitFee: false,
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
    fixedPartnerId: null,
    restGamesRemaining: 0,
    queuedAt: Date.now(),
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
  generateDemoPlayers: () => void;
  clearPlayers: () => void;
  removePlayer: (playerId: string) => void;
  setPlayerPaid: (playerId: string, paid: boolean, method: PaymentMethod | null) => void;
  setPlayerStatus: (playerId: string, status: Player['status']) => void;
  restPlayer: (playerId: string, games: 1 | 2) => void;
  /** Replace outPlayerId with inPlayerId on their court; outPlayer gets bumped. */
  swapPlayers: (outPlayerId: string, inPlayerId: string) => void;
  swapPair: (outTeamIds: [string, string], inPlayerIds: [string, string]) => void;
  /** Remove outPlayerId from court with no replacement; other 3 return to queue. */
  swapPlayerOut: (playerId: string, choice: 'bump' | 'sitout') => void;
  /** Remove one player from their court slot; other 3 stay on court (slots mode) for manual reassignment. */
  removeFromSlot: (playerId: string, choice: 'bump' | 'sitout') => void;

  // Court slot management
  fillCourtSlots: (courtId: string) => void;
  setCourtSlot: (courtId: string, slotIdx: number, player: Player | null) => void;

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
  checkInPlayer: (playerId: string) => void;
  setPendingCheckIns: (entries: PendingCheckIn[]) => void;
  approveCheckIn: (entry: PendingCheckIn) => void;
  rejectCheckIn: (entryId: string) => void;

  // Fixed partners
  setFixedPartner: (playerId: string, partnerId: string | null) => void;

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
        const newP: Player = { ...p, id: crypto.randomUUID(), status: 'waitlisted', gamesPlayed: 0, queuedAt: Date.now() };
        set({ players: [...players, newP] });
      },

      bulkAddPlayers: (names) => {
        const { players, settings } = get();
        const existing = new Set(players.map((p) => p.name.toLowerCase()));
        const newPlayers: Player[] = names
          .filter((n) => n.trim() && !existing.has(n.trim().toLowerCase()))
          .map((name) => ({
            id: crypto.randomUUID(),
            name: name.trim(),
            rating: 0,
            ratingMode: settings.ratingMode,
            status: 'waitlisted' as const,
            gamesPlayed: 0,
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
            fixedPartnerId: null,
            restGamesRemaining: 0,
            queuedAt: Date.now(),
          }));
        set({ players: [...players, ...newPlayers] });
      },

      generateDemoPlayers: () => {
        set((s) => ({ players: [...s.players, ...demoPlayers()] }));
      },

      clearPlayers: () => {
        set({ players: [], courts: [newCourt(0)] });
      },

      removePlayer: (playerId) => {
        set((s) => ({
          players: s.players
            .filter((p) => p.id !== playerId)
            .map((p) => p.fixedPartnerId === playerId ? { ...p, fixedPartnerId: null } : p),
        }));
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

      restPlayer: (playerId, games) => {
        set((s) => ({
          players: s.players.map((p) =>
            p.id === playerId
              ? { ...p, status: 'paused' as const, restGamesRemaining: games }
              : p,
          ),
        }));
      },

      swapPlayers: (outPlayerId, inPlayerId) => {
        set((s) => {
          const inPlayer = s.players.find((p) => p.id === inPlayerId);
          if (!inPlayer) return s;

          const outIsOnCourt = s.courts.some(
            (c) => c.activeMatch && [...c.activeMatch.team1.players, ...c.activeMatch.team2.players].some((p) => p.id === outPlayerId),
          );
          if (!outIsOnCourt) return s;

          // Find if inPlayer is currently on another court (so we can pull them out of it)
          const inPlayerCurrentCourt = s.courts.find(
            (c) => c.activeMatch && [...c.activeMatch.team1.players, ...c.activeMatch.team2.players].some((p) => p.id === inPlayerId),
          );

          // The outPlayer takes inPlayer's slot on their court (if any), becoming 'playing' there
          const outPlayer = s.players.find((p) => p.id === outPlayerId)!;

          return {
            players: s.players.map((p) => {
              if (p.id === outPlayerId) {
                // If inPlayer was on a court, outPlayer takes that spot — keep status 'playing'
                // Otherwise outPlayer goes to queue
                return inPlayerCurrentCourt
                  ? { ...p, status: 'playing' as const, queuedAt: null }
                  : { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0, queuedAt: Date.now() };
              }
              if (p.id === inPlayerId) return { ...p, status: 'playing' as const, queuedAt: null };
              return p;
            }),
            courts: s.courts.map((c) => {
              if (!c.activeMatch) return c;
              const t1Ids = c.activeMatch.team1.players.map((p) => p.id);
              const t2Ids = c.activeMatch.team2.players.map((p) => p.id);

              const outIsHere = t1Ids.includes(outPlayerId) || t2Ids.includes(outPlayerId);
              const inIsHere = t1Ids.includes(inPlayerId) || t2Ids.includes(inPlayerId);

              if (!outIsHere && !inIsHere) return c;

              const replacePlayer = (players: [Player, Player], fromId: string, toPlayer: Player): [Player, Player] =>
                players.map((p) => p.id === fromId ? { ...toPlayer, status: 'playing' as const } : p) as [Player, Player];

              let { team1, team2 } = c.activeMatch;

              if (outIsHere) {
                // Replace outPlayer with inPlayer on this court
                team1 = { players: replacePlayer(team1.players, outPlayerId, inPlayer) };
                team2 = { players: replacePlayer(team2.players, outPlayerId, inPlayer) };
              }

              if (inIsHere && inPlayerCurrentCourt && c.id === inPlayerCurrentCourt.id) {
                // Replace inPlayer with outPlayer on inPlayer's old court
                team1 = { players: replacePlayer(team1.players, inPlayerId, outPlayer) };
                team2 = { players: replacePlayer(team2.players, inPlayerId, outPlayer) };
              }

              return { ...c, activeMatch: { ...c.activeMatch, team1, team2 } };
            }),
          };
        });
      },

      swapPair: (outTeamIds, inPlayerIds) => {
        set((s) => {
          const [out1, out2] = outTeamIds;
          const [in1Id, in2Id] = inPlayerIds;
          const in1 = s.players.find((p) => p.id === in1Id);
          const in2 = s.players.find((p) => p.id === in2Id);
          if (!in1 || !in2) return s;

          return {
            players: s.players.map((p) => {
              if (p.id === out1 || p.id === out2) return { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0, queuedAt: Date.now() };
              if (p.id === in1Id) return { ...p, status: 'playing' as const, queuedAt: null };
              if (p.id === in2Id) return { ...p, status: 'playing' as const, queuedAt: null };
              return p;
            }),
            courts: s.courts.map((c) => {
              if (!c.activeMatch) return c;
              const t1Ids = c.activeMatch.team1.players.map((p) => p.id);
              const t2Ids = c.activeMatch.team2.players.map((p) => p.id);
              const outIsInT1 = t1Ids.includes(out1) || t1Ids.includes(out2);
              const outIsInT2 = t2Ids.includes(out1) || t2Ids.includes(out2);
              if (!outIsInT1 && !outIsInT2) return c;
              // Replace the entire team that contains the swapped-out player(s)
              const newTeam: [Player, Player] = [
                { ...in1, status: 'playing' as const },
                { ...in2, status: 'playing' as const },
              ];
              return {
                ...c,
                activeMatch: {
                  ...c.activeMatch,
                  team1: { players: outIsInT1 ? newTeam : c.activeMatch.team1.players },
                  team2: { players: outIsInT2 ? newTeam : c.activeMatch.team2.players },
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
                  ? { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0, queuedAt: Date.now() }
                  : { ...p, status: 'paused' as const, manualSwapBoost: false, consecutiveGames: 0, queuedAt: null };
              }
              // Return the other 3 to active queue
              if (otherIds.includes(p.id)) return { ...p, status: 'active' as const, queuedAt: Date.now() };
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

      removeFromSlot: (playerId, choice) => {
        set((s) => {
          // Find the court and activeMatch containing this player
          let targetCourtId: string | null = null;
          let remainingPlayers: Player[] = [];
          for (const c of s.courts) {
            if (!c.activeMatch) continue;
            const all = [...c.activeMatch.team1.players, ...c.activeMatch.team2.players];
            if (all.some((p) => p.id === playerId)) {
              targetCourtId = c.id;
              remainingPlayers = all.filter((p) => p.id !== playerId);
              break;
            }
          }
          if (!targetCourtId) return s;

          // Build new slots: remaining 3 players fill slots 0-2, slot 3 is empty
          const newSlots: (Player | null)[] = [
            remainingPlayers[0] ?? null,
            remainingPlayers[1] ?? null,
            remainingPlayers[2] ?? null,
            null,
          ];
          const remainingIds = new Set(remainingPlayers.map((p) => p.id));

          return {
            courts: s.courts.map((c) =>
              c.id === targetCourtId ? { ...c, activeMatch: null, slots: newSlots } : c
            ),
            players: s.players.map((p) => {
              if (p.id === playerId) {
                return choice === 'bump'
                  ? { ...p, status: 'active' as const, manualSwapBoost: true, consecutiveGames: 0, queuedAt: Date.now() }
                  : { ...p, status: 'paused' as const, manualSwapBoost: false, consecutiveGames: 0, queuedAt: null };
              }
              if (remainingIds.has(p.id)) return { ...p, status: 'slotted' as const };
              return p;
            }),
          };
        });
      },

      fillCourtSlots: (courtId) => {
        const snap = get();
        const court = snap.courts.find((c) => c.id === courtId);
        if (!court || court.activeMatch) return;

        const slots = [...court.slots];
        const filledIds = new Set(slots.filter(Boolean).map((p) => p!.id));
        const emptyCount = slots.filter((p) => !p).length;
        if (emptyCount === 0) return;

        const courtIndex = snap.courts.indexOf(court);
        // 'slotted' players not in this court's existing slots are orphaned — treat them as active for fill
        const eligiblePlayers = snap.players
          .filter((p) => !filledIds.has(p.id))
          .map((p) => p.status === 'slotted' ? { ...p, status: 'active' as const } : p);
        const eligible = sortedEligible(eligiblePlayers, snap.courts);

        if (eligible.length < emptyCount) {
          set((s) => ({
            toasts: [...s.toasts, {
              id: crypto.randomUUID(),
              message: `Not enough queued players to fill ${court.name} (need ${emptyCount}, have ${eligible.length})`,
            }],
          }));
          return;
        }

        set((s) => {
          const court2 = s.courts.find((c) => c.id === courtId);
          if (!court2 || court2.activeMatch) return s;

          const slots2 = [...court2.slots];
          const filledIds2 = new Set(slots2.filter(Boolean).map((p) => p!.id));
          const eligiblePlayers2 = s.players
            .filter((p) => !filledIds2.has(p.id))
            .map((p) => p.status === 'slotted' ? { ...p, status: 'active' as const } : p);
          const eligible2 = sortedEligible(eligiblePlayers2, s.courts);

          let newSlots: (Player | null)[];
          const toFillIds = new Set<string>();

          if (emptyCount === 4) {
            // Use matchmaker so fixed partners land on the same team
            const match = buildMatch(courtId, eligible2, s.settings, courtIndex === 0);
            if (!match) return s;
            newSlots = [
              match.team1.players[0], match.team1.players[1],
              match.team2.players[0], match.team2.players[1],
            ];
            newSlots.forEach((p) => p && toFillIds.add(p.id));
          } else {
            // Partial fill: pick greedily, keeping fixed partners together
            let pickIdx = 0;
            const tempSlots = [...slots2];
            for (let i = 0; i < 4; i++) {
              if (tempSlots[i] !== null) continue;
              const picked = eligible2[pickIdx++] ?? null;
              if (!picked) break;
              toFillIds.add(picked.id);
              tempSlots[i] = picked;
              // Auto-place fixed partner in the adjacent same-team slot
              if (picked.fixedPartnerId) {
                const partnerSlot = i % 2 === 0 ? i + 1 : i - 1;
                if (tempSlots[partnerSlot] === null) {
                  const partner = eligible2.find((p) => p.id === picked.fixedPartnerId) ?? null;
                  if (partner) {
                    toFillIds.add(partner.id);
                    tempSlots[partnerSlot] = partner;
                    // Skip partner in eligible iteration
                    eligible2.splice(eligible2.indexOf(partner), 1);
                  }
                }
              }
            }
            newSlots = tempSlots;
          }

          return {
            courts: s.courts.map((c) => c.id === courtId ? { ...c, slots: newSlots } : c),
            players: s.players.map((p) => toFillIds.has(p.id) ? { ...p, status: 'slotted' as const } : p),
          };
        });
      },

      setCourtSlot: (courtId, slotIdx, player) => {
        set((s) => {
          const court = s.courts.find((c) => c.id === courtId);
          if (!court || court.activeMatch) return s;

          const oldPlayer = court.slots[slotIdx];
          const newSlots = [...court.slots];
          newSlots[slotIdx] = player;

          const statusUpdates = new Map<string, PlayerStatus>();
          if (oldPlayer) statusUpdates.set(oldPlayer.id, 'active');
          if (player) statusUpdates.set(player.id, 'slotted');

          // Auto-place fixed partner in the adjacent same-team slot
          if (player?.fixedPartnerId) {
            const partnerSlotIdx = slotIdx % 2 === 0 ? slotIdx + 1 : slotIdx - 1;
            if (newSlots[partnerSlotIdx] === null) {
              const partner = s.players.find((p) => p.id === player.fixedPartnerId && p.status === 'active') ?? null;
              if (partner) {
                newSlots[partnerSlotIdx] = partner;
                statusUpdates.set(partner.id, 'slotted');
              }
            }
          }

          return {
            courts: s.courts.map((c) => c.id === courtId ? { ...c, slots: newSlots } : c),
            players: s.players.map((p) => {
              const upd = statusUpdates.get(p.id);
              return upd ? { ...p, status: upd } : p;
            }),
          };
        });
      },

      startMatch: (courtId) => {
        const { courts, players, settings } = get();
        const court = courts.find((c) => c.id === courtId);
        if (!court || court.activeMatch) return;

        // Build match from slots if all 4 filled
        const slots = court.slots;
        let match: Match;
        if (slots.length === 4 && slots.every(Boolean)) {
          const [p0, p1, p2, p3] = slots as [Player, Player, Player, Player];
          match = {
            id: crypto.randomUUID(),
            courtId,
            team1: { players: [p0, p1] },
            team2: { players: [p2, p3] },
            score1: 0,
            score2: 0,
            startedAt: Date.now(),
          };
        } else {
          // Fallback: use matchmaker
          const courtIndex = courts.indexOf(court);
          const eligible = sortedEligible(players, courts);
          const built = buildMatch(courtId, eligible, settings, courtIndex === 0);
          if (!built) return;
          match = built;
        }

        const matchPlayerIds = new Set([
          ...match.team1.players.map((p) => p.id),
          ...match.team2.players.map((p) => p.id),
        ]);

        set((s) => ({
          courts: s.courts.map((c) => c.id === courtId ? { ...c, activeMatch: match, slots: [null, null, null, null] } : c),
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
            if (matchIds.has(p.id)) return { ...p, status: 'playing' as const, consecutiveGames: p.consecutiveGames + 1, manualSwapBoost: false, queuedAt: null };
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
          courts: s.courts.map((c) => c.id === courtId ? { ...c, activeMatch: null, slots: [null, null, null, null] } : c),
          matchHistory: [...s.matchHistory, match],
          players: s.players.map((p) => {
            // Rescue any slotted players stuck in a court slot back to active
            if (p.status === 'slotted' && !allIds.has(p.id)) return { ...p, status: 'active' as const, queuedAt: p.queuedAt ?? Date.now() };
            // Decrement rest countdown; auto-rejoin with priority when it hits 0
            if (p.status === 'paused' && p.restGamesRemaining > 0 && !allIds.has(p.id)) {
              const next = p.restGamesRemaining - 1;
              return next === 0
                ? { ...p, status: 'active' as const, restGamesRemaining: 0, manualSwapBoost: true, queuedAt: Date.now() }
                : { ...p, restGamesRemaining: next };
            }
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
              queuedAt: Date.now(),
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
        const existingNames = new Set(
          mode === 'replace' ? [] : players.map((p) => p.name.toLowerCase()),
        );

        const newPlayers: Player[] = all
          .filter((pp) => !existingNames.has(pp.name.toLowerCase()))
          .map((pp) => ({
            id: crypto.randomUUID(),
            ...parsedToPlayer(pp, settings.ratingMode, 0),
            status: 'waitlisted' as const,
            gamesPlayed: 0,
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
        const existingNames = new Set(
          mode === 'replace' ? [] : players.map((p) => p.name.toLowerCase()),
        );

        const newPlayers: Player[] = all
          .filter((pp) => !existingNames.has(pp.name.toLowerCase()))
          .map((pp) => ({
            id: crypto.randomUUID(),
            ...parsedToPlayer(pp, settings.ratingMode, 0),
            status: 'waitlisted' as const,
            gamesPlayed: 0,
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

      checkInPlayer: (playerId) => {
        const { players } = get();
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = active.length > 0 ? Math.min(...active.map((p) => p.gamesPlayed)) : 0;
        set((s) => ({
          players: s.players.map((p) =>
            p.id === playerId && p.status === 'waitlisted'
              ? { ...p, status: 'active', gamesPlayed: startGP }
              : p,
          ),
        }));
      },

      setPendingCheckIns: (entries) => set({ pendingCheckIns: entries }),

      approveCheckIn: (entry) => {
        const { pendingCheckIns } = get();
        set({ pendingCheckIns: pendingCheckIns.filter((e) => e.id !== entry.id) });
        const { players, settings } = get();
        const active = players.filter((p) => p.status === 'active' || p.status === 'playing');
        const startGP = active.length > 0 ? Math.min(...active.map((p) => p.gamesPlayed)) : 0;
        // If player already exists as waitlisted, check them in
        const waitlisted = players.find(
          (p) => p.name.toLowerCase() === entry.name.toLowerCase() && p.status === 'waitlisted',
        );
        if (waitlisted) {
          set((s) => ({
            players: s.players.map((p) =>
              p.id === waitlisted.id ? { ...p, status: 'active', gamesPlayed: startGP } : p,
            ),
          }));
        }
        const exists = players.some((p) => p.name.toLowerCase() === entry.name.toLowerCase() && p.status !== 'waitlisted');
        if (!exists && !waitlisted) {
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
            fixedPartnerId: null,
            restGamesRemaining: 0,
            queuedAt: Date.now(),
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

      setFixedPartner: (playerId, partnerId) => {
        set((s) => {
          const player = s.players.find((p) => p.id === playerId);
          const oldPartnerId = player?.fixedPartnerId ?? null;
          return {
            players: s.players.map((p) => {
              if (p.id === playerId) return { ...p, fixedPartnerId: partnerId };
              // Clear old partner's back-reference
              if (oldPartnerId && p.id === oldPartnerId) return { ...p, fixedPartnerId: null };
              // Set new partner's back-reference
              if (partnerId && p.id === partnerId) return { ...p, fixedPartnerId: playerId };
              return p;
            }),
          };
        });
      },
    }),
    {
      name: 'dinkdeck-session',
      version: 2,
      migrate: (persisted: unknown, version: number) => {
        const s = persisted as Record<string, unknown>;
        if (!s.sessionCode) s.sessionCode = Math.random().toString(36).slice(2, 8).toUpperCase();
        if (version < 2 && Array.isArray(s.players)) {
          s.players = (s.players as Player[]).map((p) => ({ ...p, fixedPartnerId: p.fixedPartnerId ?? null }));
        }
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
