import { groupLabel, kfmt } from './contextGroups';

// The data behind FIG.42: one ring per source of context, largest outside,
// a dot per 1k tokens. Dots sit on one pitch, so each ring inward holds
// fewer slots.
const OUTER_SLOTS = 120;
const SLOT_STEP = 12;
const MIN_SLOTS = 12;
const DOT = 1000;

// The breakdown seen before the current one, per session_file, so the figure
// can mark what the last turn added. Only group sizes are kept.
// shortcut: never pruned, a few numbers per session opened; prune on tab close if it grows.
const seen = new Map();

// Null on a session's first breakdown. Asking again with the same breakdown
// (the tooltip reopened) gives the same answer.
export function previousBreakdown(sessionFile, breakdown) {
  if (!sessionFile || !breakdown) return null;
  const slim = { total_tokens: breakdown.total_tokens, groups: breakdown.groups.map(({ group, tokens }) => ({ group, tokens })) };
  const entry = seen.get(sessionFile);
  if (!entry) seen.set(sessionFile, { last: slim, prev: null });
  else if (entry.last.total_tokens !== slim.total_tokens) seen.set(sessionFile, { last: slim, prev: entry.last });
  return seen.get(sessionFile).prev;
}

/**
 * `breakdown` and `prev` as get_context_breakdown returns them; `window` the
 * model's context window; `used` stands in for the total while there is no
 * breakdown yet. Rings come largest first: `slots` on the ring, `dots`
 * filled, the last `gold` of them added since `prev`, `step` the k tokens
 * per dot (`note` says so when it isn't 1).
 */
export function contextRings({ breakdown, prev, window, used }) {
  const total = breakdown?.total_tokens || used || 0;
  const groups = (breakdown?.groups || []).filter((g) => g.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  const big = groups.filter((g) => g.tokens >= DOT);
  const small = groups.filter((g) => g.tokens < DOT);
  const before = prev && new Map(prev.groups.map((g) => [g.group, g.tokens]));

  const rings = big.map((g, i) => {
    const slots = Math.max(OUTER_SLOTS - i * SLOT_STEP, MIN_SLOTS);
    // 1 dot = 1k, or 2k when the group is larger than its ring (doubling again on a 1M window).
    let step = 1;
    while (Math.round(g.tokens / (step * DOT)) > slots) step *= 2;
    const dots = Math.round(g.tokens / (step * DOT));
    const added = before ? Math.max(g.tokens - (before.get(g.group) || 0), 0) : 0;
    // Anything added lights at least one dot, so a gold label never sits on an all-ink ring.
    const gold = added ? Math.min(Math.max(Math.round(added / (step * DOT)), 1), dots) : 0;
    return {
      group: g.group, label: groupLabel(g.group), tokens: g.tokens, value: kfmt(g.tokens),
      slots, dots, gold, added, step, note: step > 1 ? `● = ${step}k` : null,
    };
  });

  const more = small.length
    ? { count: small.length, tokens: small.reduce((n, g) => n + g.tokens, 0), label: `+${small.length} more`, groups: small.map((g) => g.group) }
    : null;

  const ratio = window > 0 ? total / window : null;
  const head = window > 0 ? `context ${Math.round(ratio * 100)}% · ${kfmt(total)} / ${kfmt(window)}` : `context ${kfmt(total)}`;
  const parts = rings.map((r) => `${r.label.toLowerCase()} ${r.value}`);
  if (more) parts.push(more.label);

  return {
    rings, more, used: total, window: window || null, ratio,
    left: window > 0 ? Math.max(window - total, 0) : null,
    added: prev ? Math.max(total - prev.total_tokens, 0) : 0,
    fallback: [head, ...parts].join(' · '),
  };
}
