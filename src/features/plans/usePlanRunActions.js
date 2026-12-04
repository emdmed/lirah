import { useCallback, useEffect, useRef, useState } from 'react';
import { dirtyCount } from '../../lib/git';
import { getSettings, setSetting } from '../settings/settingsStore';
import { getTabSession } from '../tabs/terminalActivity';
import { getAgentHookState, subscribeAgentHooks } from '../tabs/agentHookState';
import {
  AUTOPILOT_STATUS, CHUNK_STATUS, isAutopilotLive, nextChunkId, SPLIT_STATUS, UNTITLED_PLAN,
} from './planModel';
import { planGit, workPath } from './planGit';
import { subscribeAutopilotToggle, takeAutopilotToggle } from './plansPaneEvents';
import { BUSY } from './PlanPaneContext';
import { agentBusy } from '../tasks/useTaskPlanLinks';

// How long a new plan terminal's Claude has to report in. Long enough for a first-run
// "trust this folder?" prompt in a fresh worktree.
const AGENT_START_TIMEOUT_MS = 120_000;
// After it reports in, before typing into it.
const AGENT_SETTLE_MS = 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves true once the agent in `tabId` is up and idle, or false after `ms` or when `signal` aborts. */
function agentStarted(tabId, ms, signal) {
  const ready = () => getAgentHookState(getTabSession(tabId))?.state === 'waiting';
  if (ready()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let unsubscribe = () => {};
    const finish = (ok) => {
      clearTimeout(timer);
      unsubscribe();
      signal.removeEventListener('abort', cancel);
      resolve(ok);
    };
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, ms);
    signal.addEventListener('abort', cancel);
    unsubscribe = subscribeAgentHooks(() => ready() && finish(true));
  });
}

/**
 * Sending chunks to the plan's own terminal (a second terminal inside the
 * project tab it was first sent from): opening it, the checks before a send, a
 * single chunk, auto-pilot start and resume, and the command palette's `:autopilot`.
 */
export function usePlanRunActions({
  repoRoot, plans, openPlan, setOpenPlanId, withBusy, tabs, activeTabId, addTab, wakeTab, switchTab, confirm, toast,
  ensureGit, updatePlan, implementChunk, startAutopilot, resumeAutopilot, stopAutopilot,
}) {
  // Plans waiting for their terminal's Claude to start, and how to stop each wait.
  const [starting, setStarting] = useState(() => new Set());
  const startWaits = useRef(new Map());
  const cancelStart = useCallback((planId) => startWaits.current.get(planId)?.abort(), []);

  // Before typing into the plan's terminal: is there an agent, and is it free?
  // `chunk` is the one about to be sent; auto-pilot adopts a chunk in flight.
  const confirmSend = useCallback(async (plan, chunk, tabId) => {
    const agent = getAgentHookState(getTabSession(tabId));
    const other = chunk && plan.chunks.find((c) => c.status === CHUNK_STATUS.IN_PROGRESS && c.id !== chunk.id);
    if (!agent) {
      return confirm({
        title: 'No agent detected in the plan\'s terminal',
        description: chunk
          ? 'The chunk prompt is typed into the plan\'s terminal. Show it (terminal), launch Claude there (Ctrl+K), or send anyway if it is already running.'
          // Auto-pilot hears when a chunk ends only through the hook plugin the launcher loads.
          : 'Auto-pilot follows the agent through Lirah\'s hooks, which load when Claude is launched with Ctrl+K. '
            + 'An agent started another way gets the first chunk, then the run pauses.',
        confirmLabel: 'Send anyway',
        destructive: false,
      });
    }
    if (agentBusy(agent.state) || other) {
      const permission = !other && agent.state === 'permission';
      return confirm({
        title: other ? `Chunk ${other.n} is still in progress`
          : permission ? 'The agent is waiting on a permission prompt' : 'The agent is busy',
        description: other
          ? 'Starting another chunk now may mix their changes into one commit.'
          : permission ? 'Answer it in the terminal first: the prompt could be typed into it.'
          : 'The prompt will be queued behind what the agent is doing.',
        confirmLabel: 'Send anyway',
        destructive: false,
      });
    }
    return true;
  }, [confirm]);

  // Set up the plan's branch and worktrees. Null: setup failed (already said).
  const setUpGit = useCallback(async (plan) => {
    let cfg;
    try {
      cfg = await ensureGit(repoRoot, plan.id);
    } catch (e) {
      toast.error(`Git setup failed — ${e?.message || e}`);
      return null;
    }
    if (cfg.removedAt) {
      toast.error('This plan\'s worktrees were removed');
      return null;
    }
    return cfg;
  }, [ensureGit, repoRoot, toast]);

  // The plan's terminal if it is running, else a new one inside the active
  // project tab, where the plan works, shown until Claude is ready. Its id, or null.
  const ensurePlanTab = useCallback(async (plan, cfg) => {
    let id = plan.tabId && tabs.some((t) => t.id === plan.tabId) ? plan.tabId : null;
    if (id && getTabSession(id)) return id;
    if (id) {
      wakeTab(id); // restored at startup, not booted yet: boots and launches Claude
    } else {
      const active = tabs.find((t) => t.id === activeTabId);
      // Opted in from the git setup: the worktree gets its own project tab.
      const ownTab = cfg.worktrees && cfg.ownTab;
      const host = ownTab ? undefined : active?.planHost || activeTabId;
      if (!ownTab && !host) {
        toast.error("Open the plan's project tab first, then send again");
        return null;
      }
      const tab = addTab(cfg.workDir || repoRoot, { name: plan.title || UNTITLED_PLAN, planHost: host, background: true, focus: false });
      id = tab.id;
      updatePlan(repoRoot, plan.id, { tabId: id });
    }
    switchTab(id); // shown while it starts, in case Claude asks to trust the folder
    const wait = new AbortController();
    startWaits.current.get(plan.id)?.abort();
    startWaits.current.set(plan.id, wait);
    setStarting((s) => new Set(s).add(plan.id));
    const ok = await agentStarted(id, AGENT_START_TIMEOUT_MS, wait.signal);
    if (startWaits.current.get(plan.id) === wait) {
      startWaits.current.delete(plan.id);
      setStarting((s) => {
        const next = new Set(s);
        next.delete(plan.id);
        return next;
      });
    }
    if (wait.signal.aborted) return null; // cancelled: a silent stop
    if (!ok) {
      toast.error(`Claude didn't start in the plan's terminal "${plan.title || UNTITLED_PLAN}". Show it (terminal), launch Claude (Ctrl+K), then send again.`);
      return null;
    }
    await sleep(AGENT_SETTLE_MS);
    return id;
  }, [tabs, activeTabId, addTab, wakeTab, switchTab, updatePlan, repoRoot, toast]);

  // Set up git, then make sure the plan's terminal is open. Its id, or null: don't send.
  const prepareFor = useCallback(async (plan) => {
    const cfg = await setUpGit(plan);
    return cfg ? ensurePlanTab(plan, cfg) : null;
  }, [setUpGit, ensurePlanTab]);

  const handleImplement = useCallback(async (plan, chunk) => {
    const tabId = await withBusy(BUSY.chunk(chunk.id), () => prepareFor(plan));
    if (!tabId) return;
    if (!(await confirmSend(plan, chunk, tabId))) return;
    await withBusy(BUSY.chunk(chunk.id), () => implementChunk(repoRoot, plan.id, chunk.id, tabId));
  }, [confirmSend, prepareFor, withBusy, implementChunk, repoRoot]);

  const handleAutopilot = useCallback(async (plan) => {
    const cfg = await setUpGit(plan);
    if (!cfg) return;
    // Changes already in the tree would be swept into the first chunk's commit.
    let dirty = 0;
    for (const repo of planGit({ git: cfg }).repos) {
      dirty += await dirtyCount(workPath(repo)).catch(() => 0);
    }
    const firstRun = !getSettings().autopilotTipSeen;
    const ok = await confirm({
      title: dirty ? `${dirty} uncommitted change${dirty === 1 ? '' : 's'} in the repo` : 'Run the plan on auto-pilot?',
      description: [
        dirty && 'The agent may commit them along with the first chunk. Commit or stash them first to keep chunks clean.',
        `Chunks go to the plan's own terminal in this tab (opened in ${cfg.workDir || repoRoot} if needed) one at a time, each committed before the next.`,
        'You are notified when it finishes, needs you, or hits an error.',
        firstRun && 'Permission prompts pause the run: launch the agent with accept-edits to leave it unattended.',
      ].filter(Boolean).join(' '),
      confirmLabel: dirty ? 'Start anyway' : 'Start auto-pilot',
      destructive: false,
    });
    if (!ok) return;
    setSetting('autopilotTipSeen', true);
    const tabId = await ensurePlanTab(plan, cfg);
    if (!tabId) return;
    if (!(await confirmSend(plan, null, tabId))) return;
    try {
      await startAutopilot(repoRoot, plan.id, tabId);
    } catch (e) {
      toast.error(`Auto-pilot didn't start: ${e?.message || e}`);
    }
  }, [confirm, confirmSend, setUpGit, ensurePlanTab, startAutopilot, repoRoot, toast]);

  const handleResume = useCallback(async (plan) => {
    const cfg = await setUpGit(plan);
    if (!cfg) return;
    const tabId = await ensurePlanTab(plan, cfg);
    if (!tabId) return;
    try {
      await resumeAutopilot(repoRoot, plan.id, tabId);
    } catch (e) {
      toast.error(`Auto-pilot didn't resume: ${e?.message || e}`);
    }
  }, [setUpGit, ensurePlanTab, resumeAutopilot, repoRoot, toast]);

  // `:autopilot` from the command palette: the open plan, else the only plan
  // with a run going, else the only one with work left. The request is taken
  // once (takeAutopilotToggle clears it), so re-running on other changes is a
  // no-op; it waits only for the plans to load.
  const [toggleSeq, setToggleSeq] = useState(0);
  useEffect(() => subscribeAutopilotToggle(() => setToggleSeq((n) => n + 1)), []);
  useEffect(() => {
    if (!plans || !takeAutopilotToggle()) return;
    const only = (list) => (list.length === 1 ? list[0] : null);
    const target = openPlan
      || only(plans.filter((p) => isAutopilotLive(p.autopilot)))
      || only(plans.filter((p) => p.split === SPLIT_STATUS.DONE && nextChunkId(p)));
    if (!target) {
      toast.info('Open a plan, then run :autopilot');
      return;
    }
    setOpenPlanId(target.id);
    if (target.autopilot?.status === AUTOPILOT_STATUS.RUNNING) {
      stopAutopilot(repoRoot, target.id);
      toast.info('Auto-pilot off');
    } else if (target.autopilot?.status === AUTOPILOT_STATUS.PAUSED || target.autopilot?.status === AUTOPILOT_STATUS.FAILED) {
      handleResume(target);
    } else {
      handleAutopilot(target);
    }
  }, [plans, toggleSeq, openPlan, setOpenPlanId, repoRoot, stopAutopilot, handleResume, handleAutopilot, toast]);

  return { prepareFor, confirmSend, handleImplement, handleAutopilot, handleResume, starting, cancelStart };
}
