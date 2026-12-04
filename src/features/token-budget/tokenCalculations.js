import { format, startOfWeek } from 'date-fns';
import { calculateCost } from '../../config/pricing';
import { WEEK_STARTS_ON } from './timeRanges';
import { WARN_AT, FAULT_AT } from '../../components/instrument/gauge';

export function getStartOfDay() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function getStartOfWeek() {
  return startOfWeek(new Date(), { weekStartsOn: WEEK_STARTS_ON }).getTime();
}

export function formatTokenCount(count) {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toString();
}

export function formatCost(amount) {
  if (amount < 0.01) return '<$0.01';
  return `$${amount.toFixed(2)}`;
}

export function usageFromTokenData(tokenUsage) {
  if (!tokenUsage) return null;
  return {
    inputTokens: tokenUsage.input_tokens || 0,
    outputTokens: tokenUsage.output_tokens || 0,
    cacheReadInputTokens: tokenUsage.cache_read_input_tokens || 0,
    cacheCreationInputTokens: tokenUsage.cache_creation_input_tokens || 0,
    total: (tokenUsage.billable_input_tokens || 0) + (tokenUsage.billable_output_tokens || 0),
  };
}

export function computeCostFromUsage(tokenUsage, model) {
  const usage = usageFromTokenData(tokenUsage);
  if (!usage) return 0;
  return calculateCost(usage, model);
}

// Billable in+out across all the project's sessions today and this week
// (Monday start), from projectStats.daily_activity rows dated by local day.
export function periodUsage(rows, now = new Date()) {
  const today = format(now, 'yyyy-MM-dd');
  const weekStart = format(startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON }), 'yyyy-MM-dd');
  let day = 0, week = 0;
  for (const r of rows || []) {
    if (r.date < weekStart || r.date > today) continue;
    const n = (r.billable_input_tokens || 0) + (r.billable_output_tokens || 0);
    week += n;
    if (r.date === today) day += n;
  }
  return { day, week };
}

// The budget's fullest limit (daily against today, weekly against this week).
export function budgetStatus(budget, usage) {
  const limits = [
    { kind: 'daily', limit: budget?.dailyLimit, used: usage.day },
    { kind: 'weekly', limit: budget?.weeklyLimit, used: usage.week },
  ].filter((l) => l.limit > 0);
  if (!limits.length) return { status: 'none', percentage: 0 };
  const top = limits.reduce((a, b) => (b.used / b.limit > a.used / a.limit ? b : a));
  const percentage = Math.min((top.used / top.limit) * 100, 100);
  const status = percentage >= FAULT_AT * 100 ? 'critical' : percentage >= WARN_AT * 100 ? 'warning' : 'ok';
  return { status, percentage, ...top };
}
