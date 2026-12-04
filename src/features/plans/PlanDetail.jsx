import { Suspense, useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, Done, Failed, Play, Refresh, Terminal } from '@/components/icons';
import { Lamp } from '../../components/instrument/Lamp';
import { SpanRuler, SpanScale } from '../../components/instrument/Span';
import { Scanner } from '../../components/instrument/Scanner';
import { PanelButton } from '../../components/instrument/PanelButton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { PlanGitSection } from './PlanGitSection';
import { ProgressReadout, Prose, Section } from './parts';
import { Checkbox } from '../../components/ui/checkbox';
import {
  AUTOPILOT_STATUS, CHUNK_STATUS, isAutopilotLive, nextChunkId, PLAN_STAGE, planLifecycle, planMonth, shortDate, planProgress, planStarted, SPLIT_STATUS,
  UNTITLED_PLAN,
} from './planModel';
import { plateNumber, plateState } from './planPlate';
import { basename } from '../../utils/pathUtils';
import { formatAgo, formatDuration } from '../../lib/formatDuration';
import { chunkRuler, chunkStrokes } from './Fig16Chunks';
import { ChunkStrokes } from '../../components/instrument/ChunkStrokes';
import { useTick } from '../../hooks/useTick';
import { useTaskForPlan } from '../tasks/TasksContext';
import { AutopilotStrip } from './AutopilotStrip';
import { Fig20Timeline } from './Fig20Timeline';
import { Fig22FilesByChunk } from './Fig22FilesByChunk';
import { Fig38Drift } from './Fig38Drift';
import { Fig39Carried } from './Fig39Carried';
import { hasBuildsOn } from './decisionLinks';
import { lazyNamed } from '../../lib/lazyNamed';

const DecisionsDialog = lazyNamed(() => import('./DecisionsDialog'), 'DecisionsDialog');
import { useArrived } from '../../hooks/useArrived';
import { usePlanCommitFiles } from './usePlanCommitFiles';
import { useUncommitted } from './useUncommitted';
import { ChunkRow, DoneRun } from './ChunkRow';
import { BUSY, useBusy, usePlanPane, useStarting } from './PlanPaneContext';
import { usePlans } from './PlansContext';
import { isNoGit, planGit } from './planGit';
import { isDraftPath } from './planPrompts';
import { openDraftFiles } from './usePlanFiles';
import { useDialogStore } from '../dialogs/DialogProvider';
import { planTerminalShown, useTabManager } from '../tabs/TabContext';
import { useToast } from '../toast';
import { FrameHints } from '../../components/instrument/FrameHints';
import { subscribePlanChunkCommand, takePlanChunkCommand } from './plansPaneEvents';

// Chunk rows (and folded runs) carry this, so j/k can step between them.
const ROW = '[data-plan-row]';
const LIST_HINTS = [
  { keys: ['j', 'k'], label: 'move' },
  { keys: ['↵'], label: 'open' },
  { keys: ['i'], label: 'implement' },
  { keys: ['s'], label: 'skip' },
  { keys: ['e'], label: 'edit' },
  { keys: ['r'], label: 'review' },
  { keys: ['x'], label: 'delete' },
];

const withId = (set, id) => new Set(set).add(id);
const withoutId = (set, id) => {
  const next = new Set(set);
  next.delete(id);
  return next;
};
// A chunk you closed stays closed until its state changes.
const closeKey = (c) => `${c.id}:${c.status}:${c.awaitingFix ? 1 : 0}`;

// j/k (or the arrows) step between chunk rows while one has focus.
export function onListKey(e) {
  if (!e.target.matches?.(ROW) || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key];
  if (!step && e.key !== 'Home' && e.key !== 'End') return;
  const rows = [...e.currentTarget.querySelectorAll(ROW)];
  const i = rows.indexOf(e.target);
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, i + step));
  e.preventDefault();
  rows[j]?.focus();
  rows[j]?.scrollIntoView({ block: 'nearest' });
}

// Consecutive implemented chunks fold into one row, so finished work recedes
// and the list leads with what's left. A chunk you've opened stays its own row.
function chunkSegments(chunks, open) {
  const segs = [];
  let run = [];
  const flush = () => {
    if (run.length >= 2) segs.push({ key: `run:${run[0].id}`, run });
    else run.forEach((chunk) => segs.push({ key: chunk.id, chunk }));
    run = [];
  };
  for (const chunk of chunks) {
    if (chunk.status === CHUNK_STATUS.IMPLEMENTED && !open.has(chunk.id)) run.push(chunk);
    else {
      flush();
      segs.push({ key: chunk.id, chunk });
    }
  }
  flush();
  return segs;
}

export function PlanDetail({ plan }) {
  const pane = usePlanPane();
  const { repoRoot } = pane;
  const { plans, runSplit, setGitConfig, removePlanRepo, stopAutopilot, dismissAutopilot, updatePlan, shelvePlan, cancelPlan } = usePlans(repoRoot);
  const plateN = plateNumber(plans, plan.id);
  const plateTag = plateState(plan);
  const { tabs, switchTab } = useTabManager();
  const toast = useToast();
  const dialogs = useDialogStore();
  const [decisionsOpen, setDecisionsOpen] = useState(false);
  const reviewingAll = useBusy(BUSY.REVIEW_ALL);
  const settingUpGit = useBusy(BUSY.GIT_SETUP);
  const starting = useStarting(plan.id);
  const cancelStart = starting ? () => pane.cancelStart(plan.id) : null;
  const showingTerminal = planTerminalShown(tabs, plan.tabId);
  const terminalTitle = showingTerminal ? 'Back to this tab\'s terminal' : 'Swap this tab\'s terminal for the plan\'s own (opens one if closed; both keep running)';
  const resplit = () => runSplit(repoRoot, plan.id);
  const { done, total } = planProgress(plan);
  const nextId = nextChunkId(plan);
  // Start offered when there is work left and no run to resume.
  const canPilot = plan.split === SPLIT_STATUS.DONE && (!plan.autopilot || plan.autopilot.status === AUTOPILOT_STATUS.DONE || plan.autopilot.status === AUTOPILOT_STATUS.OFF)
    && (!!nextId || plan.chunks.some((c) => c.status === CHUNK_STATUS.IN_PROGRESS));
  const piloted = isAutopilotLive(plan.autopilot);
  // A chunk the agent left without a commit, while nothing is running: it
  // needs you, so the panel leads with it and auto-pilot steps back.
  const stuck = piloted ? null : plan.chunks.find((c) => c.needsCommit) ?? null;
  const uncommitted = useUncommitted(plan, !!stuck, stuck ? `${stuck.id}:${stuck.status}` : null);
  const dirty = uncommitted.files;
  // A chunk sent by hand is adopted by auto-pilot rather than sent again.
  const handSent = piloted ? null : plan.chunks.find((c) => c.status === CHUNK_STATUS.IN_PROGRESS) ?? null;
  // The chunks in flight are always open, as are the ones you open; the next
  // one opens on its own only while nothing is in flight. That's where the work is.
  const inFlight = plan.chunks.filter((c) => c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
  const auto = inFlight.length > 0 ? inFlight : plan.chunks.filter((c) => c.id === nextId);
  const [opened, setOpened] = useState(() => new Set());
  const [closed, setClosed] = useState(() => new Set());
  const open = new Set([...auto.filter((c) => !closed.has(closeKey(c))).map((c) => c.id), ...opened]);
  const [showSource, setShowSource] = useState(false);
  const [showRevise, setShowRevise] = useState(false);
  const [reviseNotes, setReviseNotes] = useState('');
  const revising = useBusy(BUSY.REVISE);
  const chunkInFlight = plan.chunks.some((c) => c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
  // Folded runs of finished chunks you've opened back up, by first chunk id.
  const [unfolded, setUnfolded] = useState(() => new Set());
  const started = planStarted(plan);
  const toggle = (chunk) => {
    if (open.has(chunk.id)) {
      setOpened((s) => withoutId(s, chunk.id));
      setClosed((s) => withId(s, closeKey(chunk)));
    } else {
      setOpened((s) => withId(s, chunk.id));
    }
  };

  const reveal = (id, { focus = false } = {}) => requestAnimationFrame(() => {
    const row = document.getElementById(`chunk-${id}`);
    row?.scrollIntoView({ block: 'nearest' });
    if (focus) row?.querySelector(ROW)?.focus({ preventScroll: true });
  });
  // Open a chunk and bring it into view.
  const openChunk = (id, opts) => {
    setOpened((s) => withId(s, id));
    reveal(id, opts);
  };

  // Auto-pilot moving on never scrolls the pane: the run changes chunk while
  // you read (and as it clears context), so only your own actions scroll.

  // The command palette's `plan next` and `plan implement`.
  const [commandSeq, setCommandSeq] = useState(0);
  useEffect(() => subscribePlanChunkCommand(() => setCommandSeq((n) => n + 1)), []);
  useEffect(() => {
    const action = takePlanChunkCommand();
    if (!action) return;
    const next = plan.chunks.find((c) => c.id === nextId);
    if (!next) {
      toast.info('No chunk left to start in this plan');
      return;
    }
    openChunk(next.id, { focus: true });
    if (action !== 'implement') return;
    if (piloted) toast.info('Auto-pilot is running this plan');
    else pane.implement(plan, next);
  }, [commandSeq]);
  const fileCount = new Set(plan.chunks.flatMap((c) => c.files ?? [])).size;
  // FIG 22 folds out of the "· K files" count, FIG 38 out of "drift"; git runs only once one is open.
  const [figView, setFigView] = useState(null);
  const showFiles = figView === 'files';
  const showDrift = figView === 'drift';
  const commitFiles = usePlanCommitFiles(plan, !!figView);
  const noGit = isNoGit(plan);
  // The plan's terminal key: once git is set up (and not removed), or with no git at all.
  const gitCfg = noGit ? null : planGit(plan);
  const terminalKey = noGit || (!!gitCfg.preparedAt && !gitCfg.removedAt);
  const hasCommits = !noGit && plan.chunks.some((c) => c.status === CHUNK_STATUS.IMPLEMENTED);

  // Read before each chunk, so it can change during a run.
  const freshContext = (
    <label
      className="flex cursor-pointer items-center gap-1.5 text-[11px] text-foreground"
      title={`Auto-pilot clears the agent's context (/clear, or /new in opencode) before each chunk after the first. Later chunks then know earlier ones only from the plan, their decisions and the code.${piloted ? ' A change applies from the next chunk.' : ''}`}
    >
      <Checkbox
        checked={!!plan.clearBetweenChunks}
        onCheckedChange={(v) => updatePlan(repoRoot, plan.id, { clearBetweenChunks: !!v })}
      />
      clear context between chunks
    </label>
  );

  const strip = plan.autopilot && (
    <AutopilotStrip
      plan={plan}
      tabOpen={tabs.some((t) => t.id === plan.autopilot?.tabId)}
      busy={reviewingAll}
      onResume={() => pane.resume(plan)}
      onStop={() => stopAutopilot(repoRoot, plan.id)}
      onDismiss={() => dismissAutopilot(repoRoot, plan.id)}
      onGoToTab={() => switchTab(plan.autopilot.tabId)}
      onReviewAll={noGit ? null : () => pane.reviewAll(plan)}
      options={piloted ? freshContext : null}
      onCancelStart={cancelStart}
    />
  );
  // Running, paused or failed: what the run needs from you comes before the plan's identity.
  const runUp = [AUTOPILOT_STATUS.RUNNING, AUTOPILOT_STATUS.PAUSED, AUTOPILOT_STATUS.FAILED].includes(plan.autopilot?.status);

  // A finished plan is read back chunk by chunk, so its breakdown leads.
  const finished = total > 0 && done === total && !chunkInFlight;
  // The stamp presses in only when the plan ends while open, not on every reopen.
  const stampArrived = useArrived(finished || !!plan.cancelledAt);
  const chunksBlock = (
    <>
      {total > 0 && (
        <Section
          title="chunks"
          className="pb-0"
          aside={<span className="font-[family-name:var(--font-legend)] text-[11px] tabular-nums text-muted-foreground">
            {plan.chunks.length}
            {hasCommits ? (
              <>
                {' · '}
                <button
                  type="button"
                  aria-expanded={showFiles}
                  aria-controls="plan-files-by-chunk"
                  onClick={() => setFigView((v) => (v === 'files' ? null : 'files'))}
                  title={showFiles ? 'Hide files by chunk' : 'Show which chunks touched which files'}
                  className="ins-link tabular-nums hover:text-foreground aria-expanded:text-foreground"
                >
                  {fileCount > 0 ? `${fileCount} files` : 'files'}
                </button>
                {' · '}
                <button
                  type="button"
                  aria-expanded={showDrift}
                  aria-controls="plan-drift"
                  onClick={() => setFigView((v) => (v === 'drift' ? null : 'drift'))}
                  title={showDrift ? 'Hide drift' : 'Show planned vs touched files per chunk'}
                  className="ins-link hover:text-foreground aria-expanded:text-foreground"
                >
                  drift
                </button>
              </>
            ) : (
              fileCount > 0 && ` · ${fileCount} files`
            )}
          </span>}
        >
          {showFiles && (
            <div id="plan-files-by-chunk" className="pb-1">
              <Fig22FilesByChunk plan={plan} files={commitFiles} />
            </div>
          )}
          {showDrift && (
            <div id="plan-drift" className="pb-1">
              <Fig38Drift plan={plan} files={commitFiles} />
            </div>
          )}
        </Section>
      )}

      <div className="group/list flex flex-col py-1.5" onKeyDown={onListKey}>
        {(() => {
          // An unfolded run keeps its row, as the key that folds it again.
          const rows = chunkSegments(plan.chunks, open).flatMap((seg) => {
            if (!seg.run) return [{ key: seg.key, chunk: seg.chunk }];
            // A finished plan opens unfolded; the set then holds the runs you flipped.
            const head = { key: seg.key, run: seg.run, unfolded: unfolded.has(seg.key) !== finished };
            return head.unfolded ? [head, ...seg.run.map((chunk) => ({ key: chunk.id, chunk }))] : [head];
          });
          // P6: the "took" lines of the rows on show share one scale, with its
          // ruler over the right-hand column.
          const spans = rows
            .filter((row) => row.chunk?.status === CHUNK_STATUS.IMPLEMENTED && row.chunk.startedAt && row.chunk.doneAt)
            .map(({ chunk }) => ({ startedAt: chunk.startedAt, endedAt: chunk.doneAt }));
          return (
            <SpanScale items={spans}>
              <SpanRuler className="flex justify-end px-3 pb-0.5" />
              {rows.map((row) => {
                return row.run ? (
                  <DoneRun
                    key={row.key}
                    chunks={row.run}
                    unfolded={row.unfolded}
                    onToggle={() => setUnfolded((s) => (s.has(row.key) ? withoutId(s, row.key) : withId(s, row.key)))}
                  />
                ) : (
                  <ChunkRow
                    key={row.key}
                    plan={plan}
                    chunk={row.chunk}
                    open={open.has(row.chunk.id)}
                    onToggle={() => toggle(row.chunk)}
                    primary={!canPilot}
                    uncommitted={row.chunk.id === stuck?.id ? uncommitted : null}
                  />
                );
              })}
            </SpanScale>
          );
        })()}
        {/* Keys for the list, only while it has focus. */}
        {total > 0 && (
          <div className="hidden flex-wrap items-center gap-x-1 gap-y-1 px-3 pt-2 text-[11px] text-muted-foreground group-focus-within/list:flex">
            <FrameHints hints={LIST_HINTS} />
          </div>
        )}
      </div>

      {hasBuildsOn(plan) && (
        <Section
          title="decisions"
          className="pb-1"
          aside={(
            <button type="button" onClick={() => setDecisionsOpen(true)} title="Read every decision in full" className="ins-link font-[family-name:var(--font-legend)] text-[11px] text-muted-foreground hover:text-foreground">
              open
            </button>
          )}
        >
          <Fig39Carried plan={plan} />
          {decisionsOpen && (
            <Suspense fallback={null}>
              <DecisionsDialog open onOpenChange={setDecisionsOpen} plan={plan} />
            </Suspense>
          )}
        </Section>
      )}
    </>
  );

  return (
    <div className="flex flex-col">
      <div className="flex flex-col px-3 pt-2 pb-3.5">
        <div className="flex items-center gap-1.5">
          <PanelButton icon={ChevronLeft} onClick={pane.closePlan} title="Back to all plans">plans</PanelButton>
          <span className="ml-auto flex items-center gap-1">
            {/* Pressed, not latched: a view toggle has no lamp to light. */}
            <PanelButton
              aria-pressed={showSource}
              data-latched={showSource || undefined}
              aria-controls="plan-source"
              onClick={() => setShowSource((v) => !v)}
              title="Show the plan as it was pasted"
            >
              source
            </PanelButton>
            {isDraftPath(plan.importedFrom?.path ?? '') && (
              <PanelButton
                onClick={() => openDraftFiles(dialogs, plan.importedFrom.path)
                  .then((ok) => ok || toast.error('The draft folder has no .md files'))
                  .catch((e) => toast.error(`Couldn't open the draft: ${e?.message || e}`))}
                title="Read the draft's files as they are now (^[ / ^] to step through them)"
              >
                files
              </PanelButton>
            )}
            <PanelButton
              aria-pressed={showRevise}
              data-latched={showRevise || undefined}
              aria-controls="plan-revise"
              onClick={() => setShowRevise((v) => !v)}
              title="Ask the agent in this tab to change the plan file"
            >
              revise
            </PanelButton>
            {/* What happens to the plan, out of the way of the views; destructive last (DESIGN rule 14). */}
            <DropdownMenu hover>
              <DropdownMenuTrigger asChild>
                <PanelButton icon={ChevronDown} title="Re-split, shelve, cancel or delete this plan" className="flex-row-reverse">options</PanelButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-xs">
                {plan.split !== SPLIT_STATUS.RUNNING && (
                  <DropdownMenuItem className="cursor-pointer py-1"
                    onClick={() => pane.rechunk(plan)}
                    disabled={revising || chunkInFlight || piloted}
                    title={chunkInFlight || piloted ? 'Not while a chunk or auto-pilot is running'
                      : started ? 'Split what isn\'t done yet again, from the plan file as it is now; finished chunks stay'
                        : 'Split the plan again, from its file as it is now'}
                  >
                    {started ? 're-chunk' : 're-split'}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="cursor-pointer py-1"
                  onClick={() => shelvePlan(repoRoot, plan.id, !plan.shelved)}
                  title={plan.shelved ? 'Show this plan on its tab and in the tabs pane again' : 'Set it aside for now, to pick up later; it stays here (cancel is for a plan you won\'t do)'}
                >
                  {plan.shelved ? 'unshelve' : 'shelve'}
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer py-1"
                  onClick={() => cancelPlan(repoRoot, plan.id, !plan.cancelledAt)}
                  title={plan.cancelledAt ? 'Take the plan back up where it was' : 'You won\'t do this plan: it stays here, tucked with the finished ones (shelve is for later)'}
                >
                  {plan.cancelledAt ? 'uncancel' : 'cancel'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer py-1" destructive onClick={() => pane.deletePlan(plan)} title="Delete this plan (asks first)">delete…</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </div>
        {showSource && (
          <pre id="plan-source" className="ins-well mt-2 max-h-72 overflow-auto whitespace-pre-wrap wrap-anywhere px-2 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
            {plan.source}
          </pre>
        )}

        {showRevise && (
          <form
            id="plan-revise"
            className="mt-2 flex flex-col gap-1.5"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reviseNotes.trim()) return;
              if (await pane.revise(plan, reviseNotes)) {
                setReviseNotes('');
                setShowRevise(false);
              }
            }}
          >
            <textarea
              aria-label="What should change in the plan"
              value={reviseNotes}
              onChange={(e) => setReviseNotes(e.target.value)}
              rows={4}
              placeholder="what should change in the plan? the agent edits only the plan file"
              className="ins-well resize-y px-1.5 py-1 text-[11px] leading-relaxed text-foreground outline-none"
              autoFocus
            />
            <div className="flex gap-1.5">
              <PanelButton type="submit" variant="default" disabled={!reviseNotes.trim() || revising}>send to agent</PanelButton>
              <PanelButton variant="outline" onClick={() => setShowRevise(false)}>cancel</PanelButton>
            </div>
          </form>
        )}

        {/* Identity first, as a plate: name and record on the left, number and run state on the right.
            In a narrow pane the number and tag take their own row above the name. */}
        <div className="@container mt-3.5">
        <div className="flex items-start gap-3 @max-[300px]:flex-col-reverse @max-[300px]:items-stretch">
          <div className="min-w-0 flex-1">
            {/* The plan's name is a proper name: Spectral italic, the pane's largest type. */}
            <h3 className="ins-name text-[26px] leading-tight text-foreground wrap-anywhere">{plan.title || UNTITLED_PLAN}</h3>
            <div className="mt-2 flex flex-col gap-1 font-[family-name:var(--font-legend)] text-[11px] uppercase tabular-nums text-muted-foreground">
              <span className="truncate">{basename(repoRoot)} · {planMonth(plan.createdAt)}</span>
              <span className="truncate" title={plan.importedFrom?.path}>{plan.importedFrom?.path ? basename(plan.importedFrom.path) : plan.id}</span>
              <LifecycleLine plan={plan} />
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5 @max-[300px]:flex-row @max-[300px]:items-center @max-[300px]:justify-between">
            {plateN != null && (
              <span aria-label={`Plan ${plateN}`} className="font-[family-name:var(--font-legend)] text-[30px] font-medium leading-none tabular-nums text-foreground">
                P <span className="text-[var(--ins-faint)]">/</span> {String(plateN).padStart(2, '0')}
              </span>
            )}
            {/* Lit only while a run is going; every other state is ink. */}
            <span
              role="status"
              className={`border border-current px-1.5 py-1 font-[family-name:var(--font-legend)] text-[11px] uppercase leading-none ${plateTag === 'auto-pilot' ? 'text-[var(--ins-lamp)]' : 'text-foreground'}`}
            >
              {plateTag}
            </span>
          </div>
        </div>
        </div>
        {total > 0 && <PlateTotals plan={plan} done={done} total={total} now={inFlight[0] ?? plan.chunks.find((c) => c.id === nextId)} />}
        {/* What the plan is for, right under the plate. */}
        {plan.summary && <Prose text={plan.summary} clamp={3} className="mt-3 text-[11px] leading-relaxed text-muted-foreground" />}

        {/* A live run sits right under what it's running. */}
        {runUp && <div className="mt-3">{strip}</div>}

        {(finished || plan.cancelledAt) && <CompleteStamp plan={plan} arrived={stampArrived} />}

        {/* What needs you, in one line: live state is a box (DESIGN.md rule 10). */}
        {stuck && (
          <button
            type="button"
            onClick={() => openChunk(stuck.id, { focus: true })}
            title={`Go to chunk ${stuck.n}`}
            className="ins-well mt-3 flex min-w-0 cursor-pointer items-center gap-2 px-2 py-1.5 text-left text-[11px] outline-none hover:text-foreground focus-visible:shadow-[inset_0_0_0_1px_var(--ins-lamp)]"
          >
            <Lamp state="wait" label="needs you" />
            <span className="engraved-label shrink-0">needs you</span>
            <span className="min-w-0 truncate tabular-nums text-foreground" role="status">
              chunk {stuck.n} · no commit
              <span className="text-muted-foreground">
                {dirty == null ? '' : dirty.length > 0
                  ? ` · ${dirty.length} uncommitted → commit`
                  : ' · tree clean → mark done'}
              </span>
            </span>
          </button>
        )}
      </div>

      {finished && chunksBlock}

      {/* Sections: each hangs from a ruled head (calibrated's section line), so
          run, progress, git and chunks read as separate concerns. */}
      {/* How the plan gets done: auto-pilot, and the plan's own terminal. */}
      {((plan.autopilot && !runUp) || canPilot || terminalKey) && (
        <Section
          title="run"
          aside={terminalKey && (
            <PanelButton icon={Terminal} onClick={() => pane.openPlanTab(plan)} aria-pressed={showingTerminal} title={terminalTitle}>
              {showingTerminal ? 'tab terminal' : 'plan terminal'}
            </PanelButton>
          )}
        >
          {/* A settled run (done or off) is a line here; a live one sits under the title. */}
          {plan.autopilot && !runUp && strip}
          {/* The run bank: the primary key, with its one option beside it.
              During a run the option moves into the strip, beside stop. While
              a chunk is stuck its fix is the primary key, so this one steps
              down to an outline key. */}
          {canPilot && (
            <div className="flex items-center gap-3">
              <PanelButton
                icon={Play}
                onClick={() => pane.autopilot(plan)}
                variant={stuck ? 'outline' : 'default'}
                title={handSent
                  ? `Adopt chunk ${handSent.n} (asking the agent to commit it if needed), then implement the rest one after another, unattended`
                  : 'Implement the remaining chunks one after another, unattended'}
              >
                {handSent ? `run on auto-pilot from ${handSent.n}` : 'run on auto-pilot'}
              </PanelButton>
              {freshContext}
              {/* With no strip yet, the first start's wait is cancelled here. */}
              {cancelStart && !plan.autopilot && (
                <PanelButton onClick={cancelStart} title="Stop waiting for Claude to start; nothing is sent">cancel</PanelButton>
              )}
            </div>
          )}
        </Section>
      )}

      {total > 0 && (
        <Section title="progress">
          {/* The timeline once a chunk has a time; until then the bar. A live
              run's strip already says where it is: no second count. */}
          <Fig20Timeline plan={plan} showCount={!runUp} fallback={<ProgressReadout plan={plan} done={done} total={total} />} />
        </Section>
      )}

      {/* Setup: one line; the form opens on demand. */}
      <Section title="git">
        {noGit ? (
          <span className="min-w-0 truncate text-[11px] text-muted-foreground">no git · chunks finish on PLAN-STATUS</span>
        ) : (
        <PlanGitSection
          plan={plan}
          busy={settingUpGit}
          onChange={(patch) => setGitConfig(repoRoot, plan.id, patch)}
          onAddRepo={(path) => pane.addRepo(plan, path)}
          onRemoveRepo={(root) => removePlanRepo(repoRoot, plan.id, root)}
          onRemoveWorktrees={() => pane.removeWorktrees(plan)}
          onReopen={started || isAutopilotLive(plan.autopilot) ? null : () => pane.reopenGit(plan)}
        />
        )}
      </Section>

      {plan.split === SPLIT_STATUS.RUNNING && (
        <div className="flex items-center gap-2 px-3 py-3 text-[11px] text-muted-foreground">
          <Scanner size="md" />
          splitting into chunks…
        </div>
      )}
      {plan.split === SPLIT_STATUS.FAILED && (
        <div className="flex flex-col items-start gap-1.5 px-3 py-2.5 text-[11px]">
          <span className="flex items-center gap-2 text-foreground"><Lamp state="fault" /> split failed</span>
          <span className="break-words text-[11px] leading-relaxed text-muted-foreground">{plan.splitError}</span>
          <PanelButton icon={Refresh} onClick={resplit}>re-split</PanelButton>
        </div>
      )}

      {!finished && chunksBlock}
    </div>
  );
}

// Past a day the stage's age reads 1d 4h; under it, as every other duration here.
const stageAge = (ms) => {
  const h = Math.floor(ms / 3600000) % 24;
  return ms >= 86400000 ? `${formatAgo(ms)}${h ? ` ${h}h` : ''}` : formatDuration(ms);
};

/** The plate's lower half: a stroke per chunk with the chunk in hand (`now`, if any), then a hairline and three totals. */
function PlateTotals({ plan, done, total, now }) {
  const strokes = chunkStrokes(plan);
  const stop = planLifecycle(plan).at(-1);
  const age = useTick() - stop.at;
  const totals = [['done', `${done}/${total}`], ['stage', stop.stage], [`${stop.stage} for`, stageAge(age)]];
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground" title={strokes.label}>
        <ChunkStrokes {...strokes} />
        {now && <span className="min-w-0 truncate tabular-nums">chunk {now.n} · {now.title}</span>}
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--ins-edge)] pt-2.5">
        {totals.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1.5">
            <dt className="engraved-label">{label}</dt>
            <dd className="text-[17px] leading-none tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A finished or cancelled plan's mark (orrery Done/Failed glyph and legend), then what it took: chunks, summed working time, first start to last finish. */
function CompleteStamp({ plan, arrived }) {
  const r = chunkRuler(plan);
  // Cancelled wins: a plan you dropped isn't complete, even with every chunk done.
  const cancelled = !!plan.cancelledAt;
  const timed = plan.chunks.filter((c) => c.status === CHUNK_STATUS.IMPLEMENTED && c.startedAt && c.doneAt);
  const span = timed.length
    ? Math.max(...timed.map((c) => c.doneAt)) - Math.min(...timed.map((c) => c.startedAt))
    : null;
  return (
    <div role="status" className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] tabular-nums text-muted-foreground">
      <span className="ins-stamp shrink-0" data-cancelled={cancelled || undefined} data-arrived={arrived || undefined}>
        {cancelled ? <Failed size={14} /> : <Done size={14} />}
        {cancelled ? 'cancelled' : 'complete'}
      </span>
      <span className="min-w-0">
        <span className="text-foreground">{r.done}/{r.total}</span> chunks{cancelled && ' done'}
        {r.spent != null && <> · <span className="text-foreground">{formatDuration(r.spent)}</span> of work</>}
        {span != null && span > (r.spent ?? 0) && <> · {formatDuration(span)} end to end</>}
        {cancelled && <> · {shortDate(plan.cancelledAt)}</>}
      </span>
    </div>
  );
}

/** idea 3 Nov ─2d→ planned 5 Nov ─1h→ building …: each stage reached, with the time it took to get there. */
function LifecycleLine({ plan }) {
  const stops = planLifecycle(plan, useTaskForPlan(plan.id));
  const openPr = () => import('@tauri-apps/plugin-opener').then(({ openUrl }) => openUrl(plan.pr.url));
  return (
    <p aria-label="Plan lifecycle" className="flex flex-wrap items-baseline gap-x-1">
      {stops.map((s, i) => (
        <span key={s.stage} className="whitespace-nowrap">
          {i > 0 && <span>─{formatAgo(s.at - stops[i - 1].at)}→ </span>}
          {s.stage === PLAN_STAGE.PR_OPEN && plan.pr?.url ? (
            <button type="button" onClick={openPr} className="ins-link text-foreground" title={plan.pr.url}>
              PR #{plan.pr.number}
            </button>
          ) : (
            <span className={i === stops.length - 1 ? 'text-foreground' : undefined}>{s.stage}</span>
          )}{' '}
          {shortDate(s.at)}
        </span>
      ))}
      {plan.revisions?.length > 0 && (
        <span className="whitespace-nowrap" title={plan.revisions.map((r) => shortDate(r.at)).join(', ')}>
          · revised {plan.revisions.length}×
        </span>
      )}
    </p>
  );
}
