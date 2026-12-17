import { describe, it, expect } from 'vitest';
import type { Player } from '../types';
import { computeStandings, computeAwards } from '../engine/standings';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: crypto.randomUUID(),
    name: 'Test',
    rating: 0,
    ratingMode: 'OFF',
    status: 'active',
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
    ...overrides,
  };
}

describe('computeStandings', () => {
  it('sorts by most wins by default', () => {
    const players = [
      makePlayer({ name: 'A', wins: 1 }),
      makePlayer({ name: 'B', wins: 3 }),
      makePlayer({ name: 'C', wins: 2 }),
    ];
    const rows = computeStandings(players, 'wins');
    expect(rows[0].player.name).toBe('B');
    expect(rows[1].player.name).toBe('C');
    expect(rows[2].player.name).toBe('A');
  });

  it('calculates winPct correctly', () => {
    const players = [makePlayer({ wins: 3, losses: 1 })];
    const rows = computeStandings(players, 'wins');
    expect(rows[0].winPct).toBeCloseTo(0.75);
  });

  it('calculates pointDiff correctly', () => {
    const players = [makePlayer({ pointsFor: 50, pointsAgainst: 30 })];
    const rows = computeStandings(players, 'pointDiff');
    expect(rows[0].pointDiff).toBe(20);
  });
});

describe('computeAwards', () => {
  it('identifies meet leader by wins', () => {
    const players = [
      makePlayer({ name: 'Leader', wins: 5, losses: 1, pointsFor: 60, pointsAgainst: 40, partnersPlayed: { a: 1 } }),
      makePlayer({ name: 'Second', wins: 3, losses: 2, pointsFor: 50, pointsAgainst: 45, partnersPlayed: { a: 1, b: 1 } }),
    ];
    const rows = computeStandings(players, 'wins');
    const awards = computeAwards(rows);
    expect(awards.meetLeader?.player.name).toBe('Leader');
  });

  it('identifies social butterfly by unique partners', () => {
    const p1 = makePlayer({ name: 'Butterfly', partnersPlayed: { a: 1, b: 1, c: 1 } });
    const p2 = makePlayer({ name: 'Solo', partnersPlayed: { a: 1 } });
    const rows = computeStandings([p1, p2], 'wins');
    const awards = computeAwards(rows);
    expect(awards.socialButterfly?.player.name).toBe('Butterfly');
  });

  it('returns nulls for empty input', () => {
    const awards = computeAwards([]);
    expect(awards.meetLeader).toBeNull();
    expect(awards.bestPointDiff).toBeNull();
    expect(awards.socialButterfly).toBeNull();
  });
});
