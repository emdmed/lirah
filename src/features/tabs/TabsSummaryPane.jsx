import { memo, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { plural } from '../../lib/plural';
import { useBookmarks } from '../bookmarks';
import { useToast } from '../toast';
import { tabDisplayName, useTabManager } from './TabContext';
import { useTabsSummary } from './useTabsSummary';
import { getTabSession } from './terminalActivity';
import { getTabContextFill, getTabContextUsage } from './tabContextFill';
import { getTabAutoCommit } from './tabAutoCommit';
import { getLastTurn, getTurns } from './agentHookState';
import { useAttentionQueue } from './useAgentAttention';
import { AUTOPILOT_STATUS, haltWord, planMergeTarget } from '../plans/planModel';
import { autopilotLamp } from '../plans/parts';
import { activityLamp, LIVE, OWN_BUSY, remoteLabel, remoteWork, tabActivity, turnSummary } from './tabActivity';
import { getTabPrompt } from './tabPrompts';
import { linkRepo, unlinkRepo, useLinkedRepos } from './useLinkedRepos';
import { useDragReorder } from './useDragReorder';
import { ROW_KEYS, TabRow } from './TabRow';
import { Fig44Workspace } from './Fig44Workspace';
import { rowKeys } from './rowKeys';
import { useTabPlans } from '../plans/useTabPlans';
import { usePlansActions } from '../plans/PlansContext';
import { NewRow } from '../plans/parts';
import { FrameHints } from '../../components/instrument/FrameHints';
import { requestPlanFocus, requestPlansPane } from '../plans/plansPaneEvents';
import { EmptyPlate } from '@/components/EmptyState';
import { Worktree } from '@/components/icons';
import { ContextMoon } from '../../components/instrument/ContextMoon';
import { Lamp } from '../../components/instrument/Lamp';
import { useConfirm } from '../dialogs/DialogProvider';
import { dirtyCount, repoTop, worktreeRemove } from '../../lib/git';
import { lazyNamed } from '../../lib/lazyNamed';
import { worktreeChanges } from '../git/worktreeChanges';

const GitDiffDialog = lazyNamed(() => import('../git/GitDiffDialog'), 'GitDiffDialog');

const ROW = '[data-tab-row]';

// j/k (or the arrows, Home, End) step between rows while one has focus.
function onListKey(e) {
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

// What a tab row shows: another tab working here, then a stopped auto-pilot
// run (in the plan card's own word and lamp), else the tab's own activity.
// The Zen line uses it too, so its lamps match the rows.
export function rowActivity(own, workLabel, tabPlans) {
  if (workLabel && !OWN_BUSY.has(own.kind)) return { kind: 'remote', label: workLabel };
  const stopped = tabPlans?.map((p) => p.autopilot)
    .filter((ap) => ap?.status === AUTOPILOT_STATUS.FAILED || ap?.status === AUTOPILOT_STATUS.PAUSED)
    .sort((a, b) => (autopilotLamp(b).state === 'fault') - (autopilotLamp(a).state === 'fault'))[0];
  if (stopped && !LIVE.has(own.kind)) {
    return { kind: autopilotLamp(stopped).state === 'fault' ? 'failed' : 'permission', label: `auto-pilot ${haltWord(stopped)}`, since: own.since };
  }
  return own;
}

// FIG.44 needs this much of the empty space under the list.
const ORRERY_MIN = { width: 260, height: 200 };

// `live`: false stops the polls and the clock (a hidden tab's copy of the pane).
// `orrery`: draw FIG.44 in the empty space under the list, when it fits.
export const TabsSummaryPane = memo(function TabsSummaryPane({ onNewTab, rowHints, live = true, orrery = false }) {
  const { tabs, workspaceTabs, workspaces, activeWorkspaceId, activeTabId, switchTab, requestCloseTab, reorderTab, renameTab, togglePlanTerminal: flipPlanTerminal } = useTabManager();
  const closable = tabs.length > 1;
  const { repo, cli, now, refreshRepo } = useTabsSummary(tabs, live);
  const confirm = useConfirm();
  const { bookmarks } = useBookmarks();
  const toast = useToast();
  const { linkedRepos } = useLinkedRepos(activeTabId);
  const tabName = (tab) => tabDisplayName(tab, bookmarks);
  const remote = remoteWork(tabs, cli, now);
  const queue = useAttentionQueue(tabs);
  const [openTrail, setOpenTrail] = useState(null); // tab id whose last turn is expanded
  const [renamingId, setRenamingId] = useState(null);
  const [roleMenuId, setRoleMenuId] = useState(null); // tab id whose role menu is open
  const [worktreeMenuId, setWorktreeMenuId] = useState(null); // tab id whose worktree menu is open
  const [worktreeDiff, setWorktreeDiff] = useState(null); // { repoPath, baseRef, files, filePath } under review
  const [showKey, setShowKey] = useState(false); // the row-glyph key, behind the foot's ?
  const [focusedId, setFocusedId] = useState(null); // tab id whose row has focus
  // useDragReorder hands back a new object each render; rows are memoized, so
  // keep it the same until one of its parts changes.
  const { dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt } = useDragReorder(reorderTab);
  const drag = useMemo(
    () => ({ dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt }),
    [dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt],
  );
  const plans = useTabPlans(tabs);
  const { resumeAutopilot, stopAutopilot, shelvePlan } = usePlansActions();
  // Read at click time, so the row actions stay stable while plans update (rows are memoized).
  const rootOf = useRef(plans.rootOf);
  rootOf.current = plans.rootOf;
  const repoRef = useRef(repo);
  repoRef.current = repo;

  // The empty space between the list and the foot, measured for FIG.44.
  const roomRef = useRef(null);
  const [room, setRoom] = useState(null);
  useLayoutEffect(() => {
    const el = roomRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [orrery]);
  const orreryFits = orrery && room && room.width >= ORRERY_MIN.width && room.height >= ORRERY_MIN.height;

  const commitRename = useCallback((tab, value) => {
    const name = value.trim();
    const automatic = tabDisplayName({ ...tab, customLabel: undefined }, bookmarks);
    renameTab(tab.id, name === automatic ? '' : name);
    setRenamingId(null);
  }, [bookmarks, renameTab]);
  const cancelRename = useCallback(() => setRenamingId(null), []);

  const copyBranch = useCallback(async (branch) => {
    try {
      await navigator.clipboard.writeText(branch);
      toast.success(`Copied ${branch}`);
    } catch {
      toast.error('Could not copy branch name');
    }
  }, [toast]);

  // Opens a tab's folder in the system file manager; the active tab stays put.
  const openFolder = useCallback(async (path) => {
    try {
      await invoke('open_in_file_manager', { path });
    } catch (e) {
      toast.error(String(e?.message ?? e));
    }
  }, [toast]);

  // Toggles another tab's repo in the active tab's prompt, so the agent knows
  // the feature spans more than one repo.
  const toggleLink = useCallback((tab, name, linked) => {
    if (linked) {
      unlinkRepo(activeTabId, tab.projectPath);
      return;
    }
    linkRepo(activeTabId, { path: tab.projectPath, name, role: tab.role });
    getTabPrompt(activeTabId)?.reveal();
  }, [activeTabId]);

  // Puts the files another (or this) tab's agent edited last turn into the
  // current prompt, e.g. to have a second agent review them.
  const attachEdits = useCallback((files) => {
    const prompt = getTabPrompt(activeTabId);
    if (!prompt?.addFiles) return;
    prompt.addFiles(files);
    prompt.reveal();
    toast.success(`Attached ${plural(files.length, 'file')} to the prompt`);
  }, [activeTabId, toast]);

  // A plan opens in the plans view, which shows the active tab's repo: its
  // tab comes forward first.
  const openPlan = useCallback((tabId, planId) => {
    if (tabId !== activeTabId) switchTab(tabId);
    requestPlanFocus(planId);
  }, [activeTabId, switchTab]);

  // The pending count opens the plans view on the row's repo.
  const openPlans = useCallback((tabId) => {
    if (tabId !== activeTabId) switchTab(tabId);
    requestPlansPane('open');
  }, [activeTabId, switchTab]);

  const [expanded, setExpanded] = useState(() => new Set()); // tab ids unfolded by hand
  const toggleExpanded = useCallback((id) => setExpanded((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  }), []);

  const toggleTrail = useCallback((id) => setOpenTrail((open) => (open === id ? null : id)), []);

  // A stopped run on a row resumes in its own tab, which the row is: no tab to pick, no setup.
  const resumePlan = useCallback(async (plan) => {
    try {
      await resumeAutopilot(rootOf.current.get(plan.id), plan.id, plan.autopilot.tabId);
    } catch (e) {
      toast.error(`Auto-pilot didn't resume: ${e?.message || e}`);
    }
  }, [resumeAutopilot, toast]);
  // The plan's terminal in its row's tab; a plan whose terminal was closed opens in the plans view instead.
  const togglePlanTerminal = useCallback((tabId, plan) => {
    if (!flipPlanTerminal(plan.tabId)) openPlan(tabId, plan.id);
  }, [flipPlanTerminal, openPlan]);
  const stopPlan = useCallback((plan) => stopAutopilot(rootOf.current.get(plan.id), plan.id), [stopAutopilot]);
  const shelve = useCallback((plan) => shelvePlan(rootOf.current.get(plan.id), plan.id, true), [shelvePlan]);
  // The merge dialog belongs to the row's tab, so that tab comes forward first.
  const mergePlan = useCallback((tabId, plan) => {
    const target = planMergeTarget(plan);
    if (!target) return;
    if (tabId !== activeTabId) switchTab(tabId);
    getTabPrompt(tabId)?.merge?.(target.path, target.base);
  }, [activeTabId, switchTab]);

  // Everything another worktree changed since it left the tab's branch, in the diff viewer.
  const reviewWorktree = useCallback(async (tabId, worktree) => {
    const base = repoRef.current[tabId]?.branch;
    if (!base || base === 'HEAD') return toast.error('This tab is on a detached HEAD: nothing to compare the worktree with');
    try {
      const { baseRef, files } = await worktreeChanges(worktree.path, base);
      if (!files.length) return toast.success(`${worktree.branch ?? worktree.path} has no changes since ${base}`);
      setWorktreeDiff({ repoPath: worktree.path, baseRef, files, filePath: files[0].path });
    } catch (e) {
      toast.error(`Can't review the worktree: ${e?.message || e}`);
    }
  }, [toast]);

  // The tab's uncommitted work against HEAD, untracked files included, in the same viewer.
  const reviewChanges = useCallback(async (tab) => {
    try {
      // From the repo top: a tab opened on a subfolder would join its paths wrong.
      const top = (await repoTop(tab.projectPath)) ?? tab.projectPath;
      const { baseRef, files } = await worktreeChanges(top, 'HEAD');
      if (!files.length) return toast.success('No uncommitted changes');
      setWorktreeDiff({ repoPath: top, baseRef, files, filePath: files[0].path });
    } catch (e) {
      toast.error(`Can't show the diff: ${e?.message || e}`);
    }
  }, [toast]);

  // Another worktree of the row's repo merges into the tab's branch, in the tab's merge dialog.
  const mergeWorktree = useCallback((tabId, worktree) => {
    if (tabId !== activeTabId) switchTab(tabId);
    getTabPrompt(tabId)?.merge?.(worktree.path, repoRef.current[tabId]?.branch);
  }, [activeTabId, switchTab]);

  // Force-removes the worktree folder; its branch and commits stay.
  const deleteWorktree = useCallback(async (tab, worktree) => {
    const dirty = await dirtyCount(worktree.path).catch(() => null);
    const ok = await confirm({
      title: 'Delete this worktree?',
      description: dirty
        ? 'Its uncommitted changes are lost. The branch and its commits stay.'
        : 'The folder goes. The branch and its commits stay.',
      facts: [
        { label: 'Branch', value: worktree.branch ?? 'detached' },
        { label: 'Path', value: worktree.path },
        ...(dirty ? [{ label: 'Uncommitted', value: plural(dirty, 'file'), tone: 'lamp' }] : []),
      ],
      confirmLabel: 'Delete worktree',
      destructive: true,
    });
    if (!ok) return;
    try {
      await worktreeRemove(tab.projectPath, worktree.path);
      toast.success(`Deleted worktree ${worktree.branch ?? worktree.path}`);
    } catch (e) {
      toast.error(`Worktree not deleted: ${e?.message || e}`);
    }
    refreshRepo(tab.projectPath);
  }, [confirm, toast, refreshRepo]);

  const actions = useMemo(() => ({
    switchTab,
    openPlan,
    openPlans,
    toggleExpanded,
    closeTab: requestCloseTab,
    startRename: setRenamingId,
    commitRename,
    cancelRename,
    toggleLink,
    copyBranch,
    openFolder,
    attachEdits,
    toggleTrail,
    setRoleMenu: setRoleMenuId,
    setWorktreeMenu: setWorktreeMenuId,
    resumePlan,
    stopPlan,
    shelvePlan: shelve,
    mergePlan,
    togglePlanTerminal,
    reviewWorktree,
    reviewChanges,
    mergeWorktree,
    deleteWorktree,
  }), [switchTab, openPlan, openPlans, toggleExpanded, requestCloseTab, commitRename, cancelRename, toggleLink, copyBranch, openFolder, attachEdits, toggleTrail, resumePlan, stopPlan, shelve, mergePlan, togglePlanTerminal, reviewWorktree, reviewChanges, mergeWorktree, deleteWorktree]);

  // Tabs that want you, for the closing line: a stopped run, or a question or permission.
  const faulted = [];
  const waiting = [];
  const bodies = []; // FIG.44's tabs
  let focusKeys = null;

  return (
    <div
      className="group/list flex flex-1 flex-col"
      onKeyDown={onListKey}
      onFocus={(e) => setFocusedId(e.target.matches?.(ROW) ? e.target.dataset.tabRow : null)}
      onBlur={() => setFocusedId(null)}
    >
      {workspaceTabs.length === 0 && (
        <EmptyPlate title="No tabs in this workspace yet" />
      )}
      <span id="tab-row-keys" className="sr-only">
        {ROW_KEYS.map((k) => `${k.keys.join(' ')} ${k.label}`).join(', ')}
      </span>
      <div role="listbox" aria-label="Tabs" className="flex flex-col">
      {workspaceTabs.map((tab, index) => {
        const work = remote[tab.id];
        const workFrom = work && tabs.find((t) => t.id === work.fromTabId);
        const workLabel = workFrom && remoteLabel(work, tabName(workFrom));
        const own = tabActivity(tab.id, cli[tab.id], now);
        const active = tab.id === activeTabId;
        const turn = cli[tab.id] ? getLastTurn(getTabSession(tab.id)) : null;
        const summary = turnSummary(turn, now);
        // The turn signal as a primitive, so the memoized row redraws only when a
        // mark changes; a running turn's dash grows in 15s steps.
        const turnsKey = cli[tab.id]
          ? getTurns(getTabSession(tab.id)).map((t) => `${t.n}:${Math.floor(((t.endedAt ?? now) - t.startedAt) / 15000)}:${t.edited.size}`).join(' ')
          : '';
        const tabPlans = plans.byTab[tab.id];
        const activity = rowActivity(own, workLabel, tabPlans);
        if (activity.kind === 'failed') faulted.push({ id: tab.id, name: tabName(tab) });
        if (activity.kind === 'permission') waiting.push({ id: tab.id, name: tabName(tab) });
        const queuePos = active ? -1 : queue.findIndex((q) => q.tabId === tab.id);
        const flag = queue[queuePos]?.flag;
        const lamp = activityLamp(activity.kind, queuePos >= 0).state;
        bodies.push({
          id: tab.id,
          name: tabName(tab),
          lines: (repo[tab.id]?.added ?? 0) + (repo[tab.id]?.deleted ?? 0),
          state: lamp === 'wait' ? 'wait' : lamp === 'on' ? 'live' : null,
        });
        const trailOpen = !!summary && openTrail === tab.id;
        // Rows unfold only by hand (chevron or →), so the list never jumps as you
        // move or agents start and stop; the lamp and queue outline still show live state.
        const compact = !expanded.has(tab.id) && !trailOpen
          && renamingId !== tab.id && worktreeMenuId !== tab.id;
        if (tab.id === focusedId) {
          focusKeys = rowKeys({ active, closable, edited: turn?.edited?.size > 0, plans: tabPlans, summary, worktrees: repo[tab.id]?.worktrees?.length, changed: repo[tab.id]?.files > 0 });
        }
        return (
          <TabRow
            key={tab.id}
            tab={tab}
            index={index}
            name={tabName(tab)}
            info={repo[tab.id]}
            // The moon is the agent's context window: no agent, no moon.
            contextFill={cli[tab.id] ? getTabContextFill(tab.id) : null}
            context={cli[tab.id] ? getTabContextUsage(tab.id) : null}
            autoCommit={getTabAutoCommit(tab.id)}
            activityKind={activity.kind}
            activityLabel={activity.label}
            activitySince={activity.since}
            activityQuestion={activity.question}
            agent={cli[tab.id]}
            workLabel={workLabel}
            active={active}
            linked={!active && linkedRepos.some((r) => r.path === tab.projectPath)}
            closable={closable}
            queuePos={queuePos}
            flag={flag}
            turn={turn}
            turnsKey={turnsKey}
            summaryText={summary?.text}
            summaryRunning={!!summary?.running}
            trailOpen={trailOpen}
            plans={tabPlans}
            pendingPlans={plans.pending[tab.id] ?? 0}
            compact={compact}
            renaming={renamingId === tab.id}
            roleMenuOpen={roleMenuId === tab.id}
            worktreeMenuOpen={worktreeMenuId === tab.id}
            drag={drag}
            actions={actions}
          />
        );
      })}
      </div>
      {onNewTab && <NewRow label="tab" keys="Ctrl+T" onClick={onNewTab} />}
      {/* The figure is absolute, so it never props the space open: it hides again when the list grows. */}
      {orrery && (
        <div ref={roomRef} className="relative min-h-0 flex-1 overflow-hidden">
          {orreryFits && (
            <Fig44Workspace
              tabs={bodies}
              workspace={workspaces.find((w) => w.id === activeWorkspaceId)?.name}
              width={room.width - 24}
              height={room.height - 4}
              onSwitch={switchTab}
              className="absolute bottom-1 left-3"
            />
          )}
        </div>
      )}

      {/* Closing line, pinned to the pane's foot: drawn only while a tab needs you, the legend is open or a row has focus. */}
      <div className={`sticky bottom-0 mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 bg-[var(--ins-panel)] px-3 pt-2 pb-1 text-[11px] tabular-nums ${faulted.length || (waiting.length && !orreryFits) || showKey || focusKeys ? 'edge-t-engraved' : ''}`}>
        {/* What the row readout's marks mean, drawn with the marks themselves. */}
        {showKey && (
          <span id="tab-marks-legend" className="flex basis-full flex-wrap items-center gap-x-4 gap-y-1.5 pb-1.5 text-muted-foreground">
            {/* Lamps draw a halo past their box, so they get the wider gap. */}
            <span className="flex items-center gap-1.5"><ContextMoon ratio={0.5} />context used</span>
            <span className="flex items-center gap-2.5 pl-1"><Lamp state="wait" settled />needs you</span>
            <span className="flex items-center gap-2.5 pl-1"><Lamp state="fault" settled />run stopped</span>
            <span className="flex items-center gap-1.5 font-mono"><span className="text-[var(--ins-ok)]">+4</span>uncommitted lines</span>
            <span className="flex items-center gap-1.5"><Worktree size={12} />other worktrees</span>
          </span>
        )}
        {/* Only the tabs that want you, named; clicking a name selects its row, which unfolds the reason. */}
        {[
          { label: 'run stopped', lamp: 'fault', tone: 'text-[var(--ins-fault)]', hover: 'hover:text-[var(--ins-fault)]', rows: faulted },
          // FIG.44 names the waiting tabs and counts them, so the foot doesn't repeat it.
          { label: 'needs you', lamp: 'wait', tone: 'text-[var(--ins-warn)]', hover: 'hover:text-[var(--ins-warn)]', rows: orreryFits ? [] : waiting },
        ].filter((g) => g.rows.length > 0).map((g) => (
          <span key={g.label} className="flex items-center gap-1">
            <span className="flex items-center pl-1 pr-1.5"><Lamp state={g.lamp} settled /></span>
            <span className={g.tone}>{g.rows.length}</span>
            <span className="text-muted-foreground">{g.label}</span>
            <span className="ins-sep-star" aria-hidden="true" />
            <button
              type="button"
              className={`ins-name cursor-pointer text-foreground focus-ring ${g.hover}`}
              title={`Show ${g.rows[0].name}`}
              onClick={(e) => {
                const row = e.currentTarget.closest('.group\\/list')?.querySelector(`[data-tab-row="${g.rows[0].id}"]`);
                row?.focus();
                row?.scrollIntoView({ block: 'nearest' });
              }}
            >
              {g.rows[0].name}{g.rows.length > 1 ? ` +${g.rows.length - 1}` : ''}
            </button>
          </span>
        ))}
        <button
          type="button"
          className="tui-btn ml-auto"
          aria-expanded={showKey}
          aria-controls="tab-marks-legend"
          aria-label="Marks legend"
          title="What the marks on each tab row mean"
          onClick={() => setShowKey((v) => !v)}
        >
          ?
        </button>
        {focusKeys && (
          <span className="flex basis-full flex-wrap items-center gap-x-1 gap-y-1 text-muted-foreground">
            <FrameHints
              hints={rowHints ?? [
                { keys: ['↵'], label: 'switch' },
                ...focusKeys.slice(0, 2),
                { keys: ['[', ']'], label: 'section' },
                { keys: ['?'], label: 'keys' },
              ]}
            />
          </span>
        )}
      </div>
      <Suspense fallback={null}>
        {worktreeDiff && (
          <GitDiffDialog
            open
            onOpenChange={(o) => !o && setWorktreeDiff(null)}
            repoPath={worktreeDiff.repoPath}
            baseRef={worktreeDiff.baseRef}
            filePath={worktreeDiff.filePath}
            changedFiles={worktreeDiff.files}
            onFileChange={(filePath) => setWorktreeDiff((d) => ({ ...d, filePath }))}
            fileList
          />
        )}
      </Suspense>
    </div>
  );
});
