// FIG numbers are stable: once a figure ships under a number, the number
// stays with it, so docs and commands can cite "FIG.10". Gaps are figures
// that were drawn and dropped (17, 18 unbuilt; 27, 28, 30 dropped in round
// 3; 31 dropped for 33; 12, 26 dropped with job races and worktrees); never
// reuse them.
export const FIGURES = Object.freeze({
  6: { key: 'context', title: 'CONTEXT' },
  9: { key: 'autopilot', title: 'AUTO-PILOT' },
  10: { key: 'sandbox', title: 'SANDBOX' },
  11: { key: 'merge', title: 'AUTO MERGE' },
  13: { key: 'agents', title: 'AGENTS' },
  14: { key: 'budget', title: 'BUDGET' },
  15: { key: 'keys', title: 'KEYS' },
  16: { key: 'chunks', title: 'CHUNKS' },
  19: { key: 'detail', title: 'DETAIL LEVELS' },
  20: { key: 'timeline', title: 'PLAN TIMELINE' },
  21: { key: 'plan-git', title: 'PLAN GIT' },
  22: { key: 'files-by-chunk', title: 'FILES BY CHUNK' },
  23: { key: 'context-sources', title: 'CONTEXT SOURCES' },
  24: { key: 'prompt-cost', title: 'PROMPT COST' },
  25: { key: 'diff-map', title: 'DIFF MAP' },
  29: { key: 'spend-by-model', title: 'SPEND BY MODEL' },
  32: { key: 'files-by-intent', title: 'FILES BY INTENT' },
  33: { key: 'log', title: 'LOG' },
  34: { key: 'features', title: 'FEATURES' },
  35: { key: 'freshness', title: 'FRESHNESS' },
  36: { key: 'feature-files', title: 'FEATURE FILES' },
  37: { key: 'lifecycle', title: 'PLAN LIFECYCLE' },
  38: { key: 'drift', title: 'DRIFT' },
  39: { key: 'carried', title: 'DECISIONS CARRIED' },
  40: { key: 'changes-week', title: 'CHANGES THIS WEEK' },
  41: { key: 'changes-day', title: 'CHANGES THIS DAY' },
  42: { key: 'context-rings', title: 'CONTEXT RINGS' },
  43: { key: 'prompts-week', title: 'WEEK OF PROMPTS' },
  44: { key: 'workspace', title: 'WORKSPACE' },
});

// The FIG number for a figure key, e.g. figNumber('sandbox') === 10.
export function figNumber(key) {
  const hit = Object.entries(FIGURES).find(([, f]) => f.key === key);
  return hit ? Number(hit[0]) : null;
}
