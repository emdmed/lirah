// The slash commands a Claude session offers: its skills, read from the
// transcript's skill listing (see `chat_record` in
// src-tauri/src/claude/transcript.rs), plus a few built-ins. Kept per project,
// across restarts, so the prompt box can hint before the session's first prompt.
// shortcut: the listing is what Claude may call, so a command only the user can run is missing; read the skill folders when that matters.
import { loadJson, saveJson } from '../../lib/storage';

const BUILTINS = {
  clear: 'Start a fresh conversation',
  compact: 'Summarise the conversation to free context',
  context: 'Show what fills the context',
  model: 'Pick the model',
  resume: 'Resume an earlier conversation',
  help: 'List the commands',
};
const MAX_DESCRIPTION = 140;
const MAX_SHOWN = 8;

const lists = new Map(); // project key -> { name: description }
// Claude Code's folder name for a project under ~/.claude/projects.
const keyOf = (projectPath) => projectPath.replace(/[^a-zA-Z0-9]/g, '-');
const storageKey = (key) => `nevo-terminal:skills:${key}`;

function listFor(key) {
  if (!lists.has(key)) lists.set(key, loadJson(storageKey(key), {}));
  return lists.get(key);
}

/** `{ name: description }` from a skill listing: one `- name: description` per skill. */
export function parseSkills(content) {
  const found = {};
  for (const line of typeof content === 'string' ? content.split('\n') : []) {
    const m = /^- ([\w:.-]+)(?:: (.*))?$/.exec(line);
    if (m) found[m[1]] = (m[2] ?? '').slice(0, MAX_DESCRIPTION);
  }
  return found;
}

/** Records the skills a transcript lists. `initial` is the whole list, otherwise what was added since. */
export function noteSkills(sessionFile, content, initial) {
  const found = parseSkills(content);
  const key = sessionFile.split(/[\\/]/).at(-2);
  if (!key || !Object.keys(found).length) return;
  const next = initial ? found : { ...listFor(key), ...found };
  lists.set(key, next);
  saveJson(storageKey(key), next);
}

/** The commands in `list` matching what was typed after the slash, best first: `[{ name, description }]`. */
export function rankSkills(list, typed) {
  const q = typed.toLowerCase();
  // 0: the name starts with it, 1: a part after a colon does, 2: it is inside.
  const rank = (name) => (name.startsWith(q) ? 0 : name.split(':').some((part) => part.startsWith(q)) ? 1 : 2);
  return Object.entries(list)
    .filter(([name]) => name.toLowerCase().includes(q))
    .map(([name, description]) => ({ name, description, rank: rank(name.toLowerCase()) }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .slice(0, MAX_SHOWN)
    .map(({ name, description }) => ({ name, description }));
}

export function matchSkills(projectPath, typed) {
  return rankSkills({ ...BUILTINS, ...listFor(keyOf(projectPath)) }, typed);
}
