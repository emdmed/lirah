import { describe, expect, it } from 'vitest';
import { promptsWeek } from './promptsWeek';

// A zone with DST, so the 25h day below is real wherever the tests run.
process.env.TZ = 'America/New_York';

const at = (...parts) => new Date(...parts).getTime();

describe('promptsWeek', () => {
  it('gives 7 local days, oldest first and today last, by 24 hours', () => {
    const g = promptsWeek([], at(2026, 10, 30, 14, 20));
    expect(g.days.map((d) => d.key)).toEqual(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30']);
    expect(g.days.every((d) => d.cells.length === 24)).toBe(true);
    expect(g.current).toEqual({ day: 6, hour: 14 });
  });

  it('returns a total of 0 for an empty week', () => {
    const g = promptsWeek([], at(2026, 10, 30, 14));
    expect(g).toMatchObject({ total: 0, max: 0, busiest: null, peakHour: null });
  });

  it('splits entries across midnight onto their own days', () => {
    const g = promptsWeek([{ at: at(2026, 10, 28, 23, 59, 59) }, { at: at(2026, 10, 29, 0, 0) }], at(2026, 10, 30, 14));
    expect(g.days[4].cells[23]).toBe(1);
    expect(g.days[5].cells[0]).toBe(1);
    expect(g.total).toBe(2);
  });

  it('keeps the right local day across a DST change', () => {
    // 1 Nov 2026 is 25h long in New York; adding 24h per day would push its last hour onto 2 Nov.
    const now = at(2026, 10, 3, 10);
    const g = promptsWeek([{ at: at(2026, 10, 1, 23, 30) }, { at: at(2026, 10, 2, 0, 10) }, { at: at(2026, 9, 28, 0, 0) }], now);
    expect(g.days.map((d) => d.key)).toEqual(['2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03']);
    expect(g.days[4].cells[23]).toBe(1);
    expect(g.days[5].cells[0]).toBe(1);
    expect(g.days[0].cells[0]).toBe(1);
    expect(g.days[4].at - g.days[3].at).toBe(24 * 3600e3);
    expect(g.days[5].at - g.days[4].at).toBe(25 * 3600e3);
  });

  it('finds the max cell, the busiest day and the peak hour', () => {
    const now = at(2026, 10, 30, 14);
    const entries = [
      { at: at(2026, 10, 26, 15, 5) }, { at: at(2026, 10, 26, 15, 40) }, { at: at(2026, 10, 26, 9) },
      { at: at(2026, 10, 30, 15) }, { at: at(2026, 10, 30, 9) },
    ];
    const g = promptsWeek(entries, now);
    // 30 Nov 15:00 is after now, so it is left out.
    expect(g).toMatchObject({ total: 4, max: 2, busiest: 2, peakHour: 9 });
    expect(g.days[2].total).toBe(3);
  });

  it('leaves out entries before since or outside the week', () => {
    const now = at(2026, 10, 30, 14);
    const g = promptsWeek([{ at: at(2026, 10, 23, 12) }, { at: at(2026, 10, 24, 8) }, { at: at(2026, 10, 25, 8) }], now, at(2026, 10, 25));
    expect(g.total).toBe(1);
    expect(g.days[1].cells[8]).toBe(1);
  });
});
