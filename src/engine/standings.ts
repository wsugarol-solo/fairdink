import type { Player, SortKey } from '../types';

export interface StandingRow {
  player: Player;
  wins: number;
  losses: number;
  winPct: number;
  gamesPlayed: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  uniquePartners: number;
}

export function computeStandings(players: Player[], sortKey: SortKey): StandingRow[] {
  const rows: StandingRow[] = players.map((p) => ({
    player: p,
    wins: p.wins,
    losses: p.losses,
    winPct: p.wins + p.losses === 0 ? 0 : p.wins / (p.wins + p.losses),
    gamesPlayed: p.gamesPlayed,
    pointsFor: p.pointsFor,
    pointsAgainst: p.pointsAgainst,
    pointDiff: p.pointsFor - p.pointsAgainst,
    uniquePartners: Object.keys(p.partnersPlayed).length,
  }));

  return rows.sort((a, b) => {
    if (sortKey === 'wins') {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.winPct - a.winPct;
    }
    if (sortKey === 'winPct') {
      if (b.winPct !== a.winPct) return b.winPct - a.winPct;
      return b.wins - a.wins;
    }
    // pointDiff
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
    return b.wins - a.wins;
  });
}

export interface FinalAwards {
  meetLeader: StandingRow | null;
  bestPointDiff: StandingRow | null;
  socialButterfly: StandingRow | null;
}

export function computeAwards(standings: StandingRow[]): FinalAwards {
  if (standings.length === 0) return { meetLeader: null, bestPointDiff: null, socialButterfly: null };
  const byWins = [...standings].sort((a, b) => b.wins - a.wins || b.winPct - a.winPct);
  const byDiff = [...standings].sort((a, b) => b.pointDiff - a.pointDiff);
  const byPartners = [...standings].sort((a, b) => b.uniquePartners - a.uniquePartners);
  return {
    meetLeader: byWins[0],
    bestPointDiff: byDiff[0],
    socialButterfly: byPartners[0],
  };
}
