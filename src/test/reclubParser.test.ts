import { describe, it, expect } from 'vitest';
import { parseReclubText, normalizeRating } from '../utils/reclubParser';

describe('normalizeRating — +1 and NR default to 2.0', () => {
  it('+1 → 2.0 in SCALE_1_5', () => {
    expect(normalizeRating('+1', 'SCALE_1_5')).toBe(2.0);
  });

  it('NR → 2.0 in DUPR', () => {
    expect(normalizeRating('NR', 'DUPR')).toBe(2.0);
  });

  it('OFF → 0 regardless', () => {
    expect(normalizeRating('3.5', 'OFF')).toBe(0);
  });

  it('valid SCALE_1_5 value passed through', () => {
    expect(normalizeRating('4.5', 'SCALE_1_5')).toBe(4.5);
  });

  it('valid DUPR value passed through', () => {
    expect(normalizeRating('3.75', 'DUPR')).toBe(3.75);
  });
});

describe('parseReclubText — participant parsing', () => {
  it('extracts confirmed participants', () => {
    const text = [
      'Club: Test Club',
      'Session Title: Saturday Open Play',
      'Confirmed',
      'Alice  3.50  GCash  Paid',
      'Bob  NR',
    ].join('\n');

    const result = parseReclubText(text, 'DUPR');
    expect(result.clubName).toBe('Test Club');
    expect(result.sessionTitle).toBe('Saturday Open Play');
    expect(result.confirmed).toHaveLength(2);

    const alice = result.confirmed.find((p) => p.name === 'Alice')!;
    expect(alice.rating).toBe(3.5);
    expect(alice.paid).toBe(true);
    expect(alice.paymentMethod).toBe('GCash');

    const bob = result.confirmed.find((p) => p.name === 'Bob')!;
    expect(bob.rating).toBe(2.0);
  });

  it('separates waitlist from confirmed', () => {
    const text = [
      'Confirmed',
      'Alice  3.50',
      'Waitlist',
      'Charlie  2.00',
    ].join('\n');

    const result = parseReclubText(text, 'DUPR');
    expect(result.confirmed.map((p) => p.name)).toContain('Alice');
    expect(result.waitlist.map((p) => p.name)).toContain('Charlie');
  });

  it('skips declined / not-going lines', () => {
    const text = [
      'Alice  3.50',
      'declined',
      'not-going',
      'Bob  2.00',
    ].join('\n');

    const result = parseReclubText(text, 'DUPR');
    expect(result.confirmed.map((p) => p.name)).not.toContain('declined');
    expect(result.confirmed.map((p) => p.name)).not.toContain('not-going');
  });

  it('detects all 4 payment methods', () => {
    const text = [
      'P1  3.0  Cash  Paid',
      'P2  3.0  GCash  Paid',
      'P3  3.0  Maya  Paid',
      'P4  3.0  Bank  Paid',
    ].join('\n');

    const result = parseReclubText(text, 'DUPR');
    const methods = result.confirmed.map((p) => p.paymentMethod);
    expect(methods).toContain('Cash');
    expect(methods).toContain('GCash');
    expect(methods).toContain('Maya');
    expect(methods).toContain('Bank');
  });

  it('detects BPI as Bank', () => {
    const text = 'Alice  3.5  BPI  Paid';
    const result = parseReclubText(text, 'DUPR');
    const p = result.confirmed[0];
    expect(p.paymentMethod).toBe('Bank');
    expect(p.paid).toBe(true);
  });

  it('+1 without DUPR defaults to 2.0', () => {
    const text = 'Alice +1  3.5\nBob  +1';
    const result = parseReclubText(text, 'DUPR');
    // Single-token "+1" line defaults to 2.0
    const bob = result.confirmed.find((p) => p.name === 'Bob');
    expect(bob?.rating).toBe(2.0);
  });
});

describe('parseReclubText — edge cases', () => {
  it('handles empty text', () => {
    const result = parseReclubText('', 'OFF');
    expect(result.confirmed).toHaveLength(0);
    expect(result.waitlist).toHaveLength(0);
    expect(result.clubName).toBeNull();
    expect(result.sessionTitle).toBeNull();
  });
});
