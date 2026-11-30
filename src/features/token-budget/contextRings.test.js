import { describe, expect, it } from 'vitest';
import { contextRings, previousBreakdown } from './contextRings';

const bd = (groups) => ({
  total_tokens: Object.values(groups).reduce((a, b) => a + b, 0),
  groups: Object.entries(groups).map(([group, tokens]) => ({ group, tokens })),
  items: [],
});

describe('contextRings', () => {
  it('sorts rings largest first, a dot per 1k, fewer slots inward', () => {
    const { rings, used, left, fallback } = contextRings({ breakdown: bd({ thinking: 20_000, results: 80_000, prompts: 24_000 }), window: 200_000 });
    expect(rings.map((r) => [r.group, r.slots, r.dots, r.step])).toEqual([
      ['results', 120, 80, 1], ['prompts', 108, 24, 1], ['thinking', 96, 20, 1],
    ]);
    expect(rings[0].note).toBeNull();
    expect(used).toBe(124_000);
    expect(left).toBe(76_000);
    expect(fallback).toBe('context 62% · 124k / 200k · tool results 80k · your prompts 24k · thinking 20k');
  });

  it('steps a ring to 2k per dot when the group exceeds its slots', () => {
    const { rings } = contextRings({ breakdown: bd({ results: 150_000, calls: 30_000 }), window: 200_000 });
    expect(rings[0]).toMatchObject({ slots: 120, step: 2, dots: 75, note: '● = 2k' });
    expect(rings[1]).toMatchObject({ step: 1, dots: 30, note: null });
  });

  it('folds groups under 1k into +N more and skips empty ones', () => {
    const { rings, more, fallback } = contextRings({ breakdown: bd({ results: 5000, images: 400, other: 300, system: 0 }), window: 200_000 });
    expect(rings.map((r) => r.group)).toEqual(['results']);
    expect(more).toEqual({ count: 2, tokens: 700, label: '+2 more', groups: ['images', 'other'] });
    expect(fallback).toBe('context 3% · 5.7k / 200k · tool results 5k · +2 more');
  });

  it('marks the tokens added since the previous breakdown in gold', () => {
    const prev = bd({ results: 68_000, thinking: 20_000 });
    const out = contextRings({ breakdown: bd({ results: 80_000, thinking: 20_200, calls: 3000 }), prev, window: 200_000 });
    expect(out.added).toBe(15_200);
    expect(out.rings.map((r) => [r.group, r.gold, r.added])).toEqual([
      ['results', 12, 12_000], ['thinking', 1, 200], ['calls', 3, 3000],
    ]);
  });

  it('counts gold in the ring\'s own step and never below zero', () => {
    const prev = bd({ results: 140_000, thinking: 9000 });
    const { rings, added } = contextRings({ breakdown: bd({ results: 150_000, thinking: 4000 }), prev, window: 200_000 });
    expect(rings[0].gold).toBe(5);
    expect(rings[1].gold).toBe(0);
    expect(added).toBe(5000);
  });

  it('has no gold without a previous breakdown', () => {
    const out = contextRings({ breakdown: bd({ results: 80_000 }), window: 200_000 });
    expect(out.added).toBe(0);
    expect(out.rings[0].gold).toBe(0);
  });

  it('still gives the fallback line before a transcript exists', () => {
    const out = contextRings({ breakdown: null, window: 200_000, used: 124_000 });
    expect(out.rings).toEqual([]);
    expect(out.fallback).toBe('context 62% · 124k / 200k');
  });
});

describe('previousBreakdown', () => {
  it('keeps the breakdown before the current one, per session', () => {
    const a = bd({ results: 1000 });
    const b = bd({ results: 3000 });
    expect(previousBreakdown('s1', a)).toBeNull();
    expect(previousBreakdown('s1', a)).toBeNull();
    expect(previousBreakdown('s1', b)).toMatchObject({ total_tokens: 1000 });
    expect(previousBreakdown('s1', b)).toMatchObject({ total_tokens: 1000 });
    expect(previousBreakdown('s2', b)).toBeNull();
  });
});
