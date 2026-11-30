import { describe, expect, it } from 'vitest';
import { plateNumber, plateStage, plateState } from './planPlate';

const chunk = (status) => ({ id: status, status });

describe('plateNumber', () => {
  const plans = [{ id: 'c', createdAt: 30 }, { id: 'a', createdAt: 10 }, { id: 'b', createdAt: 20 }];

  it('is the 1-based position in creation order, whatever the list order', () => {
    expect(['a', 'b', 'c'].map((id) => plateNumber(plans, id))).toEqual([1, 2, 3]);
    expect(plans.map((p) => p.id)).toEqual(['c', 'a', 'b']); // not sorted in place
  });

  it('is null for a plan that is not in the list', () => {
    expect(plateNumber(plans, 'x')).toBeNull();
    expect(plateNumber(null, 'a')).toBeNull();
  });
});

describe('plateState', () => {
  it('reads merged once merged, even with a run still on record', () => {
    expect(plateState({ merged: { at: 1 }, autopilot: { status: 'running' }, chunks: [chunk('implemented')] })).toBe('merged');
  });

  it('reads auto-pilot only while the run is going', () => {
    const chunks = [chunk('implemented'), chunk('in-progress')];
    expect(plateState({ autopilot: { status: 'running' }, chunks })).toBe('auto-pilot');
    expect(plateState({ autopilot: { status: 'paused' }, chunks })).toBe('paused');
    expect(plateState({ autopilot: { status: 'off' }, chunks })).toBe('building');
  });

  it('reads done when every chunk is in, planned before any starts', () => {
    expect(plateState({ chunks: [chunk('implemented'), chunk('skipped')] })).toBe('done');
    expect(plateState({ chunks: [chunk('pending')] })).toBe('planned');
  });
});

describe('plateStage', () => {
  it('names the chunk in flight, else the plate state', () => {
    const chunks = [{ n: 1, status: 'implemented' }, { n: 2, status: 'in-progress' }];
    expect(plateStage({ split: 'done', chunks })).toBe('chunk 2');
    expect(plateStage({ split: 'done', autopilot: { status: 'paused' }, chunks })).toBe('paused');
    expect(plateStage({ split: 'done', chunks: [chunks[0]] })).toBe('done');
    expect(plateStage({ split: 'running', chunks: [] })).toBe('splitting');
  });
});
