import { dayKey } from './weekGrid';

// FIG.43's cells: prompts per local day and hour over the 7 days ending today.

/**
 * Log entries ({ at }) → { days: [{ key, at, cells, total }], max, total, busiest, peakHour, current }.
 * days are oldest first, today last, cells one count per hour; max the biggest cell;
 * busiest a day index and peakHour an hour (both null on an empty week);
 * current the { day, hour } cell of `now`. Entries before `since` or after `now` are left out.
 */
export function promptsWeek(entries, now, since = 0) {
  const n = new Date(now);
  // Each day from the Date constructor, so a 23h or 25h DST day stays one row.
  const days = Array.from({ length: 7 }, (_, i) => {
    const at = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 6 + i).getTime();
    return { key: dayKey(at), at, cells: Array(24).fill(0), total: 0 };
  });
  const rowOf = new Map(days.map((d) => [d.key, d]));
  const hours = Array(24).fill(0);
  let total = 0;
  for (const e of entries) {
    if (e.at < since || e.at > now) continue;
    const row = rowOf.get(dayKey(e.at));
    if (!row) continue;
    const h = new Date(e.at).getHours();
    row.cells[h] += 1;
    row.total += 1;
    hours[h] += 1;
    total += 1;
  }
  return {
    days,
    max: Math.max(...days.flatMap((d) => d.cells)),
    total,
    busiest: total ? days.reduce((best, d, i) => (d.total > days[best].total ? i : best), 0) : null,
    peakHour: total ? hours.indexOf(Math.max(...hours)) : null,
    current: { day: 6, hour: n.getHours() },
  };
}
