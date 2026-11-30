import { describe, it, expect } from 'vitest';
import { markSent, masterStrokes, sentBy } from './masterSends';

describe('masterStrokes', () => {
  it('maps 10 tabs, 3 sent, 1 working to 2 done, 1 live, 7 todo', () => {
    const tabs = Array.from({ length: 10 }, (_, i) => ({ id: i }));
    const state = { 1: 'done', 4: 'working', 6: 'waiting', 8: 'working' }; // 8 works on its own
    const { states, sent } = masterStrokes(tabs, (t) => [1, 4, 6].includes(t.id), (t) => state[t.id]);
    expect(states).toEqual(['todo', 'done', 'todo', 'todo', 'live', 'todo', 'done', 'todo', 'todo', 'todo']);
    expect(sent).toBe(3);
  });

  it('counts a send only for the terminal that made it', () => {
    markSent('t1', 'master-1');
    expect(sentBy('t1', 'master-1')).toBe(true);
    expect(sentBy('t1', 'master-2')).toBe(false);
    expect(sentBy('t2', undefined)).toBe(false);
  });
});
