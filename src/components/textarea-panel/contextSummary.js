const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Everything the prompt carries, in a few words: `14 files + Bugfix`. Kept when the hook uses the context, so the status can still
 * say what went after the selection resets.
 */
export function summarizeContext({ fileCount = 0, elementCount = 0, repoCount = 0, templateTitle }) {
  const parts = [];
  if (fileCount) parts.push(plural(fileCount, 'file'));
  if (elementCount) parts.push(plural(elementCount, 'element'));
  if (repoCount) parts.push(plural(repoCount, 'repo'));
  if (templateTitle) parts.push(templateTitle);
  return parts.join(' + ');
}

/**
 * Pixels per token for a well's token bars ({ tokens, labelWidth } per chip):
 * the largest chip's bar spans its own label, `max` px at most. 0 when no chip knows its tokens.
 */
export function tokenBarScale(chips, max = 120) {
  const top = chips.reduce((a, c) => (c.tokens > (a?.tokens ?? 0) ? c : a), null);
  return top ? Math.min(top.labelWidth, max) / top.tokens : 0;
}
