import { describe, it, expect } from 'vitest';
import { groupByDay, groupByWeek } from './timeRanges';
import { getStartOfWeek } from './tokenCalculations';

describe('timeRanges', () => {
  it('keeps YYYY-MM-DD as the local day', () => {
    expect(groupByDay([{ date: '2026-12-01', input: 5 }])).toEqual([
      { date: '2026-12-01', input: 5, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 },
    ]);
  });

  it('starts weeks on Monday', () => {
    // 2026-12-06 is a Sunday, 2026-12-07 a Monday.
    const weeks = groupByWeek([{ date: '2026-12-06', input: 1 }, { date: '2026-12-07', input: 2 }]);
    expect(weeks.map(w => w.date)).toEqual(['2026-11-30', '2026-12-07']);
    expect(new Date(getStartOfWeek()).getDay()).toBe(1);
  });
});
