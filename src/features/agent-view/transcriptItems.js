// Claude Code transcript records (see `chat_records` in
// src-tauri/src/claude/transcript.rs) as the rows the agent view draws:
//   { kind: 'prompt' | 'text' | 'thinking', text, at }   a prompt that ran a skill has `skill: true`
//   { kind: 'tool', id, name, input, result, isError, at, doneAt }   result null = no answer yet
//   { kind: 'marker', text }
// `at` and `doneAt` are the record's time in ms, undefined when it has none.

// User records Claude Code writes for itself, not prompts the user typed.
const NOT_PROMPTS = ['<local-command-caveat>', '<local-command-stdout>', '<command-name>', '<task-notification>', '<system-reminder>'];
const INTERRUPT = '[Request interrupted by user';
// A skill run as a slash command. A built-in (/clear) opens with <command-name> instead and is no prompt.
const SKILL = /^<command-message>[\s\S]*?<command-name>(\/[^<]+)<\/command-name>(?:\s*<command-args>([\s\S]*?)<\/command-args>)?/;
// Tools that stop for an answer in the TUI without a permission hook.
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode']);

function resultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => (b.type === 'text' ? b.text : b.type === 'image' ? '[image]' : '')).filter(Boolean).join('\n');
}

/** `items` plus the rows for `records`; the same array when there are none. */
export function appendRecords(items, records) {
  if (!records.length) return items;
  const out = items.slice();
  const mark = (text) => {
    if (out.at(-1)?.text !== text || out.at(-1).kind !== 'marker') out.push({ kind: 'marker', text });
  };
  for (const r of records) {
    if (r.isSidechain || r.type === 'skills') continue;
    const at = Date.parse(r.timestamp) || undefined;
    if (r.type === 'system' || r.isCompactSummary) {
      mark('context compacted');
      continue;
    }
    if (r.isMeta) continue;
    const blocks = typeof r.content === 'string' ? [{ type: 'text', text: r.content }] : Array.isArray(r.content) ? r.content : [];
    if (r.type === 'assistant') {
      for (const b of blocks) {
        if (b.type === 'text' && b.text?.trim()) out.push({ kind: 'text', text: b.text, at });
        // Mostly empty: Claude Code stores the signature, rarely the text.
        else if (b.type === 'thinking' && b.thinking?.trim()) out.push({ kind: 'thinking', text: b.thinking, at });
        else if (b.type === 'tool_use') out.push({ kind: 'tool', id: b.id, name: b.name, input: b.input ?? {}, result: null, isError: false, at });
      }
      continue;
    }
    const typed = [];
    let image = false;
    for (const b of blocks) {
      if (b.type === 'tool_result') {
        const i = out.findLastIndex((item) => item.kind === 'tool' && item.id === b.tool_use_id);
        if (i >= 0) out[i] = { ...out[i], result: resultText(b.content), isError: !!b.is_error, doneAt: at };
      } else if (b.type === 'text') typed.push(b.text);
      else if (b.type === 'image') image = true;
    }
    // Claude Code writes "[Image #1]" where the image was attached, so it gets no line of its own unless it is the whole prompt.
    const text = typed.join('\n').trim() || (image ? '[image]' : '');
    const skill = SKILL.exec(text);
    if (skill) {
      out.push({ kind: 'prompt', text: `${skill[1]} ${skill[2] ?? ''}`.trim(), skill: true, at });
      continue;
    }
    if (!text || NOT_PROMPTS.some((tag) => text.startsWith(tag))) continue;
    if (text.startsWith(INTERRUPT)) mark('interrupted');
    else out.push({ kind: 'prompt', text, at });
  }
  return out;
}

// Kept in memory per tab; older turns are trimmed as the transcript grows.
export const MAX_TURNS = 40;

/** Items from the MAX_TURNS-th last prompt on, and how many prompts were cut: `[items, dropped]`. */
export function trimTurns(items, max = MAX_TURNS) {
  let seen = 0;
  for (let i = items.length - 1; i > 0; i--) {
    if (items[i].kind === 'prompt' && ++seen === max) {
      let dropped = 0;
      for (let j = 0; j < i; j++) dropped += items[j].kind === 'prompt';
      return [items.slice(i), dropped];
    }
  }
  return [items, 0];
}

/**
 * Rows as turns: a prompt and what followed it, each stretch of tool calls
 * one `run` step. `{ n, prompt, steps, start, end }`, where a step is
 * `{ key, item }` or `{ key, tools }`. Rows before the first prompt (a
 * resumed session) make a turn 0 with no prompt.
 * `dropped` prompts were trimmed off the front, so numbering starts after them.
 */
export function groupTurns(items, dropped = 0) {
  const turns = [];
  let turn = null;
  let n = dropped;
  items.forEach((item, key) => {
    if (item.kind === 'prompt' || !turn) {
      const prompt = item.kind === 'prompt' ? item : null;
      if (prompt) n += 1;
      turn = { n, prompt, steps: [], start: item.at, end: item.at };
      turns.push(turn);
      if (prompt) return;
    }
    const last = turn.steps.at(-1);
    if (item.kind !== 'tool') turn.steps.push({ key, item });
    else if (last?.tools) last.tools.push(item);
    else turn.steps.push({ key, tools: [item] });
    turn.end = Math.max(turn.end ?? 0, item.doneAt ?? item.at ?? 0) || undefined;
  });
  return turns;
}

const TAG = /^\s*(?:⚠\uFE0F?\s*)?([FR]\d+|Decision|Assumed)(?::\s*|$)/;
/** The label a line of a reply opens with, a flag (`⚠ F1:`), a suggestion (`R1:`), `Decision:` or `Assumed:`: `{ flag, label, rest }`, or null. */
export function replyTag(text) {
  const m = TAG.exec(text);
  return m && { flag: /^F\d/.test(m[1]), label: m[1], rest: text.slice(m[0].length) };
}

/** Lines an edit removed and added: the old and new text minus the lines they share at both ends. */
export function editDelta(before, after) {
  const a = before ? before.split('\n') : [], b = after ? after.split('\n') : [];
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return { removed: a.length - head - tail, added: b.length - head - tail };
}

// Slash commands whose effect shows in the transcript; any other answers in the TUI.
const QUIET_COMMANDS = new Set(['/clear', '/compact']);
/** Whether `text` is a slash command that answers in the TUI (a menu, a readout), not a prompt or a path. */
export function isTuiCommand(text) {
  const m = /^\s*(\/[\w:-]+)(?:\s|$)/.exec(text);
  return !!m && !QUIET_COMMANDS.has(m[1]);
}

/**
 * Whether the agent view covers the terminal. The terminal shows through
 * whenever the answer has to be given in the TUI: a permission prompt, a
 * question, a plan to approve. `waiting` is not one of those: it is also the
 * idle notice. No hook state means Claude's session is not up yet (its
 * startup dialogs are answered in the TUI).
 */
export function showAgentView({ enabled, cli, running, hookState, items, forcedTerminal }) {
  if (!enabled || forcedTerminal || !running || cli !== 'claude-code' || !hookState) return false;
  if (hookState.state === 'permission') return false;
  const last = items.at(-1);
  return !(last?.kind === 'tool' && last.result === null && ASKS.has(last.name));
}
