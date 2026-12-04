import { Fragment, lazy, Suspense, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { cn } from '../../lib/utils';
import { basename } from '../../utils/pathUtils';
import { Scanner } from '../../components/instrument/Scanner';
import { SegmentBank } from '../../components/instrument/SegmentBank';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { EmptyLine } from '../plans/parts';
import { useBranchName } from '../git/useBranchName';
import { useSetting } from '../settings/settingsStore';
import { useDialog } from '../dialogs/DialogProvider';
import { useTabManager } from '../tabs/TabContext';
import { useWorklog } from './worklogStore';
import { buildSummaryPrompt, daySums, PERIODS, SUMMARY_MODELS } from './worklogSummary';
import { dayKey } from './weekGrid';
import { formatDuration } from '../../lib/formatDuration';
import { Fig43PromptsWeek } from './Fig43PromptsWeek';
import '../markdown/markdown.css';

// Lazy: markdown parsing is ~100 KB and must stay out of startup JS.
const Markdown = lazy(() =>
  Promise.all([import('react-markdown'), import('remark-gfm')]).then(([md, gfm]) => ({
    default: ({ children }) => <md.default remarkPlugins={[gfm.default]}>{children}</md.default>,
  })),
);

const day = (at) => new Date(at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const time = (at) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const CAPS = 'font-[family-name:var(--font-legend)] text-[9.5px] uppercase tracking-wider text-faint';

// One log entry as a TurnSignal mark: a dash, longer the longer the turn ran,
// when it edited files; a dot when it only talked. A running turn is lamp gold.
function TurnMark({ entry }) {
  const live = entry.endedAt == null;
  const mins = live ? 0 : Math.max(0, entry.endedAt - entry.at) / 60000;
  const files = entry.files?.length || 0;
  const title = live ? 'running' : `${mins < 1 ? '<1' : Math.round(mins)}m · ${files ? plural(files, 'file') : 'talk'}`;
  return (
    <span role="img" aria-label={title} title={title} className="flex w-14 shrink-0 items-center justify-end self-center">
      <span
        className="ins-round" // the app squares every corner without it
        data-mark={files ? 'dash' : 'dot'}
        style={{
          width: files ? Math.min(38, 4 + 4.5 * mins) : 1.5,
          height: 1.5,
          borderRadius: 1.5,
          background: live ? 'var(--ins-lamp)' : 'var(--ins-legend)',
        }}
      />
    </span>
  );
}

// Either/or choices, `/` between them so a pair reads as one switch.
function Toggle({ options, value, onChange }) {
  return options.map(([label, v], i) => (
    <Fragment key={label}>
      {i > 0 && <span aria-hidden="true" className="text-faint">/</span>}
      <button
        type="button"
        aria-pressed={value === v}
        onClick={() => onChange(v)}
        className={cn('min-w-0 cursor-pointer truncate hover:text-sidebar-foreground', value === v && 'text-foreground')}
      >
        {label}
      </button>
    </Fragment>
  ));
}

const Dot = () => <span aria-hidden="true" className="text-faint">·</span>;
const Count = ({ n }) => <span className="ml-1.5 tabular-nums text-muted-foreground/80">{n}</span>;

/**
 * The work log: Claude Code prompts from every repo, newest first, by day.
 * Opens on the decisions agents recorded; "all logs" shows every prompt.
 * Shows the active tab's repo by default; "all repos" shows everything.
 * "summary" has a model write what got done instead of the raw list.
 */
export function WorklogPane({ projectPath }) {
  const { entries, older, loadOlder, repo } = useWorklog(projectPath);
  const branch = useBranchName(projectPath);
  const [scopeId, setScopeId] = useState('repo'); // 'repo' | 'branch' | 'all'
  const [view, setView] = useState('decisions');
  const dialog = useDialog();
  const { activeTabId } = useTabManager();

  if (!entries) return null;
  const everywhere = scopeId === 'all' || !repo;
  const onlyBranch = scopeId === 'branch';
  const filtered = entries.filter((e) => everywhere || (e.repo === repo && (!onlyBranch || !branch || e.branch === branch)));
  const decided = filtered.reduce((n, e) => n + (e.decisions?.length || 0), 0);
  // One menu holds every scope; all repos has no branch to pick.
  const scopes = repo ? [
    ['repo', branch ? `${basename(repo)} · all branches` : basename(repo)],
    ...(branch ? [['branch', `${basename(repo)} · ${branch}`]] : []),
    ['all', 'all repos'],
  ] : [];
  const scopeLabel = (scopes.find(([id]) => id === scopeId) || scopes[0])?.[1];
  const scope = everywhere ? 'all repos' : `${basename(repo)}${onlyBranch && branch ? `, branch ${branch}` : ''}`;

  return (
    <div className="flex flex-col">
      <div className="flex min-w-0 items-center gap-2 px-2.5 pt-2 pb-1.5 text-[11px] text-muted-foreground edge-b-engraved">
        <SegmentBank
          label="Log view"
          className="shrink-0"
          value={view}
          onChange={(v) => (v === 'changes' ? dialog.open('changes', {}, activeTabId) : setView(v))}
          options={[
            { value: 'decisions', label: <>decisions{decided > 0 && <Count n={decided} />}</> },
            { value: 'raw', label: <>all logs{filtered.length > 0 && <Count n={filtered.length} />}</> },
            { value: 'summary', label: 'summary' },
            { value: 'changes', label: 'changes' },
          ]}
        />
        {repo && (
          <DropdownMenu hover>
            <DropdownMenuTrigger
              aria-label={`Log scope: ${scopeLabel}`}
              title={scopeLabel}
              className="ml-auto flex min-w-0 cursor-pointer items-baseline gap-1 outline-none hover:text-sidebar-foreground focus-visible:text-foreground data-[state=open]:text-foreground"
            >
              <span className="min-w-0 truncate">{scopeLabel}</span>
              <span aria-hidden="true" className="shrink-0">▾</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuRadioGroup value={scopes.some(([id]) => id === scopeId) ? scopeId : 'repo'} onValueChange={setScopeId}>
                {scopes.map(([id, label]) => (
                  <DropdownMenuRadioItem key={id} value={id}>{label}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {view === 'summary' ? <WorklogSummary entries={filtered} scope={scope} cwd={repo || projectPath} />
        : view === 'decisions' ? <WorklogDecisions entries={filtered} showRepo={everywhere} />
        : <WorklogList entries={filtered} showRepo={everywhere} />}
      {older && (
        <button
          type="button"
          onClick={loadOlder}
          className="px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:text-sidebar-foreground cursor-pointer"
        >
          + older months
        </button>
      )}
    </div>
  );
}

export function WorklogList({ entries, showRepo }) {
  const [openId, setOpenId] = useState(null);
  const shown = [...entries].reverse();
  const sums = daySums(entries);
  if (shown.length === 0) {
    return (
      <EmptyLine hint="each prompt sent to Claude Code here is logged with its branch and the files it changed">
        no prompts yet
      </EmptyLine>
    );
  }
  return shown.map((e, i) => {
    const open = openId === e.id;
    const newDay = i === 0 || dayKey(shown[i - 1].at) !== dayKey(e.at);
    const sum = sums[dayKey(e.at)];
    return (
      <Fragment key={e.id}>
        {newDay && (
          <div className="flex flex-col gap-1 px-2.5 pt-2.5 pb-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="ins-name text-[17px] leading-none text-foreground">{new Date(e.at).toLocaleDateString(undefined, { weekday: 'long' })}</span>
              <span className={CAPS}>{new Date(e.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
            <div className={cn(CAPS, 'tabular-nums')}>
              {plural(sum.prompts, 'prompt')} · busiest {String(sum.busiestHour).padStart(2, '0')}:00 · {formatDuration(Math.round(sum.workingMs / 60000) * 60000)} working
            </div>
          </div>
        )}
        <div className={cn('flex flex-col gap-1 px-3 py-1.5 text-[11px] edge-b-engraved', !open && 'hover:bg-foreground/5')}>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpenId(open ? null : e.id)}
            className="flex min-w-0 items-baseline gap-2 text-left cursor-pointer outline-none"
          >
            <span className="shrink-0 tabular-nums text-muted-foreground">{time(e.at)}</span>
            <span className={cn('min-w-0 flex-1 text-[13px] text-foreground', open ? 'whitespace-pre-wrap break-words' : 'truncate')}>
              {open ? e.prompt : e.prompt.split('\n')[0]}
            </span>
            <TurnMark entry={e} />
            <span className="min-w-[2ch] shrink-0 text-right text-[9.5px] tabular-nums text-faint">
              {e.files == null ? '…' : e.files.length}
            </span>
          </button>
          {(e.branch || showRepo) && (
            <span className="truncate pl-[calc(5ch+0.5rem)] text-muted-foreground" title={e.repo}>
              {showRepo && e.repo ? `${basename(e.repo)} ` : ''}{e.branch ? `⎇ ${e.branch}` : ''}
            </span>
          )}
          {open && e.files?.length > 0 && (
            <ul className="flex flex-col pl-[calc(5ch+0.5rem)] text-muted-foreground">
              {e.files.map((f) => <li key={f} className="truncate" title={f}>{f}</li>)}
            </ul>
          )}
        </div>
      </Fragment>
    );
  });
}

// The `Decision:` lines agents wrote, newest first, by day; the prompt that led
// to each is in its tooltip.
function WorklogDecisions({ entries, showRepo }) {
  const shown = entries.filter((e) => e.decisions?.length).reverse();
  if (shown.length === 0) {
    return (
      <EmptyLine hint="when you answer an agent's question, its Decision: line is kept here">
        no decisions yet
      </EmptyLine>
    );
  }
  return shown.map((e, i) => (
    <Fragment key={e.id}>
      {(i === 0 || day(shown[i - 1].at) !== day(e.at)) && (
        <div className="ins-legend px-2.5 pt-2 pb-0.5 text-[11px] text-muted-foreground">{day(e.at)}</div>
      )}
      <div className="flex items-baseline gap-2 px-3 py-1.5 text-[11px] edge-b-engraved" title={e.prompt}>
        <span className="shrink-0 tabular-nums text-muted-foreground">{time(e.at)}</span>
        <ul className="flex min-w-0 flex-1 flex-col gap-0.5 text-[13px] text-foreground">
          {e.decisions.map((d) => <li key={d} className="break-words">{d}</li>)}
          {showRepo && e.repo && <li className="truncate text-[11px] text-muted-foreground">{basename(e.repo)}</li>}
        </ul>
      </div>
    </Fragment>
  ));
}

// Summaries by input, so switching views or sections doesn't pay for one twice.
const summaries = new Map(); // key -> markdown

function WorklogSummary({ entries, scope, cwd }) {
  const [model, setModel] = useSetting('worklogSummaryModel');
  const [periodId, setPeriodId] = useState('today');
  const [running, setRunning] = useState(null); // the key being summarized
  const [error, setError] = useState(null);
  const [, rerender] = useState(0);

  const period = PERIODS.find((p) => p.id === periodId) || PERIODS[0];
  const now = Date.now();
  const since = period.since(now);
  const picked = entries.filter((e) => e.at >= since);
  const label = `${scope}, ${period.label}`;
  const key = `${model}|${label}|${picked.map((e) => `${e.id}:${e.files?.length ?? ''}`).join(',')}`;
  const text = summaries.get(key);

  const summarize = async () => {
    setRunning(key);
    setError(null);
    try {
      const projectDir = cwd || (await invoke('get_home_dir'));
      const out = await invoke('summarize_worklog', { projectDir, prompt: buildSummaryPrompt(picked, label), model });
      if (!out.trim()) throw new Error('the model returned nothing');
      summaries.set(key, out.trim());
      rerender((n) => n + 1);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="flex flex-col gap-2 px-2.5 pt-1 pb-2 text-[11px] text-muted-foreground">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Toggle options={PERIODS.map((p) => [p.label, p.id])} value={periodId} onChange={setPeriodId} />
        <Dot />
        <Toggle options={SUMMARY_MODELS.map((m) => [m, m])} value={model} onChange={setModel} />
        {picked.length > 0 && (
          <button
            type="button"
            onClick={summarize}
            disabled={!!running}
            className="ml-auto cursor-pointer hover:text-sidebar-foreground disabled:cursor-default disabled:opacity-60"
          >
            [{text ? 'regenerate' : 'summarize'}]
          </button>
        )}
      </div>
      {period.id === 'week' && <Fig43PromptsWeek entries={picked} now={now} />}
      {picked.length === 0 ? (
        <EmptyLine hint="pick a longer period, or all repos">no prompts {{ today: 'today', week: 'in 7 days' }[period.id] || 'shown'}</EmptyLine>
      ) : running === key ? (
        <span className="flex items-center gap-2">
          <Scanner size="sm" label="Summarizing" /> {model} is reading {plural(picked.length, 'prompt')}…
        </span>
      ) : text ? (
        <div className="markdown-body markdown-compact text-sidebar-foreground">
          <Suspense fallback={<p className="whitespace-pre-wrap">{text}</p>}>
            <Markdown>{text}</Markdown>
          </Suspense>
        </div>
      ) : (
        <span>{plural(picked.length, 'prompt')} · {model} writes what got done, by repo.</span>
      )}
      {error && <span role="alert" className="text-[var(--ins-warn)]">Summary failed: {error}</span>}
    </div>
  );
}
