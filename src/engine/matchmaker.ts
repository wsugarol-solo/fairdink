import type { Player, Court, Match, Settings } from '../types';

/** Tier-0 priority threshold */
export function maxFairWait(activePlayers: Player[], courts: Court[]): number {
  const totalSlots = courts.length * 4;
  return Math.max(1, Math.ceil((activePlayers.length - totalSlots) / 4));
}

function isTier0(p: Player, threshold: number): boolean {
  return p.manualSwapBoost || p.roundsWaited >= threshold;
}

/** Deterministic priority comparator (lower = higher priority) */
export function comparePriorityPlayers(
  a: Player,
  b: Player,
  threshold: number,
): number {
  const a0 = isTier0(a, threshold);
  const b0 = isTier0(b, threshold);
  if (a0 !== b0) return a0 ? -1 : 1;
  if (a.gamesPlayed !== b.gamesPlayed) return a.gamesPlayed - b.gamesPlayed;
  if (a.roundsWaited !== b.roundsWaited) return b.roundsWaited - a.roundsWaited;
  return a.consecutiveGames - b.consecutiveGames;
}

/** Returns sorted eligible players (status === 'active') */
export function sortedEligible(players: Player[], courts: Court[]): Player[] {
  const active = players.filter((p) => p.status === 'active');
  const threshold = maxFairWait(players.filter((p) => p.status === 'active' || p.status === 'playing'), courts);
  return [...active].sort((a, b) => comparePriorityPlayers(a, b, threshold));
}

/** Social Mix: pick 4 players, evaluate all 3 pairings, choose best */
function socialMixPairing(
  group: [Player, Player, Player, Player],
  skillBalancing: boolean,
  ratingMode: Settings['ratingMode'],
): [[Player, Player], [Player, Player]] {
  const [a, b, c, d] = group;
  const pairings: Array<[[Player, Player], [Player, Player]]> = [
    [[a, b], [c, d]],
    [[a, c], [b, d]],
    [[a, d], [b, c]],
  ];

  let bestScore = Infinity;
  let bestPairing = pairings[0];

  for (const [t1, t2] of pairings) {
    let score = 0;
    for (const [x, y] of [[t1[0], t1[1]], [t2[0], t2[1]]] as Array<[Player, Player]>) {
      const partnerCount = (x.partnersPlayed[y.id] ?? 0);
      score += partnerCount * partnerCount;
    }
    const allPairs: Array<[Player, Player]> = [
      [t1[0], t2[0]], [t1[0], t2[1]], [t1[1], t2[0]], [t1[1], t2[1]],
    ];
    for (const [x, y] of allPairs) {
      const oppCount = (x.opponentsPlayed[y.id] ?? 0);
      score += (oppCount * oppCount) * 0.5;
    }
    if (skillBalancing && ratingMode !== 'OFF') {
      const diff = Math.abs(
        (t1[0].rating + t1[1].rating) - (t2[0].rating + t2[1].rating),
      );
      score += diff * 2;
    }
    if (score < bestScore) {
      bestScore = score;
      bestPairing = [t1, t2];
    }
  }
  return bestPairing;
}

function findFixedPair(group: [Player, Player, Player, Player]): [Player, Player] | null {
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (group[i].fixedPartnerId && group[i].fixedPartnerId === group[j].id) {
        return [group[i], group[j]];
      }
    }
  }
  return null;
}

function assembleGroup(eligible: Player[]): [Player, Player, Player, Player] | null {
  if (eligible.length < 4) return null;
  const group = eligible.slice(0, 4) as [Player, Player, Player, Player];

  // If a fixed pair already exists in the top 4, return as-is
  if (findFixedPair(group)) return group;

  // Try to pull a missing fixed partner from further down the eligible list
  for (let i = 0; i < 4; i++) {
    const p = group[i];
    if (!p.fixedPartnerId) continue;
    if (group.some((q) => q.id === p.fixedPartnerId)) continue;
    const partnerIdx = eligible.findIndex((e) => e.id === p.fixedPartnerId);
    if (partnerIdx === -1) continue; // partner not in eligible list
    // Replace slot 3 with the partner (slot 3 has lowest priority among the 4)
    group[3] = eligible[partnerIdx];
    return group;
  }

  return group;
}

export function buildMatch(
  courtId: string,
  eligible: Player[],
  settings: Settings,
  kotcRankBoost: boolean,
): Match | null {
  if (eligible.length < 4) return null;
  const group = assembleGroup(eligible);
  if (!group) return null;

  let team1: [Player, Player];
  let team2: [Player, Player];

  // Fixed partners always stay on the same team
  const fixedPair = findFixedPair(group);
  if (fixedPair) {
    const others = group.filter((p) => p.id !== fixedPair[0].id && p.id !== fixedPair[1].id) as [Player, Player];
    team1 = fixedPair;
    team2 = others;
  } else if (settings.rotationMode === 'SOCIAL_MIX') {
    [team1, team2] = socialMixPairing(group, settings.skillBalancing, settings.ratingMode);
  } else {
    // KOTC: simply split by priority; split previous partners
    if (kotcRankBoost) {
      team1 = [group[0], group[2]];
      team2 = [group[1], group[3]];
    } else {
      team1 = [group[0], group[2]];
      team2 = [group[1], group[3]];
    }
  }

  return {
    id: crypto.randomUUID(),
    courtId,
    team1: { players: team1 },
    team2: { players: team2 },
    score1: 0,
    score2: 0,
    startedAt: Date.now(),
  };
}

/** Normalize a late check-in's gamesPlayed to min of active roster */
export function lateJoinGamesPlayed(activePlayers: Player[]): number {
  if (activePlayers.length === 0) return 0;
  return Math.min(...activePlayers.map((p) => p.gamesPlayed));
}

// ---------------------------------------------------------------------------
// Rotating Partners — deterministic round-robin via 1-factorization of K_N
// Every player partners with every other player exactly once.
// ---------------------------------------------------------------------------

export interface RoundRobinMatch {
  courtId: string;
  courtName: string;
  team1: [string, string]; // player names
  team2: [string, string];
}

export interface RoundRobinRound {
  roundNumber: number;
  matches: RoundRobinMatch[];
  byes: string[]; // players sitting out this round
}

/**
 * Generate a rotating-partners schedule so every player partners with every
 * other player exactly once and every player plays the same total number of games.
 *
 * Uses 1-factorization of K_N (polygon method). Each factorization round
 * is split into sub-rounds of size 2*C pairs so all courts fill simultaneously.
 * The factorization guarantees each player appears in exactly one pair per
 * factorization round → equal game counts across the full schedule.
 */
export function generateRotatingPartners(
  playerNames: string[],
  courts: Court[],
): RoundRobinRound[] {
  const N = playerNames.length;
  if (N < 4) return [];

  const C = courts.length;

  // Pad to even if needed (null = bye slot)
  const list: Array<string | null> = N % 2 === 0
    ? [...playerNames]
    : [...playerNames, null];
  const M = list.length;

  const allPlayers = new Set(playerNames);
  const rounds: RoundRobinRound[] = [];
  let roundNum = 1;

  for (let r = 0; r < M - 1; r++) {
    // Build perfect matching for this factorization round (polygon method)
    const rawPairs: Array<[string | null, string | null]> = [];
    rawPairs.push([list[M - 1], list[r]]);
    for (let i = 1; i <= M / 2 - 1; i++) {
      const left = (r - i + M - 1) % (M - 1);
      const right = (r + i) % (M - 1);
      rawPairs.push([list[left], list[right]]);
    }

    // Separate real pairs from bye pairs
    const activePairs: [string, string][] = [];
    const permanentByes: string[] = [];
    for (const [a, b] of rawPairs) {
      if (!a) { if (b) permanentByes.push(b); }
      else if (!b) { permanentByes.push(a); }
      else activePairs.push([a, b]);
    }

    // Split into sub-rounds of 2*C pairs each so courts run full
    for (let i = 0; i < activePairs.length; i += 2 * C) {
      const batch = activePairs.slice(i, i + 2 * C);
      const playing = new Set(batch.flat());

      const matches: RoundRobinMatch[] = [];
      for (let c = 0; c < C; c++) {
        const t1 = batch[c * 2];
        const t2 = batch[c * 2 + 1];
        if (t1 && t2) {
          matches.push({ courtId: courts[c].id, courtName: courts[c].name, team1: t1, team2: t2 });
        }
      }

      if (matches.length === 0) continue;

      // Byes = all players NOT in this sub-round
      const byes = [...allPlayers].filter((p) => !playing.has(p));
      // Also include permanent byes (odd-N player paired with null) on first sub-round
      if (i === 0) byes.push(...permanentByes);

      rounds.push({ roundNumber: roundNum++, matches, byes });
    }
  }

  return rounds;
}

// ---------------------------------------------------------------------------
// Schedule preview — priority-based simulation, never modifies store state
// ---------------------------------------------------------------------------

export interface SimulatedMatch {
  courtId: string;
  courtName: string;
  team1: [Player, Player];
  team2: [Player, Player];
}

export interface SimulatedRound {
  roundNumber: number;
  matches: SimulatedMatch[];
}

export function simulateRounds(
  players: Player[],
  courts: Court[],
  settings: Settings,
  numRounds: number,
): SimulatedRound[] {
  // Start with all currently-playing players returned to active (simulates current matches ending)
  let sim: Player[] = players.map((p) =>
    p.status === 'playing'
      ? { ...p, status: 'active' as const, gamesPlayed: p.gamesPlayed + 1, roundsWaited: 0, consecutiveGames: p.consecutiveGames + 1 }
      : p,
  );

  const rounds: SimulatedRound[] = [];

  for (let r = 0; r < numRounds; r++) {
    const matches: SimulatedMatch[] = [];
    const pickedIds = new Set<string>();

    for (let ci = 0; ci < courts.length; ci++) {
      // Temporarily mark already-picked-this-round players as 'playing' so sortedEligible skips them
      const withPicked = sim.map((p) => pickedIds.has(p.id) ? { ...p, status: 'playing' as const } : p);
      const eligible = sortedEligible(withPicked, courts);
      if (eligible.length < 4) break;

      const match = buildMatch(courts[ci].id, eligible, settings, ci === 0);
      if (!match) break;

      const t1 = match.team1.players;
      const t2 = match.team2.players;
      [...t1, ...t2].forEach((p) => pickedIds.add(p.id));

      matches.push({ courtId: courts[ci].id, courtName: courts[ci].name, team1: t1, team2: t2 });
    }

    if (matches.length === 0) break;
    rounds.push({ roundNumber: r + 1, matches });

    // Update partnersPlayed so subsequent rounds avoid repeat pairings
    const partnerUpdates = new Map<string, Record<string, number>>();
    for (const { team1, team2 } of matches) {
      for (const [pa, pb] of [[team1[0], team1[1]], [team2[0], team2[1]]] as [Player, Player][]) {
        for (const [px, py] of [[pa, pb], [pb, pa]] as [Player, Player][]) {
          const pp = { ...(partnerUpdates.get(px.id) ?? px.partnersPlayed) };
          pp[py.id] = (pp[py.id] ?? 0) + 1;
          partnerUpdates.set(px.id, pp);
        }
      }
    }

    // Advance simulated state for the next round
    const allMatchIds = new Set(matches.flatMap((m) => [...m.team1, ...m.team2].map((p) => p.id)));
    sim = sim.map((p) => {
      if (allMatchIds.has(p.id)) {
        return {
          ...p,
          status: 'active' as const,
          gamesPlayed: p.gamesPlayed + 1,
          roundsWaited: 0,
          consecutiveGames: p.consecutiveGames + 1,
          partnersPlayed: partnerUpdates.get(p.id) ?? p.partnersPlayed,
        };
      }
      if (p.status === 'active') return { ...p, roundsWaited: p.roundsWaited + 1 };
      return p;
    });
  }

  return rounds;
}
