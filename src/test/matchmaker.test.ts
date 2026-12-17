import { describe, it, expect } from 'vitest';
import type { Player, Court } from '../types';
import {
  maxFairWait,
  comparePriorityPlayers,
  sortedEligible,
  lateJoinGamesPlayed,
} from '../engine/matchmaker';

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

function makeCourt(overrides: Partial<Court> = {}): Court {
  return { id: crypto.randomUUID(), name: 'Court 1', activeMatch: null, slots: [null, null, null, null], ...overrides };
}

describe('maxFairWait', () => {
  it('returns at least 1', () => {
    expect(maxFairWait([], [])).toBe(1);
  });

  it('computes correctly for 8 players, 1 court (4 slots)', () => {
    const players = Array.from({ length: 8 }, () => makePlayer());
    const courts = [makeCourt()];
    // ceil((8 - 4) / 4) = 1
    expect(maxFairWait(players, courts)).toBe(1);
  });

  it('computes correctly for 12 players, 1 court', () => {
    const players = Array.from({ length: 12 }, () => makePlayer());
    const courts = [makeCourt()];
    // ceil((12 - 4) / 4) = 2
    expect(maxFairWait(players, courts)).toBe(2);
  });
});

describe('comparePriorityPlayers — Tier-0 override', () => {
  it('manualSwapBoost outranks normal player regardless of gamesPlayed', () => {
    const boosted = makePlayer({ manualSwapBoost: true, gamesPlayed: 10 });
    const normal = makePlayer({ gamesPlayed: 0 });
    expect(comparePriorityPlayers(boosted, normal, 3)).toBeLessThan(0);
  });

  it('roundsWaited >= threshold outranks non-tier0', () => {
    const longWait = makePlayer({ roundsWaited: 3 });
    const fresh = makePlayer({ gamesPlayed: 0 });
    expect(comparePriorityPlayers(longWait, fresh, 3)).toBeLessThan(0);
  });

  it('among non-tier0, lower gamesPlayed wins', () => {
    const fewer = makePlayer({ gamesPlayed: 1, roundsWaited: 0 });
    const more = makePlayer({ gamesPlayed: 3, roundsWaited: 0 });
    expect(comparePriorityPlayers(fewer, more, 5)).toBeLessThan(0);
  });

  it('tiebreaks by roundsWaited descending', () => {
    const longWait = makePlayer({ gamesPlayed: 2, roundsWaited: 3 });
    const shortWait = makePlayer({ gamesPlayed: 2, roundsWaited: 1 });
    expect(comparePriorityPlayers(longWait, shortWait, 10)).toBeLessThan(0);
  });

  it('tiebreaks by consecutiveGames ascending', () => {
    const fewer = makePlayer({ gamesPlayed: 2, roundsWaited: 2, consecutiveGames: 0 });
    const more = makePlayer({ gamesPlayed: 2, roundsWaited: 2, consecutiveGames: 2 });
    expect(comparePriorityPlayers(fewer, more, 10)).toBeLessThan(0);
  });
});

describe('sortedEligible — only active players', () => {
  it('excludes paused and playing players', () => {
    const courts = [makeCourt()];
    const players = [
      makePlayer({ name: 'A', status: 'active' }),
      makePlayer({ name: 'B', status: 'paused' }),
      makePlayer({ name: 'C', status: 'playing' }),
    ];
    const eligible = sortedEligible(players, courts);
    expect(eligible).toHaveLength(1);
    expect(eligible[0].name).toBe('A');
  });
});

describe('manualSwapBoost — multi-round anti-stall', () => {
  it('boosted player always appears first regardless of gamesPlayed', () => {
    const courts = [makeCourt()];
    const boosted = makePlayer({ name: 'Boosted', manualSwapBoost: true, gamesPlayed: 20, roundsWaited: 1 });
    const players = [
      ...Array.from({ length: 6 }, (_, i) => makePlayer({ name: `P${i}`, gamesPlayed: 0 })),
      boosted,
    ];
    const eligible = sortedEligible(players, courts);
    expect(eligible[0].name).toBe('Boosted');
  });
});

describe('lateJoinGamesPlayed', () => {
  it('returns 0 when no active players', () => {
    expect(lateJoinGamesPlayed([])).toBe(0);
  });

  it('returns min gamesPlayed across active players', () => {
    const players = [
      makePlayer({ gamesPlayed: 5 }),
      makePlayer({ gamesPlayed: 3 }),
      makePlayer({ gamesPlayed: 7 }),
    ];
    expect(lateJoinGamesPlayed(players)).toBe(3);
  });
});
