import { describe, expect, it } from 'vitest';
import { tokenBarScale } from './contextSummary';

describe('tokenBarScale', () => {
  it('spans the largest chip\'s label', () => {
    const scale = tokenBarScale([{ tokens: 500, labelWidth: 40 }, { tokens: 2000, labelWidth: 80 }, { tokens: null, labelWidth: 200 }]);
    expect(2000 * scale).toBe(80);
    expect(500 * scale).toBe(20);
  });
  it('caps the largest bar at 120px', () => {
    expect(1000 * tokenBarScale([{ tokens: 1000, labelWidth: 200 }])).toBe(120);
  });
  it('is 0 when no tokens are known', () => {
    expect(tokenBarScale([{ tokens: undefined, labelWidth: 50 }])).toBe(0);
    expect(tokenBarScale([])).toBe(0);
  });
});
