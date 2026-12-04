import { describe, it, expect } from 'vitest';
import { periodUsage, budgetStatus } from './tokenCalculations';

const row = (date, n) => ({ date, billable_input_tokens: n, billable_output_tokens: 0 });

describe('budget limits', () => {
  // 2026-12-09 is a Wednesday; its week starts Monday 2026-12-07.
  const now = new Date(2026, 11, 9, 12);
  const rows = [row('2026-12-06', 1000), row('2026-12-07', 200), row('2026-12-09', 30), row('2026-12-09', 5)];

  it('sums today and this week from Monday', () => {
    expect(periodUsage(rows, now)).toEqual({ day: 35, week: 235 });
  });

  it('checks the daily limit against today', () => {
    expect(budgetStatus({ dailyLimit: 35 }, { day: 35, week: 235 })).toMatchObject({ status: 'critical', kind: 'daily', percentage: 100 });
    expect(budgetStatus({ dailyLimit: 100 }, { day: 35, week: 235 })).toMatchObject({ status: 'ok', kind: 'daily' });
  });

  it('checks the weekly limit against the week and reports the fuller one', () => {
    expect(budgetStatus({ dailyLimit: 100, weeklyLimit: 280 }, { day: 35, week: 235 })).toMatchObject({ status: 'warning', kind: 'weekly', used: 235 });
  });

  it('is none without limits', () => {
    expect(budgetStatus(undefined, { day: 1, week: 1 })).toEqual({ status: 'none', percentage: 0 });
  });
});
