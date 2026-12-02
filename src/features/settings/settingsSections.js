import { createContext } from 'react';

// Every row of the dialog. Toggle and choice rows render from this through
// ToggleRow and ChoiceRow; custom rows are drawn by hand and only use the
// label/words here. `words` is what the filter matches (label plus synonyms),
// so the search index can't drift from what is shown. `key` names the value
// the row edits; string hints are the default, the dialog passes the dynamic ones.
export const SETTINGS_ROWS = [
  {
    id: 'default-cli', section: 'agent', kind: 'choice', key: 'selectedCli',
    label: 'Default CLI', hint: 'New tabs start with it. Switch this tab\'s CLI from the status bar.',
    words: 'default cli claude code opencode agent new tabs',
  },
  {
    id: 'claude-command', section: 'agent', kind: 'custom', label: 'Claude start command',
    words: 'claude start command launch npx path binary executable custom',
  },
  {
    id: 'agent-voice', section: 'agent', kind: 'choice', key: 'agentVoice',
    label: 'Agent voice',
    hint: 'Plain: brief, simple words, problems flagged with ⚠ (the tab gets a ⚠ until you look). Claude Code only; applies to new launches.',
    words: 'agent voice style tone concise plain simple language talk speak verbose cognitive load',
  },
  {
    id: 'code-comments', section: 'agent', kind: 'choice', key: 'codeComments',
    label: 'Code comments',
    hint: 'Decisions: the agent comments only important, non-obvious decisions; no comments that repeat the code, excuse a hack or are out of date. Claude Code only; applies to new launches.',
    words: 'code comments comment tautology excuse stale decision record adr lint',
  },
  {
    id: 'auto-launch', section: 'agent', kind: 'toggle', key: 'autoLaunchCli',
    label: 'Auto-launch agent',
    hint: 'Start the CLI when a terminal opens or you open a starred project. Off shows a launch key instead.',
    words: 'auto-launch launch starred projects start cli terminal open',
  },
  {
    id: 'launch-on-switch', section: 'agent', kind: 'toggle', key: 'launchOnTabSwitch',
    label: 'Launch on tab switch',
    hint: 'A restored tab starts its agent the first time you switch to it. Off: it waits with a launch plate. Needs auto-launch.',
    words: 'launch on tab switch restored tabs start agent cli switching background',
  },
  {
    id: 'agent-state-hook', section: 'agent', kind: 'toggle', key: 'agentStateHook',
    label: 'Agent state hook',
    hint: 'The agent tells its tab when it is working, needs permission or is done. Off: Lirah guesses from terminal output. Applies to agents launched after the change.',
    words: 'agent state hook hooks plugin working permission done status opencode',
  },
  {
    id: 'compaction-hook', section: 'agent', kind: 'toggle', key: 'compactionHook',
    label: 'Compaction hook',
    hint: 'Lets each Claude Code tab switch on a hook that keeps a grep-first project index fresh for its agent. Applies to agents launched after the change.',
    words: 'compaction hook hooks index grep orchestration plugin',
  },
  {
    id: 'agent-control', section: 'agent', kind: 'toggle', key: 'agentControl',
    label: 'Agent control',
    hint: 'The agent in a tab can change settings, the theme, tabs and startup projects with the lirah command, and Claude Code gets a skill that teaches it. Sandbox, hook and this switch ask you first. The skill applies to agents launched after the change.',
    words: 'agent control lirah cli command settings theme configure',
  },
  {
    id: 'plugins', section: 'agent', kind: 'custom', label: 'Plugins',
    words: 'plugins plugin skills tools folder prompt scripts wrapper cli',
  },
  {
    id: 'startup', section: 'agent', kind: 'custom', label: 'Startup',
    words: 'startup launch open projects restore tabs session boot',
  },
  {
    id: 'keep-context', section: 'agent', kind: 'toggle', key: 'keepFilesAfterSend',
    label: 'Keep attached items after send', hint: 'Attached files, elements and linked repos stay for the next prompt.',
    words: 'keep attached context after send files elements repos',
  },
  {
    id: 'prompt-box', section: 'agent', kind: 'toggle', key: 'promptBoxOnStart',
    label: 'Prompt box on new tabs',
    hint: 'Off: tabs show the one-row Attached pane and you type prompts in the terminal; Claude Code gets what is attached through Lirah\'s hook.',
    words: 'prompt box textarea attached context status composer terminal type',
  },
  {
    id: 'agent-view', section: 'agent', kind: 'toggle', key: 'agentView',
    label: 'Agent view',
    hint: 'Claude Code\'s prompts, replies and tool calls as rows over its terminal. The terminal comes back for permission prompts and questions, and with Alt+G.',
    words: 'agent view chat messages conversation transcript native terminal hide tool calls diff',
  },
  {
    id: 'agent-view-width', section: 'agent', kind: 'choice', key: 'agentViewWidth',
    label: 'Agent view width', hint: 'How wide the centred column of turns is. Full spans the pane.',
    words: 'agent view width column measure narrow medium wide full centre center line length',
  },
  {
    id: 'plan-contexts', section: 'agent', kind: 'custom', label: 'Plan contexts',
    words: 'plan contexts tasks backlog skill grill instructions prompt planning',
  },
  {
    id: 'task-format', section: 'agent', kind: 'custom', label: 'Task formatting prompt',
    words: 'task format formatting prompt user story haiku model rewrite tasks',
  },
  { id: 'theme', section: 'appearance', kind: 'custom', label: 'Theme', words: 'theme colors dark light palette' },
  {
    id: 'title-bar', section: 'appearance', kind: 'toggle', key: 'showTitleBar',
    label: 'Window controls', hint: 'Minimize, maximize and close buttons in the header.',
    words: 'window controls title bar header minimize maximize close chrome',
  },
  {
    id: 'zen-mode', section: 'appearance', kind: 'toggle', key: 'zenMode',
    label: 'Zen mode', hint: 'Hide the panes and top rail. The terminal stays, with a status strip, a bottom line and drawers.',
    words: 'zen mode focus distraction free minimal hide panes chrome',
  },
  {
    id: 'figures', section: 'appearance', kind: 'choice', key: 'figures',
    label: 'Figures', hint: 'Full prints scales and values. Compact keeps the marks only.',
    words: 'figures drawings diagrams compact full calibrated',
  },
  {
    id: 'guilloche', section: 'appearance', kind: 'custom', label: 'Guilloché',
    hint: 'Faint engine-turned lines engraved on the panels. Terminal screens stay plain.',
    words: 'guilloche guilloché engraving pattern regalia royal waves swell current moire moiré tide hatch crosshatch dither bayer texture',
  },
  {
    id: 'scene', section: 'appearance', kind: 'custom', label: 'Scene',
    hint: 'A landscape engraved along the foot of each panel.',
    words: 'scene landscape dunes horizon peaks mountains sea ocean guilloche',
  },
  {
    id: 'lamp-style', section: 'appearance', kind: 'choice', key: 'lampStyle',
    label: 'Lamp style', hint: 'How lamps are drawn. Same colours and states.',
    words: 'lamp style reticle gem cabochon mon crest chrysanthemum royal',
  },
  {
    id: 'scrollback', section: 'terminal', kind: 'choice', key: 'scrollback',
    label: 'Scrollback', hint: 'Lines kept per terminal.',
    words: 'scrollback lines history memory buffer',
  },
  {
    id: 'file-watching', section: 'terminal', kind: 'toggle', key: 'fileWatchingEnabled',
    label: 'File watching',
    words: 'file watching watch refresh files pane disk',
  },
  {
    id: 'auto-commit', section: 'git', kind: 'choice', key: 'autoCommitCli',
    label: 'Auto commit', choiceLabel: 'Auto commit CLI',
    words: 'auto commit cli message agent',
  },
  {
    id: 'commit-prompt', section: 'git', kind: 'custom', label: 'Extra commit instructions',
    words: 'extra commit instructions prompt message',
  },
  {
    id: 'changelog', section: 'git', kind: 'toggle', key: 'autoChangelogEnabled',
    label: 'Auto changelog', hint: 'An agent updates a changelog file after commits or merges.',
    words: 'auto changelog trigger target file cli',
  },
  { id: 'budget', section: 'budget', kind: 'custom', label: 'Token budget', words: 'token budget daily weekly limit cost' },
  {
    id: 'sandbox', section: 'sandbox', kind: 'toggle', key: 'sandboxEnabled',
    label: 'Sandbox', hint: 'Applies to this tab. Turning it on or off restarts the terminal.',
    words: 'sandbox bubblewrap jail isolation security',
  },
  {
    id: 'network', section: 'sandbox', kind: 'toggle', key: 'networkIsolation',
    label: 'Network isolation',
    words: 'network isolation offline block internet',
  },
];

/** A row's config by id. */
export const SETTINGS_ROW = Object.fromEntries(SETTINGS_ROWS.map((r) => [r.id, r]));

// Section index: the rail, the 1–6 keys and the filter all read from this.
// `rows` maps a row id to the words it should match, from SETTINGS_ROWS.
const rowsOf = (section) => Object.fromEntries(
  SETTINGS_ROWS.filter((r) => r.section === section).map((r) => [r.id, r.words]),
);

export const SECTIONS = [
  { id: 'agent', title: 'Agent', blurb: 'Which CLI starts, what a prompt keeps, and the agent hooks.' },
  { id: 'appearance', title: 'Appearance', blurb: 'Theme and window chrome.' },
  { id: 'terminal', title: 'Terminal', blurb: 'Terminal memory and the files pane.' },
  { id: 'git', title: 'Git', blurb: 'Agent-written commit messages and changelog entries.' },
  { id: 'budget', title: 'Budget', blurb: 'Token limits for this project.' },
  { id: 'sandbox', title: 'Sandbox', blurb: 'Run this tab\'s terminal in a bubblewrap jail.' },
].map((s) => ({ ...s, rows: rowsOf(s.id) }));

// The settings filter, for the rows to hide themselves.
export const FilterContext = createContext({ query: '', filtering: false });

export function rowMatches(words, query) {
  return query.split(/\s+/).every((term) => words.includes(term));
}
