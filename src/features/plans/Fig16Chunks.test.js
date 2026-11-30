import { describe, expect, it, vi } from 'vitest';

// The custom elements need a browser; the ruler maths doesn't.
vi.mock('@/components/instrument/calibrated', () => ({}));
import { chunkRuler, chunkStrokes } from './Fig16Chunks';

const chunk = (id, status) => ({ id, status });

describe('chunkRuler', () => {
  it('marks the chunk a failed run stopped on as a fault', () => {
    const plan = {
      autopilot: { status: 'failed', chunkId: 'c3' },
      chunks: [chunk('c1', 'implemented'), chunk('c2', 'implemented'), chunk('c3', 'in-progress'), chunk('c4', 'pending')],
    };
    expect(chunkRuler(plan).states).toEqual(['done', 'done', 'fault', 'todo']);
  });

  it('marks a paused run that needs you, but not a blocked one', () => {
    const chunks = [chunk('c1', 'implemented'), chunk('c2', 'in-progress'), chunk('c3', 'pending')];
    const paused = (reason) => chunkRuler({ autopilot: { status: 'paused', reason, chunkId: 'c2' }, chunks }).states;
    expect(paused('needs-input')).toEqual(['done', 'fault', 'todo']);
    expect(paused('blocked')).toEqual(['done', 'live', 'todo']);
  });

  it('keeps the live star while a run is going', () => {
    const plan = {
      autopilot: { status: 'running', chunkId: 'c2' },
      chunks: [chunk('c1', 'implemented'), chunk('c2', 'in-progress'), chunk('c3', 'pending')],
    };
    expect(chunkRuler(plan).states).toEqual(['done', 'live', 'todo']);
  });
});

describe('chunkStrokes', () => {
  it('puts skipped chunks back and reads the count out', () => {
    const plan = {
      autopilot: { status: 'running', chunkId: 'c4' },
      chunks: [chunk('c1', 'implemented'), chunk('c2', 'skipped'), chunk('c3', 'implemented'), { ...chunk('c4', 'in-progress'), n: 4 }, chunk('c5', 'pending')],
    };
    expect(chunkStrokes(plan)).toEqual({
      states: ['done', 'skipped', 'done', 'live', 'todo'],
      label: '2 of 4 chunks done, chunk 4 running',
    });
  });
});
