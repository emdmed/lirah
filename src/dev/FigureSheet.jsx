import { Fragment, useEffect } from 'react';
import { compactCount, DiffBar } from '../components/instrument/DiffBar';
import { Fig25DiffMap } from '../features/git/Fig25DiffMap';
import { Fig33Log } from '../features/git/Fig33Log';
import { Fig34Features } from '../features/feature-map/Fig34Features';
import { Fig35Freshness } from '../features/feature-map/Fig35Freshness';
import { Fig36FeatureFiles } from '../features/feature-map/Fig36FeatureFiles';
import { Position } from '../components/instrument/Position';
import { useTheme } from '../contexts/ThemeContext';
import { Figure } from '../components/instrument/figure';
import { Fig06Context } from '../components/Fig06Context';
import { Fig13Agents } from '../components/Fig13Agents';
import { FIG15_COMPACT_VIEWBOX, Fig15Drawing, Fig15Keys } from '../components/Fig15Keys';
import { Fig09Loop } from '../features/plans/Fig09Loop';
import { Fig16Chunks } from '../features/plans/Fig16Chunks';
import { Fig20Timeline } from '../features/plans/Fig20Timeline';
import { Fig21PlanGit } from '../features/plans/Fig21PlanGit';
import { Fig22FilesByChunk } from '../features/plans/Fig22FilesByChunk';
import { Fig37Lifecycle, LifecycleKey } from '../features/plans/Fig37Lifecycle';
import { Fig38Drift } from '../features/plans/Fig38Drift';
import { Fig39Carried } from '../features/plans/Fig39Carried';
import { Fig40ChangesWeek } from '../features/worklog/Fig40ChangesWeek';
import { Fig41ChangesDay } from '../features/worklog/Fig41ChangesDay';
import { Fig43PromptsWeek } from '../features/worklog/Fig43PromptsWeek';
import { Fig44Workspace } from '../features/tabs/Fig44Workspace';
import { dayKey } from '../features/worklog/weekGrid';
import { Fig11Merge } from '../features/git/Fig11Merge';
import { Fig14Budget } from '../features/token-budget/Fig14Budget';
import { Fig10Drawing } from '../features/settings/Fig10Sandbox';
import { Fig19Detail } from '../features/file-analysis/Fig19Detail';
import { boundKeysFor } from '../lib/shortcuts';
import { ProgressReadout } from '../features/plans/parts';
import { Span, SpanRuler, SpanScale } from '../components/instrument/Span';
import { Meter } from '../components/instrument/Meter';
import { Fig23Sources } from '../features/token-budget/Fig23Sources';
import { Fig24PromptCost } from '../features/token-budget/Fig24PromptCost';
import { Fig42Rings } from '../features/token-budget/Fig42Rings';
import { Fig29Spend } from '../features/token-budget/Fig29Spend';
import { Fig32FilesByIntent } from '../components/textarea-panel/Fig32FilesByIntent';

// Every FIG drawing with mock data, for eyeballing them across themes.
// Mounted instead of the app when the URL carries `?figs` (dev only, see
// main.jsx); `&theme=<key>` picks the theme on load.

const MIN = 60_000;
const NOW = Date.now();
const ROOT = '/home/enrique/projects/nevo-terminal';
const WT = '/home/enrique/.lirah/plan-worktrees/calibrated-figures-p7k2/nevo-terminal';

const TITLES = [
  'Figure kit tokens', 'Context ruler', 'Auto-pilot loop', 'Sandbox map', 'Merge preview',
  'Race lanes', 'Subagent fan', 'Budget ruler', 'Keyboard plate', 'Chunk ruler',
  'Plan timeline', 'Plan git lanes', 'Files by chunk', 'Detail levels in file chip popover',
];

// Six chunks done with a gap (≈ break) before chunk 4, chunk 7 running,
// chunk 8 skipped, the rest pending.
function makePlan({ allDone = false } = {}) {
  const durs = [6, 11, 4, 23, 8, 9];
  let t = NOW - 140 * MIN;
  const chunks = TITLES.slice(0, 12).map((title, i) => {
    const n = i + 1;
    const c = { id: `c${n}`, n, title, status: 'pending', startedAt: null, doneAt: null, commits: [], commitsByRepo: {} };
    if (allDone || i < durs.length) {
      if (i === 3) t += 18 * MIN; // idle break
      const d = (durs[i] ?? 7) * MIN;
      c.status = 'implemented';
      c.startedAt = t;
      c.doneAt = t + d;
      c.commits = [`sha${n}`];
      c.commitsByRepo = { [ROOT]: [`sha${n}`] };
      t += d + 30_000;
    } else if (i === 6) {
      c.status = 'in-progress';
      c.startedAt = NOW - 7 * MIN;
      c.tabId = 't1';
    } else if (i === 7) {
      c.status = 'skipped';
    }
    return c;
  });
  return {
    id: 'p7k2',
    slug: 'calibrated-figures',
    title: 'Calibrated figures, plan A: draw',
    repoRoot: ROOT,
    clearBetweenChunks: false,
    createdAt: NOW - 150 * MIN,
    git: {
      worktrees: true,
      branch: 'plan/calibrated-figures-plan-a-draw',
      repos: [{ root: ROOT, base: 'main', workPath: WT, prepared: true }],
      workDir: WT,
      preparedAt: NOW - 145 * MIN,
    },
    autopilot: allDone
      ? { status: 'done', tabId: 't1', startedAt: NOW - 141 * MIN, endedAt: t }
      : { status: 'running', tabId: 't1', startedAt: NOW - 141 * MIN, nudged: false },
    chunks,
  };
}

// A run that just started: chunk 1 live for 14s, nothing committed, worked in
// place on a long base branch, fresh context per chunk.
function makeStartPlan() {
  const chunks = TITLES.slice(0, 12).map((title, i) => ({
    id: `s${i + 1}`, n: i + 1, title, status: i === 0 ? 'in-progress' : 'pending',
    startedAt: i === 0 ? NOW - 14_000 : null, doneAt: null, commits: [], commitsByRepo: {}, tabId: i === 0 ? 't1' : undefined,
  }));
  return {
    id: 'p0m5', slug: 'improvement-plan', title: 'Improvement plan — agentic orchestration workflows', repoRoot: ROOT,
    clearBetweenChunks: true, createdAt: NOW - 5 * MIN,
    git: { worktrees: false, branch: 'plan/improvement-plan-agentic-orche', repos: [{ root: ROOT, base: 'fix/hooks-hardening', prepared: true }], workDir: ROOT, preparedAt: NOW - MIN },
    autopilot: { status: 'running', tabId: 't1', startedAt: NOW - 15_000, nudged: false },
    chunks,
  };
}

const PLAN = makePlan();
const PLAN_START = makeStartPlan();
const PLAN_DONE = makePlan({ allDone: true });
// Auto-pilot turned off with chunk 7 sent but never committed: the stuck state.
const PLAN_STUCK = {
  ...PLAN,
  autopilot: { status: 'off', tabId: 't1', startedAt: PLAN.autopilot.startedAt },
  chunks: PLAN.chunks.map((c) => (c.status === 'in-progress' ? { ...c, needsCommit: true } : c)),
};
// FIG 37: a repo's plans over a week: merged, waiting on review, building, shelved, just planned.
const DAY = 86_400_000;
const lifePlan = (title, planned, chunks, extra = {}) => ({
  id: title, title, createdAt: Date.now() - planned * DAY,
  chunks: chunks.map(([s, d], i) => ({ n: i + 1, commits: d == null ? [] : ['c'], status: d == null ? 'in-progress' : 'implemented', startedAt: Date.now() - s * DAY, doneAt: d == null ? undefined : Date.now() - d * DAY })),
  ...extra,
});
const LIFECYCLE_PLANS = [
  lifePlan('Plans: review fixes', 7, [[6.5, 6], [6, 4.8]], { merged: { at: Date.now() - 4.5 * DAY } }),
  lifePlan('Zen mode drawers', 5, [[4, 3], [3, 2.2]], { pr: { number: 41, state: 'OPEN', createdAt: new Date(Date.now() - 2 * DAY).toISOString() } }),
  lifePlan('File tree marks', 3, [[2.5, 1.5], [1, null]]),
  lifePlan('Elvish nuggets', 4, [[3.5, 3]], { shelved: true }),
  lifePlan('Lyre logo', 0.4, []),
  lifePlan('Plans: give every chunk a decision trail', 6, [[5.5, 5.2]], { merged: { at: Date.now() - 5 * DAY }, shelved: true }),
];

const LIVE = PLAN.chunks.find((c) => c.status === 'in-progress');

const FILES = {
  loading: false,
  byRepo: {
    c1: { [ROOT]: ['src/components/instrument/figure/kit.jsx', 'src/index.css'] },
    c2: { [ROOT]: ['src/components/Fig06Context.jsx', 'src/components/instrument/figure/kit.jsx'] },
    c3: { [ROOT]: ['src/features/plans/Fig09Loop.jsx', 'src/index.css'] },
    c4: { [ROOT]: ['src/features/settings/Fig10Sandbox.jsx', 'src/components/instrument/figure/kit.jsx', 'src/index.css'] },
    c5: { [ROOT]: ['src/features/git/Fig11Merge.jsx', 'src/features/git/MergeDialog.jsx'] },
    c6: { [ROOT]: ['src/components/instrument/figure/registry.js', 'src/components/instrument/figure/index.js', 'src/lib/formatDuration.js', 'src/hooks/useTick.js', 'CHANGELOG.md', 'DESIGN.md'] },
  },
};

// FIG 38: chunk 3 swept 14 files for a 2-file plan; chunk 4 missed one of its planned files.
const driftChunk = (n, title, files, mins) => ({ id: `d${n}`, n, title, status: 'implemented', files, prompts: [{ at: NOW - 60 * MIN }], doneAt: NOW - (60 - mins) * MIN });
const DRIFT_PLAN = { chunks: [
  driftChunk(1, 'driftByChunk pure module', ['src/a.js', 'src/a.test.js'], 9),
  driftChunk(2, 'Figure in plan detail', ['src/b.jsx', 'src/c.js', 'DESIGN.md'], 14),
  driftChunk(3, 'Rename every figure prop', ['src/d.jsx', 'src/e.js'], 41),
  driftChunk(4, 'Docs and QA recipe', ['README.md', 'qa/index.md', 'qa/drift.md'], 6),
] };
const DRIFT_FILES = { loading: false, byRepo: {
  d1: { [ROOT]: ['src/a.js', 'src/a.test.js'] },
  d2: { [ROOT]: ['src/b.jsx', 'src/c.js', 'DESIGN.md', 'src/index.css'] },
  d3: { [ROOT]: ['src/d.jsx', 'src/e.js', ...Array.from({ length: 12 }, (_, i) => `src/fig/f${i}.jsx`)] },
  d4: { [ROOT]: ['README.md', 'qa/index.md', 'package.json'] },
} };

// FIG 39: D1 carried by chunks 2 and 4, D2 by 3; D3 was built on by nothing.
const CARRIED_PLAN = { chunks: [
  { n: 1, title: 'driftByChunk pure module', status: 'implemented', decisions: ['D1: overshootChunk takes rows'], buildsOn: [] },
  { n: 2, title: 'Figure in plan detail', status: 'implemented', decisions: ['D2: figures live in plans/', 'D3: compact shows text'], buildsOn: ['D1'] },
  { n: 3, title: 'Record Builds on per chunk', status: 'implemented', decisions: [], buildsOn: ['D2'] },
  { n: 4, title: 'Docs and QA recipe', status: 'pending', decisions: [], buildsOn: ['D1'] },
] };

const TOKEN_USAGE = {
  session_id: '5f3a9c21-8e0b-4d6f-a1c2-77b0e4d19c3e',
  model: 'claude-opus-4-1',
  context_tokens: 86_400,
  last_cache_read_tokens: 71_200,
  last_cache_creation_tokens: 9_100,
  last_input_tokens: 6_100,
};

const SPEC = {
  writable: ['/home/enrique', ROOT],
  protected: ['/home/enrique/.ssh', '/home/enrique/.gnupg', '/home/enrique/.aws', '/home/enrique/.config/gh', '/home/enrique/.netrc', '/home/enrique/.docker', '/home/enrique/.kube'],
  tmp_private: true,
  unshare: ['pid', 'ipc', 'uts'],
  cleared_env: true,
  env_passthrough: ['PATH', 'HOME', 'TERM', 'LANG', 'EDITOR'],
  net_isolated: true,
};

const MERGE = {
  ff: false,
  behind: 2,
  commits: Array.from({ length: 11 }, (_, i) => `sha${i}`),
  diffStat: { files: 14, added: 820, removed: 96 },
  switchNeeded: true,
  mergeDir: ROOT,
  featureWorktree: WT,
};
const MERGE_FF = { ff: true, behind: 0, commits: ['a', 'b', 'c', 'd'], diffStat: { files: 3, added: 41, removed: 7 }, switchNeeded: false, mergeDir: ROOT };

const iso = (t) => new Date(t).toISOString();
const AGENTS = [
  { agent_id: 'a1b2c3d4e5', description: 'Audit figure colours in light themes', status: 'running', started_at: iso(NOW - 4 * MIN), last_activity: iso(NOW - 5000), last_tool: 'Read', message_count: 14 },
  { agent_id: 'b2c3d4e5f6', description: 'Find every hard-coded hex in src/components', status: 'running', started_at: iso(NOW - 2 * MIN), last_activity: iso(NOW - 9000), last_tool: 'Grep', message_count: 6 },
  { agent_id: 'c3d4e5f6a7', description: 'Check the live star glow', status: 'done', started_at: iso(NOW - 12 * MIN), last_activity: iso(NOW - 6 * MIN), last_tool: 'Bash', message_count: 22 },
  { agent_id: 'd4e5f6a7b8', description: 'Measure fallback widths', status: 'done', started_at: iso(NOW - 20 * MIN), last_activity: iso(NOW - 15 * MIN), last_tool: 'Edit', message_count: 9 },
];

const today = new Date();
today.setHours(15, 20, 0, 0);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const BUDGET_ROWS = [{ date: ymd(today), billable_input_tokens: 820_000, billable_output_tokens: 300_000 }];

const LEVELS = { whole: 3400, symbols: 180, signatures: 620, skeleton: 1500 };

function fig15Height(mod) {
  const n = boundKeysFor(mod).length;
  return Math.max(142 + 24, 34 + 12 + Math.max(0, n - 1) * 18) + 30;
}

const LOG_NOW = Date.UTC(2026, 10, 2, 12);
const LOG = [
  { hash: 'aefa48e', time: LOG_NOW - 40 * 60e3, subject: "fix(plans): put loop figure's next target on second line" },
  { hash: 'a04d98e', time: LOG_NOW - 3 * 3600e3, subject: 'chore: bump version to 0.5.3' },
  { hash: '437bbfa', time: LOG_NOW - 26 * 3600e3, subject: 'feat(calibrated): update figures in place and patch only changed svg parts' },
  { hash: 'ab6157f', time: LOG_NOW - 2 * 86400e3, subject: 'fix(calibrated): let a running replay finish before redrawing CalRecipe' },
];
const fb = (text) => <div className="font-mono text-[11px] text-muted-foreground">[fallback] {text}</div>;

// Each figure as a render function, so the narrow row can reuse it.
// FIG 40: three features over the week ending today, two releases.
const WEEK = Array.from({ length: 7 }, (_, i) => dayKey(NOW - (6 - i) * 1440 * MIN));
const weekChange = (cells) => ({ days: Object.fromEntries(cells.map((n, i) => [WEEK[i], n]).filter(([, n]) => n)) });
const WEEK_FEATURES = [
  { id: 'plans', name: 'Plans', added: 1240, removed: 310, changes: [weekChange([0, 4, 9, 2, 0, 6, 3])] },
  { id: 'tabs', name: 'Tabs and tab row', added: 420, removed: 180, changes: [weekChange([2, 0, 0, 5, 1, 0, 0])] },
  { id: null, name: 'No feature', added: 30, removed: 4, changes: [weekChange([0, 0, 1, 0, 0, 0, 2])] },
];
// FIG 41: today's lanes, a release between two changes.
const H = 60 * MIN;

// FIG.43's week: a few prompts each working hour, more mid-afternoon, a quiet weekend.
const WEEK_PROMPTS = Array.from({ length: 7 }, (_, d) =>
  Array.from({ length: 24 }, (_, h) =>
    Array.from({ length: h < 9 || h > 20 ? 0 : ((d * 7 + h * 3) % 5) + (h === 15 ? 4 : 0) }, () => ({ at: new Date(NOW - d * DAY).setHours(h, 30) })),
  ),
).flat(2);
const dayChange = (id, start, end, turns) => ({ id, start: NOW - start * H, end: NOW - end * H, turns, days: { [WEEK[6]]: turns }, files: [], prompts: [] });
const DAY_FEATURES = [
  { id: 'plans', name: 'Plans', changes: [dayChange('p1', 5.5, 3.6, 4), dayChange('p2', 1.2, 0.3, 3)] },
  { id: 'tabs', name: 'Tabs and tab row', changes: [dayChange('t1', 4.8, 4.8, 1)] },
];
const DAY_TITLES = { p1: 'Drift figure in plan detail', p2: 'Decisions carried', t1: 'Fix tab close' };
const WEEK_RELEASES = [{ tag: 'v0.9.3', at: NOW - 4 * 1440 * MIN }, { tag: 'v0.9.4', at: NOW - 60 * MIN }];

// FIG 44: one tab waiting, one working, the rest carrying diffs or clean.
const ORBIT_TABS = [
  { id: 'a', name: 'Alkor', lines: 18_000, state: null },
  { id: 'b', name: 'nevo-terminal', lines: 420, state: 'live' },
  { id: 'c', name: 'calibrated', lines: 12_000, state: 'wait' },
  { id: 'd', name: 'docs', lines: 0, state: null },
  { id: 'e', name: 'site', lines: 36, state: null },
];
const ORBIT_MANY = Array.from({ length: 20 }, (_, i) => ({ id: `m${i}`, name: `tab ${i + 1}`, lines: i % 3 ? 10 ** (i % 5) : 0, state: i === 4 ? 'live' : null }));

const FIGS = [
  { n: 6, w: 400, paper: 'var(--ins-raised)', el: () => <Fig06Context tokenUsage={TOKEN_USAGE} fallback={fb('context 86k / 200k')} /> },
  { n: 9, w: 480, paper: 'var(--ins-well)', el: () => <Fig09Loop plan={PLAN} pos={{ chunk: LIVE, index: 7, total: 11 }} elapsed="41m" fallback={fb('auto-pilot chunk 7/11')} /> },
  { n: 10, w: 460, el: () => <Fig10Drawing spec={SPEC} tabName="nevo-terminal" paper="var(--ins-panel)" fallback={fb('sandbox: / ro, ~ rw')} /> },
  { n: 11, w: 640, el: () => <Fig11Merge feature="plan/calibrated-figures-plan-a-draw" base="main" plan={MERGE} fallback={fb('merge commit, 11 commits')} /> },
  { n: '11b', w: 640, el: () => <Fig11Merge feature="fix/glow" base="main" plan={MERGE_FF} fallback={fb('fast-forward, 4 commits')} /> },
  { n: 13, w: 300, paper: 'var(--color-sidebar, var(--ins-panel))', el: () => <Fig13Agents agents={AGENTS} now={NOW} onDismiss={() => {}} onOpenList={() => {}} renderCard={() => null} fallback={fb('2 subagents running')} /> },
  { n: 14, w: 380, el: () => <Fig14Budget kind="daily" limit={2_000_000} used={1_120_000} rows={BUDGET_ROWS} now={today} fallback={fb('daily 56%')} /> },
  { n: '14w', w: 380, el: () => <Fig14Budget kind="weekly" limit={10_000_000} used={9_700_000} rows={[]} fallback={fb('weekly 97%')} /> },
  { n: 15, w: 520, el: () => <Fig15Keys /> },
  {
    n: '15s', w: 520, el: () => (
      <Figure fig="keys" title="HOLD ^⇧" viewBox={`0 0 520 ${fig15Height('ctrl+shift')}`} compactViewBox={FIG15_COMPACT_VIEWBOX} paper="var(--ins-panel)">
        <Fig15Drawing mod="ctrl+shift" />
      </Figure>
    ),
  },
  { n: 16, w: 480, paper: 'var(--ins-well)', el: () => <Fig16Chunks plan={PLAN} label="chunks" fallback={fb('▮▮▮▮▮▮▯▯▯▯▯▯')} /> },
  { n: '9s', w: 520, paper: 'var(--ins-well)', el: () => <Fig09Loop plan={PLAN_START} pos={{ chunk: PLAN_START.chunks[0], index: 1, total: 12 }} elapsed="14s" fallback={fb('auto-pilot chunk 1/12')} /> },
  { n: '20s', w: 520, el: () => <Fig20Timeline plan={PLAN_START} fallback={fb('timeline: 0/12')} /> },
  { n: '21s', w: 520, el: () => <Fig21PlanGit plan={PLAN_START} fallback={fb('plan/… · in place')} /> },
  { n: 20, w: 560, el: () => <Fig20Timeline plan={PLAN} fallback={fb('timeline: elapsed 2h')} /> },
  { n: '20x', w: 520, el: () => <Fig20Timeline plan={PLAN_STUCK} fallback={fb('timeline: stuck')} /> },
  { n: '20xn', w: 300, el: () => <Fig20Timeline plan={PLAN_STUCK} fallback={fb('timeline: stuck')} /> },
  { n: '20d', w: 560, el: () => <Fig20Timeline plan={PLAN_DONE} fallback={fb('timeline: complete')} /> },
  { n: 21, w: 480, el: () => <Fig21PlanGit plan={PLAN} fallback={fb('plan/… · 6 commits')} /> },
  { n: '21d', w: 480, el: () => <Fig21PlanGit plan={PLAN_DONE} fallback={fb('plan/… · ready')} /> },
  { n: 37, w: 1100, paper: 'var(--ins-raised)', el: () => <div className="flex flex-col gap-3"><Fig37Lifecycle plans={LIFECYCLE_PLANS} /><LifecycleKey /></div> },
  { n: 22, w: 360, el: () => <Fig22FilesByChunk plan={PLAN} files={FILES} /> },
  { n: 38, w: 520, el: () => <Fig38Drift plan={DRIFT_PLAN} files={DRIFT_FILES} /> },
  { n: 39, w: 520, el: () => <Fig39Carried plan={CARRIED_PLAN} /> },
  { n: 40, w: 660, el: () => <Fig40ChangesWeek features={WEEK_FEATURES} talk={{ [WEEK[6]]: 3 }} releases={WEEK_RELEASES} range={{ from: WEEK[0], to: WEEK[6] }} /> },
  { n: 41, w: 660, el: () => <Fig41ChangesDay features={DAY_FEATURES} talk={{ [WEEK[6]]: 3 }} releases={[{ tag: 'v0.9.4', at: NOW - 2 * H }]} titles={DAY_TITLES} day={WEEK[6]} /> },
  { n: 43, w: 318, el: () => <Fig43PromptsWeek entries={WEEK_PROMPTS} now={NOW} /> },
  { n: '43n', w: 200, el: () => <Fig43PromptsWeek entries={WEEK_PROMPTS} now={NOW} /> },
  { n: 44, w: 320, el: () => <Fig44Workspace tabs={ORBIT_TABS} workspace="main" width={320} /> },
  { n: '44s', w: 236, el: () => <Fig44Workspace tabs={ORBIT_TABS.slice(0, 3)} workspace="main" width={236} /> },
  { n: '44m', w: 320, el: () => <Fig44Workspace tabs={ORBIT_MANY} workspace="main" width={320} /> },
  { n: 19, w: 360, el: () => <Fig19Detail name="Fig20Timeline.jsx" lineCount={284} levels={LEVELS} chosen="signatures" defaultLevel="skeleton" paper="var(--ins-panel)" /> },
  { n: '19k', w: 240, el: () => <Fig19Detail name="Fig20Timeline.jsx" lineCount={284} levels={LEVELS} chosen="skeleton" defaultLevel="skeleton" paper="var(--ins-panel)" /> },
];

// Narrow copies: full figures fall back (or render nothing, FIG 19) at 170px;
// compact forms with a smaller floor still draw.
const NARROW = 170;

function Card({ fig, width }) {
  return (
    <div
      data-fig={fig.n}
      className="border border-[var(--ins-edge,#888)] p-3"
      style={{ width: width + 26, background: fig.paper ?? 'var(--ins-panel)' }}
    >
      <div className="mb-1 font-mono text-[11px] text-muted-foreground">FIG {fig.n} · {width}px</div>
      {fig.el()}
    </div>
  );
}

export function FigureSheet() {
  const { currentTheme, themes, changeTheme } = useTheme();

  // `?figs&theme=flexoki` picks the theme for headless screenshots.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('theme');
    if (t && themes[t]) changeTheme(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-[var(--ins-gutter)] p-4 text-xs font-mono text-foreground">
      <div className="mb-4 flex items-center gap-3">
        <span className="ins-legend">Figure sheet</span>
        <select
          value={currentTheme}
          onChange={(e) => changeTheme(e.target.value)}
          className="ins-well px-2 py-1 text-foreground"
        >
          {Object.entries(themes).map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}
        </select>
      </div>

      <div className="flex flex-wrap items-start gap-3">
        {FIGS.map((f) => <Card key={f.n} fig={f} width={f.w} />)}
      </div>

      <div className="mb-2 mt-6 ins-legend">Round 3 · lane A</div>
      <div className="flex flex-wrap items-start gap-3">
        {FIGS_A.map((f) => <Card key={f.n} fig={f} width={f.w} />)}
      </div>

      <div className="mb-2 mt-6 ins-legend">Narrow ({NARROW}px): fallbacks</div>
      <div className="flex flex-wrap items-start gap-3">
        {[...FIGS, ...FIGS_A].map((f) => <Card key={f.n} fig={f} width={NARROW} />)}
      </div>

      <div className="mb-2 mt-6 ins-legend">Round 3 · lane C</div>
      <div className="flex flex-wrap items-start gap-3">
        {LANE_C.map((f) => <Card key={f.n} fig={f} width={f.w} />)}
      </div>
      <LaneB />
    </div>
  );
}

// round 3 · lane C
const progress = (plan) => {
  const active = plan.chunks.filter((c) => c.status !== 'skipped');
  return { done: active.filter((c) => c.status === 'implemented').length, total: active.length };
};
const PLAN_LONG = {
  ...PLAN,
  chunks: Array.from({ length: 40 }, (_, i) => ({ id: `l${i}`, n: i + 1, status: i < 23 ? 'implemented' : i === 23 ? 'in-progress' : 'pending' })),
};
const PLAN_PAUSED = { ...PLAN, autopilot: { ...PLAN.autopilot, status: 'paused', chunkId: LIVE.id } };
const P4 = (plan, paper) => () => <ProgressReadout plan={plan} {...progress(plan)} paper={paper} />;
const LANE_C = [
  { n: 'P4 running', w: 300, el: P4(PLAN) },
  { n: 'P4 needs you', w: 300, el: P4(PLAN_STUCK) },
  { n: 'P4 paused', w: 300, paper: 'var(--ins-well)', el: P4(PLAN_PAUSED, 'var(--ins-well)') },
  { n: 'P4 done', w: 300, el: P4(PLAN_DONE) },
  { n: 'P4 40 chunks', w: 300, el: P4(PLAN_LONG) },
  { n: 'P4 narrow', w: 120, el: P4(PLAN_LONG) },
  { n: 'P6 job list', w: 256, el: () => <SpanList rows={SPAN_JOBS} /> },
  { n: 'P6 chunk rows', w: 300, el: () => <SpanList rows={SPAN_CHUNKS} /> },
  { n: 'P6 one job', w: 256, el: () => <SpanList rows={SPAN_JOBS.slice(0, 1)} /> },
];

const SPAN_JOBS = [
  { name: 'pagination', startedAt: NOW - 30 * MIN, endedAt: NOW - 30 * MIN + 252_000 },
  { name: 'rate-limit', startedAt: NOW - 20 * MIN, endedAt: NOW - 20 * MIN + 760_000 },
  { name: 'docs-sweep', startedAt: NOW - 125_000, tone: 'live' },
  { name: 'flaky test', startedAt: NOW - 9 * MIN, endedAt: NOW - 6 * MIN, tone: 'fault' },
];
const SPAN_CHUNKS = PLAN.chunks
  .filter((c) => c.status === 'implemented')
  .map((c) => ({ name: `${c.n}  ${c.title}`, startedAt: c.startedAt, endedAt: c.doneAt }));
function SpanList({ rows }) {
  const items = rows.map((r) => ({ startedAt: r.startedAt, endedAt: r.endedAt, running: r.tone === 'live' }));
  return (
    <SpanScale items={items}>
      <SpanRuler className="flex justify-end" />
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2 py-1 text-[11px]">
          <span className="min-w-0 flex-1 truncate">{r.name}</span>
          <Span startedAt={r.startedAt} endedAt={r.endedAt} tone={r.tone} />
        </div>
      ))}
    </SpanScale>
  );
}

// round 3 · lane B
// P5 diff pair, FIG 25 diff map, FIG 31 subject ruler, P3 position. Each
// renders in the mode the figures setting holds (localStorage
// lirah:settings:v1 → figures: full | compact).

const DIFF_ROWS = [
  { host: 'job', added: 184, removed: 20, side: 48 },
  { host: 'tab row', added: 146_812, removed: 3_020, side: 24, fmt: compactCount },
  { host: 'file', added: 12, removed: 3, side: 16 },
  { host: 'file', added: 0, removed: 41, side: 16 },
  { host: 'auto commit', added: 1_204, removed: 388, side: 64 },
];

// TabRow.jsx: 412 rows, four changes, one note, rows 100–160 on screen.
const MAP = {
  totalLines: 412,
  chunks: [
    { start: 33, end: 40, added: 6, removed: 2, from: 34, to: 41 },
    { start: 117, end: 130, added: 11, removed: 0, from: 118, to: 131 },
    { start: 259, end: 265, added: 0, removed: 4, from: 260, to: 266 },
    { start: 339, end: 351, added: 9, removed: 3, from: 340, to: 352 },
  ],
  folds: [{ start: 0, end: 29 }, { start: 44, end: 113 }, { start: 134, end: 255 }, { start: 269, end: 335 }, { start: 355, end: 411 }],
  view: { start: 100, end: 160 },
  notes: [{ id: 'n1', row: 119, from: 120, to: 128, note: 'keep caret on rename' }],
};
// 40 small changes: labels for the largest, the rest counted.
const MAP_BUSY = {
  totalLines: 1800,
  chunks: Array.from({ length: 40 }, (_, i) => ({
    start: i * 44 + 10, end: i * 44 + 12 + (i % 5), added: 1 + ((i * 7) % 23), removed: (i * 3) % 5, from: i * 44 + 11, to: i * 44 + 13 + (i % 5),
  })),
  folds: [],
  view: { start: 900, end: 940 },
  notes: [{ id: 'n2', row: 400, from: 401, to: 401, note: 'this branch never runs on Windows, drop it' }],
};

const POSITIONS = [
  { host: 'diff · files', index: 2, count: 7 },
  { host: 'race · files', index: 0, count: 2 },
  { host: 'markdown', index: 8, count: 12 },
  { host: 'markdown · 24', index: 23, count: 24 },
  { host: 'search', index: 11, count: 140, width: 72 },
  { host: 'files pane', index: 412, count: 1830, width: 48 },
];

function LaneBCard({ title, width, children }) {
  return (
    <div className="border border-[var(--ins-edge,#888)] p-3" style={{ width: width + 26, background: 'var(--ins-panel)' }}>
      <div className="mb-2 font-mono text-[11px] text-muted-foreground">{title} · {width}px</div>
      {children}
    </div>
  );
}

function LaneB() {
  return (
    <>
      <div className="mb-2 mt-6 ins-legend">Round 3 · lane B</div>
      <div data-lane="b" className="flex flex-wrap items-start gap-3">
        <LaneBCard title="P5 diff pair" width={360}>
          <div className="grid grid-cols-[90px_1fr] items-center gap-y-2">
            {DIFF_ROWS.map((r, i) => (
              <Fragment key={i}>
                <span className="text-muted-foreground">{r.host}</span>
                <span className="flex"><DiffBar added={r.added} removed={r.removed} side={r.side} fmt={r.fmt} /></span>
              </Fragment>
            ))}
          </div>
        </LaneBCard>
        <LaneBCard title="FIG 25 diff map" width={220}>
          <Fig25DiffMap {...MAP} onJump={() => {}} onRemoveNote={() => {}} />
        </LaneBCard>
        <LaneBCard title="FIG 25 busy" width={220}>
          <Fig25DiffMap {...MAP_BUSY} height={260} onJump={() => {}} onRemoveNote={() => {}} />
        </LaneBCard>
        <LaneBCard title="FIG 25 narrow host" width={26}>
          <Fig25DiffMap {...MAP} marksOnly />
        </LaneBCard>
        <LaneBCard title="FIG 33 log" width={680}>
          <div className="flex flex-col gap-4">
            <Fig33Log subject="feat(jobs): draw overlaps as a files-by-job grid" max={72} commits={LOG} branch="main" now={LOG_NOW} fallback={fb('subject 48/72')} />
            <Fig33Log subject="fix(terminal): paste plan prompts with bracketed paste and clear the screen on launch" max={72} commits={LOG} branch="main" now={LOG_NOW} fallback={fb('subject 84/72')} />
            <Fig33Log subject="chore: initial commit" max={72} fallback={fb('subject 21/72')} />
          </div>
        </LaneBCard>
        <LaneBCard title="P3 position" width={300}>
          <div className="grid grid-cols-[110px_1fr] items-center gap-y-2">
            {POSITIONS.map((p) => (
              <Fragment key={p.host}>
                <span className="text-muted-foreground">{p.host}</span>
                <span className="flex"><Position index={p.index} count={p.count} width={p.width} /></span>
              </Fragment>
            ))}
          </div>
        </LaneBCard>
        <LaneBCard title="FIG 33 narrow" width={170}>
          <Fig33Log subject="feat(jobs): draw overlaps as a files-by-job grid" max={72} commits={LOG} fallback={fb('subject 48/72')} />
        </LaneBCard>
      </div>
    </>
  );
}
// round 3 · lane A
const BREAKDOWN = {
  total_tokens: 46_000,
  groups: [
    { group: 'results', tokens: 15_600 }, { group: 'unlogged', tokens: 9_700 }, { group: 'thinking', tokens: 8_300 },
    { group: 'calls', tokens: 6_400 }, { group: 'reminders', tokens: 3_700 }, { group: 'replies', tokens: 1_200 },
    { group: 'prompts', tokens: 700 }, { group: 'images', tokens: 400 },
  ],
  items: [
    { group: 'results', kind: 'Read', label: `${ROOT}/src/components/TabRow.jsx`, tokens: 4_100 },
    { group: 'results', kind: 'Bash', label: 'npm test', tokens: 2_600 },
  ],
};
const BREAKDOWN_SMALL = {
  total_tokens: 12_400,
  groups: [{ group: 'unlogged', tokens: 9_800 }, { group: 'prompts', tokens: 1_900 }, { group: 'replies', tokens: 700 }],
  items: [{ group: 'prompts', kind: 'Prompt', label: '', tokens: 1_200 }],
};
// 124k of 200k, 12k of it from the last turn; tool results outgrow their ring (● = 2k).
const BREAKDOWN_RINGS = {
  total_tokens: 124_000,
  groups: [
    { group: 'results', tokens: 62_000 }, { group: 'thinking', tokens: 21_000 }, { group: 'unlogged', tokens: 17_600 },
    { group: 'calls', tokens: 12_400 }, { group: 'reminders', tokens: 6_300 }, { group: 'replies', tokens: 3_600 },
    { group: 'prompts', tokens: 700 }, { group: 'images', tokens: 400 },
  ],
  items: [],
};
const BREAKDOWN_RINGS_PREV = {
  total_tokens: 112_000,
  groups: [
    { group: 'results', tokens: 54_000 }, { group: 'thinking', tokens: 18_500 }, { group: 'unlogged', tokens: 17_600 },
    { group: 'calls', tokens: 11_400 }, { group: 'reminders', tokens: 6_300 }, { group: 'replies', tokens: 3_100 },
    { group: 'prompts', tokens: 700 }, { group: 'images', tokens: 400 },
  ],
};
const PROMPT_PARTS = [
  { id: 'typed', name: 'your prompt', tokens: 180 },
  { id: 'files', name: 'files', detail: '4', tokens: 1_920 },
  { id: 'template', name: 'template', detail: 'bugfix', tokens: 140 },
  { id: 'system', name: 'agent system', tokens: 500 },
];
const PROMPT_MANY = [
  { id: 'typed', name: 'your prompt', tokens: 620 },
  { id: 'repos', name: 'linked repos', detail: '2', tokens: 90 },
  { id: 'files', name: 'files', detail: '12', tokens: 4_300 },
  { id: 'elements', name: 'elements', detail: '3', tokens: 760 },
  { id: 'template', name: 'template', detail: 'refactor', tokens: 210 },
  { id: 'patterns', name: 'patterns', detail: '2', tokens: 340 },
  { id: 'system', name: 'agent system', tokens: 500 },
];
const SPEND = [
  { name: 'Opus 4.5', cost: 41.2, tokens: 9_820_400 },
  { name: 'Sonnet 4.5', cost: 12.8, tokens: 6_140_200 },
  { name: 'Haiku 4.5', cost: 1.1, tokens: 1_310_700 },
];
const SPEND_MANY = [
  ...SPEND,
  { name: 'Opus 4.1', cost: 0.42, tokens: 80_000 },
  { name: 'Sonnet 4', cost: 0.18, tokens: 61_000 },
];
const intentFiles = (edit, read, copy) => {
  const files = new Set();
  const states = new Map();
  const add = (n, state, tag) => {
    for (let i = 0; i < n; i++) {
      const p = `${ROOT}/src/${tag}${i}.jsx`;
      files.add(p);
      if (state) states.set(p, state);
    }
  };
  add(edit, null, 'e');
  add(read, 'do-not-modify', 'r');
  add(copy, 'use-as-example', 'c');
  return { selectedFiles: files, fileStates: states };
};
const FILES_12 = intentFiles(8, 3, 1);
const FILES_30 = intentFiles(19, 9, 2);
const FILES_ALL = intentFiles(7, 0, 0);
const pinnedSample = (id, name, n) => ({ id, name, files: Array.from({ length: n }, (_, i) => `src/${id}/f${i}.js`) });
const PINNED_SMALL = [pinnedSample('ipc', 'IPC bridge', 5), pinnedSample('plans', 'Plans', 4)];
const PINNED_OVER = [pinnedSample('terminal', 'Terminal', 18), pinnedSample('ipc', 'IPC bridge', 14), pinnedSample('plans', 'Plans', 22), pinnedSample('git', 'Git panel', 7)];
const FMAP = { features: [
  { id: 'store', name: 'Store', files: ['a', 'b'] },
  { id: 'ipc', name: 'IPC bridge', files: ['a', 'b', 'c', 'd', 'e'] },
  { id: 'terminal', name: 'Terminal', uses: ['ipc', 'store'], files: Array(14).fill('f') },
  { id: 'file-tree', name: 'File tree', uses: ['ipc'], files: Array(9).fill('f') },
  { id: 'plans', name: 'Plans and chunks autopilot', uses: ['terminal', 'store', 'jobs'], files: Array(22).fill('f') },
  { id: 'jobs', name: 'Agent jobs', uses: ['ipc', 'plans'], files: Array(11).fill('f') },
] };
const FIGS_A = [
  { n: 'P1', w: 420, el: () => <div className="px-1"><Meter value={46_000} max={1_000_000} size="lg" label="Context" /></div> },
  { n: 'P1w', w: 420, el: () => <div className="px-1"><Meter value={176_000} max={200_000} size="lg" label="Context" /></div> },
  { n: 23, w: 400, paper: 'var(--ins-raised)', el: () => <Fig23Sources windowMax={200_000} breakdown={BREAKDOWN} fallback={fb('sources: 5 rows')} /> },
  { n: '23s', w: 400, paper: 'var(--ins-raised)', el: () => <Fig23Sources windowMax={200_000} breakdown={BREAKDOWN_SMALL} fallback={fb('sources: 3 rows')} /> },
  { n: 24, w: 380, paper: 'var(--ins-raised)', el: () => <Fig24PromptCost parts={PROMPT_PARTS} total={2_740} cost={0.04} budget={{ limit: 150_000, used: 88_400 }} fallback={fb('~2,740 tok')} /> },
  { n: '24m', w: 380, paper: 'var(--ins-raised)', el: () => <Fig24PromptCost parts={PROMPT_MANY} total={6_820} cost={0.1} budget={{ limit: 150_000, used: 146_000 }} fallback={fb('~6,820 tok')} /> },
  { n: '24n', w: 380, paper: 'var(--ins-raised)', el: () => <Fig24PromptCost parts={PROMPT_PARTS.slice(0, 1).concat(PROMPT_PARTS.slice(3))} total={680} cost={0.01} budget={null} fallback={fb('~680 tok')} /> },
  { n: 42, w: 364, paper: 'var(--ins-raised)', el: () => <Fig42Rings window={200_000} breakdown={BREAKDOWN_RINGS} prev={BREAKDOWN_RINGS_PREV} /> },
  { n: '42s', w: 364, paper: 'var(--ins-raised)', el: () => <Fig42Rings window={200_000} breakdown={BREAKDOWN_SMALL} /> },
  { n: '42n', w: 364, paper: 'var(--ins-raised)', el: () => <Fig42Rings window={200_000} used={124_000} /> },
  { n: 29, w: 560, el: () => <Fig29Spend models={SPEND} scope="nevo-terminal" fallback={fb('$55.10 by model')} /> },
  { n: '29m', w: 560, el: () => <Fig29Spend models={SPEND_MANY} scope="nevo-terminal" fallback={fb('$55.70 by model')} /> },
  { n: 32, w: 420, el: () => <Fig32FilesByIntent {...FILES_12} fallback={fb('12 files: 8 EDIT · 3 READ · 1 COPY')} /> },
  { n: '32l', w: 420, el: () => <Fig32FilesByIntent {...FILES_30} fallback={fb('30 files: 19 EDIT · 9 READ · 2 COPY')} /> },
  { n: '32a', w: 420, el: () => <Fig32FilesByIntent {...FILES_ALL} fallback={fb('7 files, all EDIT')} /> },
  { n: 34, w: 640, el: () => <Fig34Features map={FMAP} selected="terminal" pinned={[{ id: 'ipc' }, { id: 'plans' }]} fallback={fb('6 features')} /> },
  { n: 35, w: 300, el: () => <Fig35Freshness gitSha="786880c1" head="a7e17b1f" commitsBehind={12} newFiles={3} fallback={fb('12 commits behind · 3 new files')} /> },
  { n: '35n', w: 300, el: () => <Fig35Freshness gitSha="786880c1" head="786880c1" commitsBehind={0} newFiles={1} fallback={fb('0 commits behind · 1 new file')} /> },
  { n: 36, w: 420, el: () => <Fig36FeatureFiles features={PINNED_SMALL} fallback={fb('2 features · 9 files')} /> },
  { n: '36c', w: 640, el: () => <Fig36FeatureFiles features={PINNED_OVER} fallback={fb('4 features · 40 of 61 files')} /> },
  { n: 'P1s', w: 420, el: () => <div className="px-1"><Meter value={46_000} max={1_000_000} size="lg" printed={false} label="Context" /></div> },
];
