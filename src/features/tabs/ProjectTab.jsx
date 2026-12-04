import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo, startTransition } from "react";
import { Terminal } from "../../components/Terminal";
import { LaunchAgentPrompt } from "../../components/LaunchAgentPrompt";
import { NoPluginBanner } from "../../components/NoPluginBanner";
import { TAB_CLI_PROCESSES, tabCliProcess } from "../../lib/agentClis";
import { useToast } from "../toast/ToastContext";
import { Layout } from "../../components/Layout";
import { StatusBar } from "../../components/StatusBar";
import { TabBarStatusSlot } from "./TabBar";
import { TabShownContext } from "./tabShown";
import { ZEN_LINE_MARK_SLOT_ID, ZEN_LINE_TOKENS_SLOT_ID } from "../zen/ZenLine";
import { formatTokenCount } from "../token-budget/tokenCalculations";
import { format } from "date-fns";
import { ZenStrip } from "../zen/ZenStrip";
import { LirahMark } from "../../components/LirahMark";
import { LeftSidebar, LeftSidebarRail } from "../../components/LeftSidebar";
import { usePromptTemplates } from "../templates";
import { useTheme } from "../../contexts/ThemeContext";
import { useWatcher } from "../watcher";
import { useBookmarks } from "../bookmarks";
import { tabDisplayName, useTabActions } from "./TabContext";
import { invoke } from "@tauri-apps/api/core";
import { useBranchName } from "../git/useBranchName";
import { registerTabSession, getTabSession, getLastOutputAt } from "./terminalActivity";
import { getAgentHookState, getAgentTranscript, subscribeAgentHooks } from "./agentHookState";
import { getTabTranscript, rememberTabTranscript } from "../../lib/terminalSessions";
import { useTabContextFill } from "./tabContextFill";
import { useTabAutoCommit } from "./tabAutoCommit";
import { registerTabPrompt } from "./tabPrompts";
import { useLinkedRepos, unlinkRepo } from "./useLinkedRepos";
import { treeMarks, useTabFeatures } from "../feature-map/useTabFeatures";
import { useAutoChangelog } from "../git/useAutoChangelog";
import { useAutoCommit } from "../git/useAutoCommit";
import { useAutoMerge } from "../git/useAutoMerge";
import { useFlatViewNavigation } from "../../hooks/useFlatViewNavigation";
import { useViewModeShortcuts } from "../../hooks/useViewModeShortcuts";
import { useTextareaShortcuts } from "../../hooks/useTextareaShortcuts";
import { useHelpShortcut } from "../../hooks/useHelpShortcut";
import { useBookmarksShortcut } from "../bookmarks";
import { useClaudeLauncher } from "../cli-selection";
import { launchOptions } from "./launchOptions";
import { relaunchCli as relaunchInTab } from "./relaunch";
import { killTabCli } from "./killTabCli";
import { useFileSymbols } from "../file-analysis/useFileSymbols";
import { useTokenUsage } from "../token-budget/useTokenUsage";
import { useTokenUsageValue } from "../token-budget/tokenUsageStore";
import { useTypeChecker } from "../../hooks/useTypeChecker";
import { clearCliInput, usePromptSender } from "../../hooks/usePromptSender";
import { usePromptStore } from "../../hooks/usePromptStore";
import { usePromptDraft } from "../../hooks/usePromptDraft";
import { getDraft } from "../../lib/promptDrafts";
import { buildPrompt } from "../../hooks/buildPrompt";
import { usePromptContextSync } from "../../hooks/usePromptContextSync";
import { ContextStatus } from "../../components/textarea-panel/ContextStatus";
import { summarizeContext } from "../../components/textarea-panel/contextSummary";
import { escapeShellPath, isAbsolute, basename } from '../../utils/pathUtils';
import { useOrchestrationCheck } from "../../hooks/useOrchestrationCheck";
import { TokenBudgetProvider } from "../token-budget/TokenBudgetContext";
import { SecondaryTerminal } from "../../components/SecondaryTerminal";
import { PlanningPanel } from "../planning/PlanningPanel";
import { usePlanningMode } from "../planning/planningModeStore";
import { TextareaPanel } from "../../components/textarea-panel/textarea-panel";
import { SidebarProvider } from "@/components/ui/sidebar";
import { DialogHost } from "../../components/DialogHost";
import { FileSelectionProvider } from "../file-groups";

// Domain hooks
import { useSecondaryTerminal } from "../../hooks/useSecondaryTerminal";
import { setFocusMode } from "../../lib/focusMode";
import { useDialogs } from "../../hooks/useDialogs";
import { DialogScope } from "../dialogs/DialogProvider";
import { useTerminalSettings } from "../../hooks/useTerminalSettings";
import { useCompactionHook } from "../compact/useCompactionHook";
import { useAtMention } from "../at-mention";
import { useFileSelection } from "../file-groups";
import { useSidebarSearch } from "../../hooks/useSidebarSearch";
import { useTreeView } from "../../hooks/useTreeView";
import { useSidebar } from "../../hooks/useSidebar";
import { useCliRunning } from "./useTabsSummary";
import { useSeededSetting, useSetting, getSettings } from "../settings/settingsStore";
import { CommandPalette, useCommandPalette } from "../command-palette/command-palette";
import { useTabShortcuts } from "./useTabShortcuts";
import { useTabCommands } from "./useTabCommands";
import { perfTabSwitchStep } from "../../lib/perf";
import { Lamp } from "../../components/instrument/Lamp.jsx";

// currentPath doubles as sidebar status text ('Waiting for terminal...',
// 'Error loading directory') before the terminal session exists. Terminals
// spawned with that text as projectDir fall back to the home dir, and the
// cwd monitor then persists home over the tab's restored path — so anything
// that treats currentPath as a filesystem path must go through this guard.
// Loaded on first open, mounted only while open.

// Billable in+out across today's sessions, as the budget figure counts them.
function todayTokens(stats) {
  const today = format(new Date(), 'yyyy-MM-dd');
  return (stats?.daily_activity || []).filter((r) => r.date === today)
    .reduce((n, r) => n + (r.billable_input_tokens || 0) + (r.billable_output_tokens || 0), 0);
}

function isRealPath(p) {
  return !!p && isAbsolute(p);
}

// A callback whose identity never changes but always runs the latest `fn`.
// For handlers built from sources that aren't memoized (useFlatViewNavigation,
// the bookmarks context), so the memoized sidebar can keep its props stable.
function useStableHandler(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

// Feeds the tabs pane's context-fill moon from the usage store. Its own
// component, so a usage poll re-renders this and not the tab.
function TabContextFillSync({ tabId, isActive, tokenUsageStore, terminalSessionId }) {
  const tokenUsage = useTokenUsageValue(tokenUsageStore);
  useTabContextFill(tabId, isActive, tokenUsage, terminalSessionId);
  return null;
}

// Boot placeholder pacing (see ProjectTabInner): how long an agent without
// Lirah's hooks gets before we stop waiting for its SessionStart, how long its
// output must be quiet before it counts as drawn, and the hard cap after which
// the placeholder lifts whatever happened.
const AGENT_START_GRACE_MS = 5_000;
const AGENT_QUIET_MS = 400;
const BOOT_PLACEHOLDER_MAX_MS = 20_000;

// Covers a tab while it starts up on first visit: the contents mount and the
// shell spawns, then the agent starts. Same vocabulary as the startup splash,
// at pane scale.
function TabBootPlaceholder({ projectPath, stage }) {
  const name = basename(projectPath ?? '', 'project');
  return (
    <div
      role="status"
      aria-label={`Starting ${name}`}
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3"
      style={{ backgroundColor: 'var(--ins-gutter)' }}
    >
      <span className="ins-name text-[16px] text-foreground">{name}</span>
      <span className="h-px w-56 bg-[var(--ins-edge)]" aria-hidden="true" />
      <span className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
        <Lamp state="on" blink />
        {stage === 'agent' ? 'starting agent' : 'starting shell'}
      </span>
    </div>
  );
}

// Memoized: App re-renders on every tab switch and tab-path update, which
// must not re-render the tabs whose props didn't change.
// visible: on screen (layout, polls, fit, rendering). isActive: focused (keys,
// palette, status slot, dialogs, terminal focus). column/columns: this visible
// tab's slot among the side-by-side visible tabs.
export const ProjectTab = memo(function ProjectTab({ projectPath, customLabel, label, isActive, visible = isActive, column = 0, columns = 1, tabId, workspaceId, compactionHook = false, launchOnStart = false, background = false, master = false, planHost, availableUpdate }) {
  // Inactive tabs stay mounted so terminals don't lose state, but we can't
  // use display:none — xterm's renderer pauses against a zero-size box and
  // pixels go stale, so when the tab returns the canvas blits the old frame
  // over Claude Code's new paint. We also can't use display:contents — the
  // wrapper has no box, ResizeObserver readings drift, and layout sizing
  // depends on the grandparent. Instead all tabs share the same absolute box
  // inside a position:relative parent, keep their full dimensions (so xterm
  // sees real sizes and fit() stays correct), and inactive ones are moved out
  // of the viewport with a translate.
  //
  // Off screen is also what stops background tabs burning CPU: xterm pauses
  // its renderer through an IntersectionObserver on the screen element, so a
  // terminal that no longer intersects stops painting, and resumes with a full
  // refresh on return.
  //
  // No visibility:hidden or pointer-events:none on top: both are inherited, so
  // flipping them restyles every element of both tabs on each switch, which
  // held the switch frame back. Off screen, nothing can be seen or clicked
  // anyway; aria-hidden keeps the tab out of the accessibility tree.
  const style = {
    position: 'absolute',
    inset: 0,
    // Visible tabs split the box into equal columns; hidden ones keep the full box.
    // Always set: dropping `left` would clear the left that `inset` set (leaving Zen broke the layout).
    left: visible && columns > 1 ? `${(column * 100) / columns}%` : 0,
    width: visible && columns > 1 ? `${100 / columns}%` : '100%',
    display: 'flex',
    flexDirection: 'column',
    transform: visible ? 'none' : 'translateX(-200vw)',
    zIndex: visible ? 1 : 0,
  };
  const { switchTab } = useTabActions();

  // The switch itself is just the style above. Re-rendering the tab contents
  // for the new isActive (both tabs, ~25 ms each), the work that follows it
  // (git stats, watchers, polls) and a first-visit mount all wait until the
  // frame showing the new tab has painted, so it appears before React gets
  // to it.
  const [innerActive, setInnerActive] = useState(isActive);
  const [innerVisible, setInnerVisible] = useState(visible);
  useEffect(() => {
    if (innerActive === isActive && innerVisible === visible) return;
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      timer = setTimeout(() => startTransition(() => {
        setInnerActive(isActive);
        setInnerVisible(visible);
      }), 0);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [isActive, innerActive, visible, innerVisible]);

  // Restored tabs boot on first activation, not at startup: each one spawns a
  // PTY, a WebGL context and its pollers, so N persisted tabs used to cost N
  // of everything before the user looked at any but one. Once booted a tab
  // stays mounted, as before.
  // A background tab (woken by the master agent) boots without being shown.
  const [booted, setBooted] = useState(visible || background);
  // Booted later, by switching to it (not opened, restored on screen, or woken).
  const [bootedOnSwitch] = useState(!booted);
  const [autoLaunchCli] = useSetting('autoLaunchCli', workspaceId);
  const [launchOnTabSwitch] = useSetting('launchOnTabSwitch');
  // Auto-launch for this tab's fresh shells; a tab first shown by switching to it can opt out.
  const autoLaunch = autoLaunchCli && (launchOnTabSwitch || !bootedOnSwitch);
  // No agent on its way: the launch plate covers the pane from the start, no splash first.
  const noAgentComing = !launchOnStart && !background && !autoLaunch;
  if ((innerVisible || background) && !booted) setBooted(true);

  // Latched once the tab is first ready (shell up, agent started and drawn);
  // until then the placeholder covers the pane. A shell or agent that never
  // comes up must not hide the tab for good, so the placeholder also gives up.
  const [ready, setReady] = useState(false);
  const [bootStage, setBootStage] = useState('shell');
  const markReady = useCallback(() => setReady(true), []);
  // The unsent prompt this tab was left with (lib/promptDrafts).
  const [draft] = useState(() => getDraft(tabId));
  useEffect(() => {
    if (!booted || ready) return;
    const timer = setTimeout(markReady, BOOT_PLACEHOLDER_MAX_MS);
    return () => clearTimeout(timer);
  }, [booted, ready, markReady]);

  const content = useMemo(() => booted && (
    <DialogScope scope={tabId} active={innerActive}>
      <FileSelectionProvider initialFiles={draft?.files}>
        <ProjectTabInner draft={draft} projectPath={projectPath} customLabel={customLabel} label={label} zenKey={columns > 1 ? column + 1 : null} rightEdge={column === columns - 1} isActive={innerActive} visible={innerVisible} tabId={tabId} workspaceId={workspaceId} compactionHook={compactionHook} launchOnStart={launchOnStart} background={background} autoLaunch={autoLaunch} master={master} planHost={planHost} availableUpdate={availableUpdate} onReady={markReady} onBootStage={setBootStage} />
      </FileSelectionProvider>
    </DialogScope>
  ), [booted, draft, tabId, workspaceId, innerActive, innerVisible, projectPath, customLabel, label, column, columns, compactionHook, launchOnStart, background, autoLaunch, master, planHost, availableUpdate, markReady]);

  // Move keyboard focus right after the frame showing the new tab, ahead of the
  // deferred render, so keys reach the tab on screen and not the hidden one.
  // Not before that frame: focusing the terminal of a tab that was just made
  // visible costs ~60 ms in WebKitGTK and would hold the frame back.
  const shown = useMemo(() => ({ visible, active: isActive }), [visible, isActive]);

  const paneRef = useRef(null);
  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    if (!isActive) {
      if (pane.contains(document.activeElement)) document.activeElement.blur();
      return;
    }
    perfTabSwitchStep('shown');
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      perfTabSwitchStep('frame-start');
      timer = setTimeout(() => {
        perfTabSwitchStep('shown-painted');
        // Under the agent view the terminal takes no keys; the prompt box is the input.
        const target = pane.querySelector('[data-agent-view]') ? '[data-pane="3"] textarea' : '[data-pane="2"] .xterm-helper-textarea';
        pane.querySelector(target)?.focus({ preventScroll: true });
        perfTabSwitchStep('focused');
      }, 0);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [isActive]);

  return (
    <div
      ref={paneRef}
      style={style}
      aria-hidden={!visible}
      data-tab-pane
      data-tab-active={isActive || undefined}
      // A click in another column focuses it.
      onPointerDownCapture={visible && !isActive ? () => switchTab(tabId) : undefined}
    >
      <TabShownContext.Provider value={shown}>{content}</TabShownContext.Provider>
      {!ready && !noAgentComing && <TabBootPlaceholder projectPath={projectPath} stage={bootStage} />}
    </div>
  );
});

function ProjectTabInner({ draft, projectPath, customLabel, label, zenKey, rightEdge, isActive, visible, tabId, workspaceId, compactionHook, launchOnStart, background, autoLaunch, master, planHost, availableUpdate, onReady, onBootStage }) {
  const { theme, themes, changeTheme } = useTheme();
  const { fileWatchingEnabled } = useWatcher();
  const { getTemplateById } = usePromptTemplates();
  const { bookmarks, updateBookmark } = useBookmarks();
  const { updateTabPath, clearTabLaunch, togglePlanTerminal } = useTabActions();
  const planBack = useCallback(() => togglePlanTerminal(tabId), [togglePlanTerminal, tabId]);
  // A tab opened with `lirah tabs open --launch` starts its agent on its first
  // fresh shell even with auto-launch off. Read once at mount and cleared from
  // the tab right away, so a reload never launches it a second time.
  // A background boot always starts the agent: the master is waiting to send it work.
  const [launchRequested] = useState(launchOnStart || background);
  useEffect(() => {
    if (launchOnStart) clearTabLaunch(tabId);
  }, [launchOnStart, clearTabLaunch, tabId]);

  // Core terminal state
  const [terminalSessionId, setTerminalSessionId] = useState(null);
  const [terminalKey, setTerminalKey] = useState(0);
  const terminalRef = useRef(null);
  const searchInputRef = useRef(null);

  // Textarea state
  // The full prompt box, or (closed) the one-line context status in its place.
  const [textareaVisible, setTextareaVisible] = useState(() => getSettings().promptBoxOnStart);
  // The prompt text lives in a store, not state: typing must re-render only
  // the textarea panel, not this whole tab.
  const promptStore = usePromptStore(draft?.text);
  const setTextareaContent = promptStore.set;
  const textareaRef = useRef(null);
  const { linkedRepos, clearLinkedRepos } = useLinkedRepos(tabId);
  const { pinnedFeatures, markedFiles, clearFeatures } = useTabFeatures(tabId);
  const featureMarks = useMemo(() => (markedFiles ? treeMarks(projectPath, markedFiles) : null), [projectPath, markedFiles]);
  // Last-used file view (flat/tree) is the default for new tabs.
  const [viewMode, setViewMode] = useSeededSetting('viewMode');

  // Template state
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);

  // Terminal ready state
  const [terminalReady, setTerminalReady] = useState(false);

  // A freshly spawned shell, until its agent auto-launches. A shell reclaimed
  // after a webview reload is left as it was.
  const freshShellRef = useRef(null);
  // Stable callback for terminal session ready (avoids inline arrow in JSX)
  const handleSessionReady = useCallback((id, { reattached = false } = {}) => {
    freshShellRef.current = reattached ? null : id;
    setTerminalSessionId(id);
  }, []);

  // The agent view covers the terminal: prompts go through the prompt box.
  // When the terminal comes back it is because the TUI wants an answer.
  const activeRef = useRef(isActive);
  activeRef.current = isActive;
  const handleAgentViewChange = useCallback((shown) => {
    if (shown) setTextareaVisible(true);
    if (!activeRef.current) return;
    requestAnimationFrame(() => (shown ? textareaRef.current : terminalRef.current)?.focus?.());
  }, []);

  // Domain hooks
  const settings = useTerminalSettings(workspaceId);
  const toast = useToast();
  const dialogs = useDialogs(tabId);

  const flatView = useFlatViewNavigation(terminalSessionId);
  const { folders, currentPath, setCurrentPath } = flatView;
  // useFlatViewNavigation returns fresh functions each render.
  const loadFolders = useStableHandler(flatView.loadFolders);
  const navigateToParent = useStableHandler(flatView.navigateToParent);

  // Set currentPath from projectPath prop on mount
  useEffect(() => {
    if (projectPath) {
      setCurrentPath(projectPath);
    }
  }, [projectPath]);

  // Directory terminals spawn in: currentPath once it holds a real path,
  // otherwise the tab's persisted project path.
  const resolvedProjectDir = isRealPath(currentPath) ? currentPath : projectPath;


  // Refs for current values in async callbacks
  const currentPathRef = useRef(currentPath);

  useEffect(() => { currentPathRef.current = currentPath; }, [currentPath]);

  const typeChecker = useTypeChecker(currentPath, { setTextareaVisible, setTextareaContent });
  const sidebar = useSidebar({ resetTypeChecker: typeChecker.resetTypeChecker });

  const fileSymbolsHook = useFileSymbols();
  const { extractFileSymbols, clearFileSymbols, clearAllSymbols, isAnalyzable, formatFileAnalysis, getLineCount, getViewModeLabel } = fileSymbolsHook;

  const fileSelection = useFileSelection();

  // Register symbol callbacks and currentPath with file selection context
  useEffect(() => {
    fileSelection.registerSymbolCallbacks({ clearFileSymbols, isAnalyzable, extractFileSymbols, clearAllSymbols });
  }, [clearFileSymbols, isAnalyzable, extractFileSymbols, clearAllSymbols]);

  useEffect(() => {
    fileSelection.registerCurrentPath(currentPath);
  }, [currentPath]);

  usePromptDraft(tabId, draft, {
    promptStore, linkedRepos, isAnalyzable, extractFileSymbols,
    selectedFiles: fileSelection.selectedFiles, fileStates: fileSelection.fileStates,
  });

  const secondary = useSecondaryTerminal(terminalRef);
  // Planning mode takes the secondary terminal's half of the row (it keeps running, hidden).
  const planning = usePlanningMode(tabId);
  // Planning's own fold of the files pane, apart from sidebarOpen so normal mode keeps its pane.
  const [planFold, setPlanFold] = useState(planning);
  const foldPane = useCallback(() => setPlanFold(true), []);
  // Entering planning folds the pane; leaving resets it. Layout effect so the full pane never paints first.
  useLayoutEffect(() => setPlanFold(planning), [planning]);

  const { changelogStatus, dismissChangelogStatus } = useAutoChangelog(
    currentPath,
    settings.autoChangelogEnabled,
    settings.autoChangelogTarget,
    settings.autoChangelogTrigger,
    settings.autoChangelogCli,
  );

  const autoCommit = useAutoCommit(settings.autoCommitCli, settings.autoCommitCustomPrompt);
  useTabAutoCommit(tabId, autoCommit.stage);
  const autoMerge = useAutoMerge();

  const sidebarSearch = useSidebarSearch();
  // Polled while active: the terminal legend shows the Claude mark while claude runs.
  const cliRunning = useCliRunning(terminalSessionId, visible);

  const treeView = useTreeView({
    terminalSessionId,
    setCurrentPath,
    initializeSearch: sidebarSearch.initializeSearch,
    searchResults: sidebarSearch.searchResults,
    isActive: visible,
    // A running agent can't cd the shell, and in the sandbox the cwd lookup
    // would read the agent's own child processes, so follow only a bare shell.
    followCwd: visible && sidebar.sidebarOpen && viewMode === 'tree' && cliRunning === null,
  });

  // Terminate any running CLI process in the terminal before navigation
  const terminateCliProcess = useCallback(async (launch) => {
    if (!terminalSessionId) return;
    // A killed CLI leaves its terminal modes on (mouse tracking...): relaunchInTab resets
    // the display before and after the kill and Ctrl+C's the shell (see relaunch.js).
    // The backend returns once the pid is gone, so only a short settle is left for the prompt.
    // A CLI that cannot be stopped rejects: callers must not type into it.
    await relaunchInTab({
      kill: () => killTabCli({ invoke, sessionId: terminalSessionId, names: TAB_CLI_PROCESSES }),
      writeDisplay: (data) => terminalRef.current?.writeDisplay?.(data),
      writePty: (data) => invoke('write_to_terminal', { sessionId: terminalSessionId, data }),
      launch,
      delayMs: 150,
    });
  }, [terminalSessionId]);

  const { tokenUsageStore, projectStats, refreshProjectStats } = useTokenUsage(currentPath, terminalSessionId, visible && !!currentPath && !secondary.secondaryFullscreen);

  const compaction = useCompactionHook({ tabId, terminalSessionId, enabled: compactionHook });


  const atMention = useAtMention({
    search: sidebarSearch.search,
    toggleFileSelection: fileSelection.toggleFileSelection,
    setTextareaContent,
    textareaRef,
    rootPath: currentPath,
  });

  // Claude launcher
  const { launchClaude: launchCli, cliAvailability } = useClaudeLauncher(terminalSessionId, terminalRef, settings.selectedCli);
  // Every launch carries the tab's system prompt; extra arguments (click events) are ignored.
  const launchClaude = useCallback(() => launchCli(launchOptions({ master, voice: getSettings().agentVoice, comments: getSettings().codeComments })), [launchCli, master]);
  // A claude started by hand: stop it and start it again with the plugin.
  const relaunchCli = useCallback(async () => {
    try {
      await terminateCliProcess(launchClaude);
    } catch (error) {
      toast.error(`Couldn't stop the CLI, try again: ${error?.message || error}`);
    }
  }, [terminateCliProcess, launchClaude, toast.error]);

  // Remember the conversation this tab's agent is in, for launchFresh after a restart.
  useEffect(() => {
    const id = terminalSessionId;
    if (!id) return;
    return subscribeAgentHooks((change) => {
      const path = change?.sessionId === id && getAgentTranscript(id);
      if (path) rememberTabTranscript(tabId, path);
    });
  }, [terminalSessionId, tabId]);

  // Every fresh shell starts the tab's agent, so a tab opens straight into it
  // (with auto-launch off, or launch on tab switch off for a tab first shown
  // by switching to it, only a tab opened with a launch request does).
  // Waits until the tab is first shown, so restoring many tabs at startup
  // doesn't start every agent at once. Typing into the shell first cancels it.
  const launchFresh = useStableHandler(async () => {
    // Continue the tab's last conversation if its transcript is still there
    // (claude writes none for a session that never got a prompt).
    const transcript = settings.selectedCli === 'claude-code' ? getTabTranscript(tabId) : null;
    const resume = transcript && await invoke('path_exists', { path: transcript }).catch(() => false);
    const resumeId = resume ? transcript.split(/[\\/]/).pop().replace(/\.jsonl$/, '') : null;
    return launchCli(launchOptions({ master, resumeId, voice: getSettings().agentVoice, comments: getSettings().codeComments }));
  });

  useEffect(() => {
    const id = terminalSessionId;
    if (!(autoLaunch || launchRequested) || !(visible || background) || !terminalReady || !id || freshShellRef.current !== id) return;
    const cancel = (e) => {
      // Keys typed in another tab (the master) must not cancel a background launch.
      if (!isActive) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key.length !== 1 && e.key !== 'Enter' && e.key !== 'Backspace') return;
      if (e.target instanceof Element && e.target.closest('[data-pane="2"]')) {
        freshShellRef.current = null;
        onReady?.(); // No agent coming; the shell is what there is to show.
      }
    };
    window.addEventListener('keydown', cancel, true);
    // Give the shell a moment to print its prompt.
    const timer = setTimeout(() => {
      if (freshShellRef.current !== id) return;
      freshShellRef.current = null;
      launchFresh();
    }, 300);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', cancel, true);
    };
  }, [autoLaunch, launchRequested, isActive, visible, background, terminalReady, terminalSessionId, launchFresh, onReady]);

  // When the boot placeholder can lift. Without an agent on its way (auto-launch
  // off, or a shell reclaimed after a reload), as soon as the shell is up.
  // Otherwise once the agent has started — its SessionStart hook, or a few
  // seconds for CLIs without Lirah's hooks — and its screen has stopped
  // drawing, so the placeholder doesn't lift onto a half-painted TUI.
  useEffect(() => {
    const id = terminalSessionId;
    if (!terminalReady || !id) return;
    const agentComing = (autoLaunch || launchRequested) && freshShellRef.current === id;
    if (!agentComing) {
      onReady?.();
      return;
    }
    onBootStage?.('agent');
    const startedAt = Date.now();
    let timer = 0;
    const check = () => {
      const now = Date.now();
      const started = !!getAgentHookState(id) || now - startedAt > AGENT_START_GRACE_MS;
      const quiet = now - (getLastOutputAt(id) || 0) >= AGENT_QUIET_MS;
      if (started && quiet) onReady?.();
      else timer = setTimeout(check, 100);
    };
    check();
    return () => clearTimeout(timer);
  }, [terminalReady, terminalSessionId, autoLaunch, launchRequested, onReady, onBootStage]);

  const orchestrationCheck = useOrchestrationCheck();

  // Delete orchestration folder
  const handleDeleteOrchestration = useCallback(async () => {
    if (!currentPath) return;
    try {
      const orchDir = `${currentPath}/.orchestration`;
      const exists = await invoke('path_exists', { path: orchDir });
      if (!exists) return;
      await invoke('write_to_terminal', {
        sessionId: terminalSessionId,
        data: `rm -rf "${orchDir}"\r`
      });
      await new Promise(resolve => setTimeout(resolve, 300));
    } catch (error) {
      console.error('Failed to delete orchestration:', error);
    }
  }, [currentPath, terminalSessionId]);

  // Navigate to bookmark. Jumping to a saved repo kills the CLI that was running
  // in the old directory, so it's relaunched in the new one — otherwise opening a
  // starred repo drops you at a bare shell and you have to press Ctrl+K yourself.
  //
  // A fresh shell also launches the agent on its own (see the effect below).
  // `autoLaunch: false` is for callers that run their own launch sequence.
  // The bookmarks context hands out a new updateBookmark each render.
  const updateBookmarkStable = useStableHandler(updateBookmark);
  const navigateToBookmark = useCallback(async (bookmark, { autoLaunch = true } = {}) => {
    if (!terminalSessionId) return;
    try {
      await terminateCliProcess();
      // The flat view's loadFolders does its own cd and sets the path.
      if (viewMode === 'flat') {
        await loadFolders(bookmark.path);
      } else {
        await invoke('write_to_terminal', { sessionId: terminalSessionId, data: `cd ${escapeShellPath(bookmark.path)}\r` });
        await new Promise(resolve => setTimeout(resolve, 100));
        const cwd = await invoke('get_terminal_cwd', { sessionId: terminalSessionId });
        // Moving currentPath moves the tab path, branch and stats with it.
        setCurrentPath(cwd);
        if (viewMode === 'tree') await treeView.loadTreeData({ root: cwd });
      }
      updateBookmarkStable(bookmark.id, { lastAccessedAt: Date.now() });
      terminalRef.current?.focus?.();
      if (autoLaunch && settings.autoLaunchCli) {
        // Let the cd settle so the CLI starts in the new directory.
        await new Promise(resolve => setTimeout(resolve, 200));
        await launchClaude();
      }
    } catch (error) {
      console.error('Failed to navigate to bookmark:', error);
      toast.error(`Couldn't open ${bookmark.name || bookmark.path}: ${error?.message || error}`);
    }
  }, [terminalSessionId, viewMode, loadFolders, setCurrentPath, treeView.loadTreeData, updateBookmarkStable, terminateCliProcess, settings.autoLaunchCli, launchClaude, toast.error]);

  // Git changes handler
  const handleGitChanges = useCallback((changes) => {
    // A file that stops being untracked (staged/committed) still exists, so
    // only additions, deletions and restored deletions change the tree.
    if (changes.newDeleted.length > 0 || changes.noLongerUntracked.some(c => c.status === 'deleted')) {
      // Silent: keep the tree mounted (scroll, open folders) instead of flashing the spinner.
      treeView.loadTreeData({ silent: true });
    } else if (changes.newUntracked.length > 0) {
      treeView.handleIncrementalUpdate(changes, currentPath);
    }
  }, [treeView.handleIncrementalUpdate, treeView.loadTreeData, currentPath]);

  // View git diff
  const { setDiffFilePath, setDiffDialogOpen, setMarkdownFilePath, setMarkdownViewerOpen } = dialogs;
  const viewFileDiff = useCallback((filePath) => {
    setDiffFilePath(filePath);
    setDiffDialogOpen(true);
  }, [setDiffFilePath, setDiffDialogOpen]);

  // View markdown file
  const viewMarkdownFile = useCallback((filePath) => {
    setMarkdownFilePath(filePath);
    setMarkdownViewerOpen(true);
  }, [setMarkdownFilePath, setMarkdownViewerOpen]);

  // Collect markdown file paths
  const markdownFiles = useMemo(() => {
    if (!dialogs.markdownViewerOpen) return [];
    const paths = [];
    const collect = (nodes) => {
      for (const node of nodes) {
        if (node.is_dir && node.children) collect(node.children);
        else if (!node.is_dir && node.name.endsWith('.md')) paths.push(node.path);
      }
    };
    collect(treeView.treeData);
    return paths;
  }, [treeView.treeData, dialogs.markdownViewerOpen]);

  // Handle textarea changes (detect @ mentions)
  const handleTextareaChange = useCallback((newValue) => {
    setTextareaContent(newValue);
    const mention = atMention.extractAtMention(newValue);
    atMention.setAtMentionQuery(mention);
  }, [atMention.extractAtMention, atMention.setAtMentionQuery]);

  // Search focus handler
  const handleSearchFocus = useCallback(() => {
    if (viewMode === 'tree' && sidebar.sidebarOpen) {
      searchInputRef.current?.focus();
    }
  }, [viewMode, sidebar.sidebarOpen]);

  const clearSelectedTemplate = useCallback(() => setSelectedTemplateId(null), []);

  // Prompt sender
  const sendTextareaToTerminal = usePromptSender({
    terminalSessionId, terminalRef, getTextareaContent: promptStore.get,
    selectedFiles: fileSelection.selectedFiles,
    currentPath, fileStates: fileSelection.fileStates,
    keepFilesAfterSend: settings.keepFilesAfterSend,
    selectedTemplateId, getTemplateById,
    formatFileAnalysis, getLineCount, getViewModeLabel,
    setTextareaContent,
    clearFileSelection: fileSelection.clearFileSelection,
    clearSelectedTemplate,
    linkedRepos,
    clearLinkedRepos,
    pinnedFeatures,
    clearFeatures,
  });

  // The prompt as the sender builds it, minus the typed text: the cost
  // estimate prices it, so keystrokes don't redo file analysis.
  const promptBase = useMemo(() => buildPrompt({
    textareaContent: '',
    selectedFiles: fileSelection.selectedFiles,
    currentPath,
    fileStates: fileSelection.fileStates,
    selectedTemplateId,
    getTemplateById,
    formatFileAnalysis,
    getLineCount,
    getViewModeLabel,
    linkedRepos,
    pinnedFeatures,
  }), [
    fileSelection.selectedFiles, currentPath, fileSelection.fileStates,
    selectedTemplateId, getTemplateById, formatFileAnalysis, getLineCount, getViewModeLabel,
    linkedRepos, pinnedFeatures,
  ]);

  // A prompt typed in the terminal gets the selected context too (through
  // Lirah's Claude Code hook); afterwards the selection resets as on send.
  const keepFilesAfterSend = settings.keepFilesAfterSend;
  const resetContextAfterUse = useCallback(() => {
    clearSelectedTemplate();
    if (!keepFilesAfterSend) {
      fileSelection.clearFileSelection();
      clearLinkedRepos?.();
      clearFeatures();
    }
  }, [clearSelectedTemplate, keepFilesAfterSend,
    fileSelection.clearFileSelection, clearLinkedRepos, clearFeatures]);
  // What the context amounts to, kept by the sync hook for the "attached" line.
  const templateTitle = selectedTemplateId ? getTemplateById(selectedTemplateId)?.title : undefined;
  const contextSummary = useMemo(() => {
    return summarizeContext({
      fileCount: fileSelection.selectedFiles?.size || 0,
      repoCount: linkedRepos?.length || 0,
      templateTitle,
    });
  }, [fileSelection.selectedFiles, linkedRepos, templateTitle]);
  const { attachedSummary } = usePromptContextSync({
    terminalSessionId,
    contextText: promptBase.text,
    contextSummary,
    onContextUsed: resetContextAfterUse,
  });
  // Only Claude Code with the agent-state plugin loaded attaches it itself.
  const [agentStateHook] = useSetting('agentStateHook');
  // Zen hides the files pane and context status; their stored state stays as is.
  const [zenMode] = useSetting('zenMode');
  const hookDelivers = settings.selectedCli === 'claude-code' && agentStateHook;
  // Other CLIs: type the context into the terminal; the user adds the prompt.
  const insertContext = useCallback(async () => {
    if (!terminalSessionId || !promptBase.text) return;
    try {
      await invoke('write_to_terminal', { sessionId: terminalSessionId, data: `${promptBase.text}\n\n` });
      terminalRef.current?.focus?.();
      resetContextAfterUse();
    } catch (error) {
      toast.error(`Context not inserted: ${error?.message || error}`);
    }
  }, [terminalSessionId, promptBase.text, resetContextAfterUse, toast.error]);
  const unlinkTabRepo = useCallback((path) => unlinkRepo(tabId, path), [tabId]);
  const openPromptBox = useCallback(() => {
    setTextareaVisible(true);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);
  // Adds `text` to the prompt box without sending, so the user finishes it. A draft stays in front.
  const fillPrompt = useCallback((text) => {
    setTextareaContent((prev) => (prev?.trim() ? `${prev}\n${text}` : text));
    openPromptBox();
  }, [setTextareaContent, openPromptBox]);

  // Keyboard shortcut hooks
  useViewModeShortcuts({
    sidebarOpen: sidebar.sidebarOpen, setSidebarOpen: sidebar.setSidebarOpen,
    viewMode, setViewMode,
    onLoadFlatView: loadFolders, onLoadTreeView: treeView.loadTreeData,
    onLaunchClaude: launchClaude, agentRunning: cliRunning !== null, terminalSessionId,
    secondaryTerminalFocused: secondary.secondaryFocused,
    onToggleMarkdownFilter: treeView.handleToggleMarkdownFilter,
    isActive,
  });

  // Clear folder expansion when sidebar closes
  useEffect(() => {
    if (!sidebar.sidebarOpen) {
      treeView.collapseAllFolders();
    }
  }, [sidebar.sidebarOpen]);

  // The tab follows the project the app navigated to (bookmarks, folder
  // navigation), not a `cd` typed in the shell, so tab, branch and tree agree.
  useEffect(() => {
    if (tabId && isRealPath(currentPath) && currentPath !== projectPath) {
      updateTabPath(tabId, currentPath);
    }
  }, [currentPath, projectPath, tabId, updateTabPath]);

  // Lets the tabs summary pane find this tab's terminal activity.
  useEffect(() => {
    if (!terminalSessionId || !tabId) return;
    return registerTabSession(tabId, terminalSessionId);
  }, [tabId, terminalSessionId]);


  // Lets the tabs summary pane link other repos and attach files to this
  // tab's prompt.
  const addFilesRef = useRef(fileSelection.addFiles);
  addFilesRef.current = fileSelection.addFiles;
  const selectedCliRef = useRef(settings.selectedCli);
  selectedCliRef.current = settings.selectedCli;
  useEffect(() => {
    if (!tabId) return;
    // Pastes `text` into the terminal and submits it, like the prompt's send.
    // Long prompts (a late plan chunk runs to 30 KB) reach the agent in several
    // reads; without paste markers it can take a later burst for the whole
    // input and drop the start. Bracketed paste marks both ends, as a real
    // paste would. ESC is stripped so the text can't end the paste early.
    const send = async (text) => {
      const sessionId = getTabSession(tabId);
      if (!sessionId) throw new Error('This tab has no terminal yet');
      const data = terminalRef.current?.bracketedPaste?.()
        ? `\x1b[200~${text.replace(/\x1b/g, '')}\x1b[201~`
        : text;
      await clearCliInput(sessionId);
      await invoke('write_to_terminal', { sessionId, data });
      await new Promise((resolve) => setTimeout(resolve, 500));
      await invoke('write_to_terminal', { sessionId, data: '\r' });
    };
    return registerTabPrompt(tabId, {
      // Context added from elsewhere (a linked repo, another agent's edits)
      // stays in the mode the user types in: the context pane lists it for a
      // prompt typed in the terminal (the hook attaches it); only an open
      // prompt box takes focus.
      reveal: () => {
        requestAnimationFrame(() => textareaRef.current?.focus());
      },
      addFiles: (paths) => addFilesRef.current(paths),
      send,
      // Opens the merge dialog for another checkout of this repo, e.g. a plan's worktree.
      merge: (path, base) => {
        if (autoMergeStageRef.current === 'idle') autoMerge.trigger(path, base);
      },
      // Starts the agent on a fresh context, without focusing the terminal.
      // Only Claude Code reports the new session (a SessionStart hook).
      clearContext: async () => {
        const cli = selectedCliRef.current;
        await send(cli === 'opencode' ? '/new' : '/clear');
        return { reportsSessionStart: cli === 'claude-code' };
      },
    });
  }, [tabId]);

  // A closed tab's links go with it.
  useEffect(() => () => clearLinkedRepos(), [clearLinkedRepos]);
  useEffect(() => () => clearFeatures(), [clearFeatures]);

  // Get current git branch
  const branchName = useBranchName(secondary.secondaryFullscreen ? null : resolvedProjectDir, visible);

  // Keyboard shortcuts
  const { templateDropdownOpen, setTemplateDropdownOpen } = useTextareaShortcuts({
    textareaVisible, setTextareaVisible, textareaRef,
    onSendContent: sendTextareaToTerminal,
    selectedTemplateId, onSelectTemplate: setSelectedTemplateId,
    onRestoreLastPrompt: setTextareaContent,
    secondaryTerminalFocused: secondary.secondaryFocused,
    isActive,
  });

  useHelpShortcut({
    setShowHelp: dialogs.setShowHelp,
    secondaryTerminalFocused: secondary.secondaryFocused,
    isActive,
  });

  useBookmarksShortcut({
    setBookmarksPaletteOpen: dialogs.setBookmarksPaletteOpen,
    secondaryTerminalFocused: secondary.secondaryFocused,
    isActive,
  });

  // Fetch data when sidebar opens
  useEffect(() => {
    if (sidebar.sidebarOpen) {
      if (viewMode === 'flat') loadFolders();
      else if (viewMode === 'tree') treeView.loadTreeData();
    }
  }, [sidebar.sidebarOpen, viewMode]);

  // Auto-refresh sidebar when terminal session becomes available
  // The tree loader bails without a session, so a remembered tree view has to
  // load here too, not only the flat one.
  useEffect(() => {
    if (!terminalSessionId || !sidebar.sidebarOpen) return;
    if (viewMode === 'tree') treeView.loadTreeData();
    else if (folders.length === 0) loadFolders();
  }, [terminalSessionId]);

  // Auto-focus and re-fit terminal when this tab becomes active.
  // Double rAF: first frame lets the browser apply the display change and
  // recompute layout; second frame guarantees the box has real dimensions
  // before xterm measures and we force-flush a SIGWINCH. Without this, an
  // Ink-style TUI (e.g. Claude Code) repaints against the pre-switch size
  // and the visible canvas keeps stale pixels until the next full redraw.
  useEffect(() => {
    if (!visible || !terminalReady) return;
    perfTabSwitchStep('tab-updated');
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      setTimeout(() => perfTabSwitchStep('tab-updated-painted', { last: true }), 0);
      raf2 = requestAnimationFrame(() => {
        terminalRef.current?.resize?.();
        if (isActive) terminalRef.current?.focus?.();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [visible, isActive, terminalReady]);

  // Refs keep these callbacks stable across stage changes.
  const autoCommitStageRef = useRef(autoCommit.stage);
  const autoCommitHiddenRef = useRef(autoCommit.hidden);
  useEffect(() => { autoCommitStageRef.current = autoCommit.stage; }, [autoCommit.stage]);
  useEffect(() => { autoCommitHiddenRef.current = autoCommit.hidden; }, [autoCommit.hidden]);

  const handleAutoCommit = useCallback(() => {
    // A finished run that was hidden comes back for review.
    const stage = autoCommitStageRef.current;
    if (autoCommitHiddenRef.current && (stage === 'ready' || stage === 'error')) autoCommit.show();
    else if (autoCommitStageRef.current !== 'idle') autoCommit.quickCommit();
    else autoCommit.trigger(currentPathRef.current);
  }, [autoCommit.show, autoCommit.quickCommit, autoCommit.trigger]);

  const autoMergeStageRef = useRef(autoMerge.stage);
  useEffect(() => { autoMergeStageRef.current = autoMerge.stage; }, [autoMerge.stage]);
  const handleAutoMerge = useCallback(() => {
    if (autoMergeStageRef.current !== 'idle') return;
    autoMerge.trigger(currentPathRef.current);
  }, [autoMerge.trigger]);

  const handleOpenLazygit = useCallback(() => {
    secondary.openWithCommand('lazygit');
  }, [secondary.openWithCommand]);

  // Types a slash command into the tab's CLI and presses Enter.
  const sendCliCommand = useCallback(async (command) => {
    if (!terminalSessionId) return;
    try {
      await clearCliInput(terminalSessionId);
      await invoke('write_to_terminal', { sessionId: terminalSessionId, data: command });
      setTimeout(async () => {
        try {
          await invoke('write_to_terminal', { sessionId: terminalSessionId, data: '\r' });
        } catch (error) {
          console.error(`Failed to send Enter for ${command}:`, error);
        }
      }, 100);
      terminalRef.current?.focus?.();
    } catch (error) {
      console.error(`Failed to send ${command} to the CLI:`, error);
    }
  }, [terminalSessionId]);

  const handleClearContext = useCallback(
    () => sendCliCommand(settings.selectedCli === 'opencode' ? '/new' : '/clear'),
    [sendCliCommand, settings.selectedCli],
  );
  // Claude Code and opencode both summarise the session with /compact.
  const handleCompactContext = useCallback(() => sendCliCommand('/compact'), [sendCliCommand]);

  useTabShortcuts({
    tabId,
    isActive,
    secondary,
    dialogs,
    viewMode,
    sidebarOpen: sidebar.sidebarOpen,
    searchInputRef,
    onToggleCompaction: compaction.toggleCompaction,
    onOpenLazygit: handleOpenLazygit,
    onAutoCommit: handleAutoCommit,
    onAutoMerge: handleAutoMerge,
    onClearContext: handleClearContext,
  });

  // Cleanup on unmount: close the terminal. The fs watcher is not stopped
  // here — useTreeView owns it, and watchers are ref-counted per path, so a
  // second stop would release another tab's watcher on the same project.
  // Use a ref so this effect only runs on unmount (empty deps), not when values change
  const terminalSessionIdCleanupRef = useRef(terminalSessionId);
  useEffect(() => { terminalSessionIdCleanupRef.current = terminalSessionId; }, [terminalSessionId]);

  useEffect(() => {
    return () => {
      if (terminalSessionIdCleanupRef.current) {
        invoke('close_terminal', { sessionId: terminalSessionIdCleanupRef.current }).catch(() => {});
      }
    };
  }, []);

  // Both restart the terminal session, since sandboxing is applied at spawn.
  const toggleNetwork = useCallback(() => {
    settings.setNetworkIsolation(prev => !prev);
    if (settings.sandboxEnabled && terminalSessionId) {
      invoke('close_terminal', { sessionId: terminalSessionId }).catch(console.error);
      setTerminalSessionId(null);
      settings.setSandboxFailed(false);
      setTerminalKey(k => k + 1);
    }
  }, [settings.setNetworkIsolation, settings.sandboxEnabled, terminalSessionId, settings.setSandboxFailed]);

  const toggleSandbox = useCallback(() => {
    settings.setSandboxEnabled(prev => !prev);
    settings.setSandboxFailed(false);
    if (terminalSessionId) {
      invoke('close_terminal', { sessionId: terminalSessionId }).catch(console.error);
    }
    setTerminalSessionId(null);
    setTerminalKey(k => k + 1);
  }, [settings.setSandboxEnabled, settings.setSandboxFailed, terminalSessionId]);

  const palette = useCommandPalette({ isActive });

  // Callbacks handed to children. Declared up here, never inline in JSX: the
  // sidebar is conditionally rendered, and a hook inside that branch changes
  // the hook count whenever it toggles.
  const handleSidebarSearchChange = useCallback((query) => {
    sidebarSearch.handleSearchChange(query);
    atMention.setAtMentionQuery(null);
  }, [sidebarSearch.handleSearchChange, atMention.setAtMentionQuery]);
  // Shows a file in the tree through its search, which opens only the folders
  // on the way and leaves the user's own expanded folders alone.
  const revealInTree = useCallback((relPath) => {
    sidebar.setSidebarOpen(true);
    setViewMode('tree');
    handleSidebarSearchChange(relPath);
  }, [sidebar.setSidebarOpen, setViewMode, handleSidebarSearchChange]);
  const { setShowHelp, setCliSelectionModalOpen, setDashboardOpen, setContextDetailsOpen, setSettingsOpen,
    setAddBookmarkDialogOpen, setManageTemplatesDialogOpen,
    setSaveFileGroupDialogOpen } = dialogs;
  const toggleHelp = useCallback(() => setShowHelp(prev => !prev), [setShowHelp]);
  const openCliSettings = useCallback(() => setCliSelectionModalOpen(true), [setCliSelectionModalOpen]);
  const openDashboard = useCallback(() => setDashboardOpen(true), [setDashboardOpen]);
  const openContextDetails = useCallback(() => setContextDetailsOpen(true), [setContextDetailsOpen]);
  const openSettings = useCallback(() => setSettingsOpen(true), [setSettingsOpen]);
  const openAddBookmark = useCallback(() => setAddBookmarkDialogOpen(true), [setAddBookmarkDialogOpen]);
  const openManageTemplates = useCallback(() => setManageTemplatesDialogOpen(true), [setManageTemplatesDialogOpen]);
  const openSaveFileGroup = useCallback(() => setSaveFileGroupDialogOpen(true), [setSaveFileGroupDialogOpen]);
  const closeTextarea = useCallback(() => setTextareaVisible(false), []);
  const toggleSecondaryFullscreen = useCallback(() => secondary.setSecondaryFullscreen(f => !f), [secondary.setSecondaryFullscreen]);

  // nvim/lazygit in terminal 2: whole window, Lirah keybinds off. Only the tab
  // that turned focus mode on turns it off, then hands focus back to its shell.
  const ownsFocusModeRef = useRef(false);
  const handleFocusModeChange = useCallback((on) => {
    if (on) {
      ownsFocusModeRef.current = true;
      setFocusMode(true);
      secondary.setSecondaryFullscreen(true);
    } else if (ownsFocusModeRef.current) {
      ownsFocusModeRef.current = false;
      setFocusMode(false);
      requestAnimationFrame(() => terminalRef.current?.focus?.());
    }
  }, [secondary.setSecondaryFullscreen]);
  // When a shell opened by openShell closes (Alt+T, :shell or exit), hand focus
  // back to the agent terminal. closeSecondaryTerminal resets the mode in the
  // same render, so remember it while the pane is open.
  const wasShellRef = useRef(false);
  useEffect(() => {
    if (secondary.secondaryVisible) {
      wasShellRef.current = secondary.secondaryMode === 'shell';
    } else if (wasShellRef.current) {
      wasShellRef.current = false;
      requestAnimationFrame(() => terminalRef.current?.focus?.());
    }
  }, [secondary.secondaryVisible, secondary.secondaryMode]);
  const handleTerminalReady = useCallback(() => setTerminalReady(true), []);
  // Sandboxing is applied at spawn, so retrying without it turns the setting
  // off and restarts this tab's shell (same path as toggleSandbox).
  const retryWithoutSandbox = useCallback(() => {
    settings.setSandboxEnabled(false);
    settings.setSandboxFailed(false);
    // Read through the ref: this callback must stay stable, or Terminal's
    // onSandboxFailed effect re-fires and repeats the warning.
    const sessionId = terminalSessionIdCleanupRef.current;
    if (sessionId) {
      invoke('close_terminal', { sessionId }).catch(console.error);
    }
    setTerminalSessionId(null);
    setTerminalKey(k => k + 1);
  }, [settings.setSandboxEnabled, settings.setSandboxFailed]);
  const handleSandboxFailed = useCallback(() => {
    settings.setSandboxFailed(true);
    toast.warning('Sandbox failed to initialize. Terminal running without sandbox.', {
      duration: 10000,
      action: { label: 'Retry without sandbox', onClick: retryWithoutSandbox },
    });
  }, [settings.setSandboxFailed, toast.warning, retryWithoutSandbox]);

  const commands = useTabCommands({
    tabId,
    projectPath,
    dialogs,
    settings,
    themes,
    changeTheme,
    secondary,
    onToggleCompaction: compaction.toggleCompaction,
    compactionEnabled: compaction.compactionEnabled,
    compactionAvailable: compaction.compactionAvailable,
    onAutoCommit: handleAutoCommit,
    onAutoMerge: handleAutoMerge,
    onLaunchCli: launchClaude,
    onOpenLazygit: handleOpenLazygit,
    onClearContext: handleClearContext,
    onInsertContext: promptBase.text ? insertContext : undefined,
    toggleSandbox,
    toggleNetwork,
    onToggleGitFilter: treeView.handleToggleGitFilter,
    onToggleMarkdownFilter: treeView.handleToggleMarkdownFilter,
    setSidebarOpen: sidebar.setSidebarOpen,
    setTextareaVisible,
  });

  return (
    <TokenBudgetProvider workspaceId={workspaceId} tokenUsageStore={tokenUsageStore} projectStats={projectStats} projectPath={currentPath}>
    <SidebarProvider open={sidebar.sidebarOpen} onOpenChange={sidebar.setSidebarOpen} className={`min-h-0 flex-1 ${sidebar.isResizing ? 'select-none' : ''}`} style={{ height: '100%' }}>
      <Layout
        rightGutter={(zenMode && rightEdge) || planning}
        sidebar={
          !zenMode && sidebar.sidebarOpen && (planning && planFold ? <LeftSidebarRail onUnfold={() => setPlanFold(false)} /> : (
            <LeftSidebar
              sidebar={sidebar}
              projectPath={projectPath}
              search={sidebarSearch}
              searchInputRef={searchInputRef}
              onSearchChange={handleSidebarSearchChange}
              treeView={treeView}
              typeChecker={typeChecker}
              fileSymbols={fileSymbolsHook}
              viewMode={viewMode}
              currentPath={currentPath}
              featureMarks={featureMarks}
              folders={folders}
              fileWatchingEnabled={fileWatchingEnabled && visible && !secondary.secondaryFullscreen}
              // The prompt box or the context status always holds the
              // selection, so a file click selects it (with its modify /
              // don't-modify / example state) instead of typing its path.
              isTextareaPanelOpen
              onNavigateParent={navigateToParent}
              onFolderClick={loadFolders}
              onAddBookmark={openAddBookmark}
              onNavigateBookmark={navigateToBookmark}
              hasTerminalSession={!!terminalSessionId}
              sandboxEnabled={settings.sandboxEnabled}
              onViewDiff={viewFileDiff}
              onViewMarkdown={viewMarkdownFile}
              onGitChanges={handleGitChanges}
              keepFilesAfterSend={settings.keepFilesAfterSend}
              onToggleKeepFiles={settings.setKeepFilesAfterSend}
              isActive={visible}
              onFold={planning ? foldPane : undefined}
            />)
          )
        }
        textarea={
          textareaVisible ? (
            <TextareaPanel
              promptStore={promptStore}
              onChange={handleTextareaChange}
              onSend={sendTextareaToTerminal}
              onClose={closeTextarea}
              textareaRef={textareaRef}
              disabled={!terminalSessionId}
              selectedFiles={fileSelection.selectedFiles}
              currentPath={currentPath}
              selectedTemplateId={selectedTemplateId}
              onSelectTemplate={setSelectedTemplateId}
              onManageTemplates={openManageTemplates}
              templateDropdownOpen={templateDropdownOpen}
              onTemplateDropdownOpenChange={setTemplateDropdownOpen}
              projectPath={projectPath}
              onLoadGroup={fileSelection.handleLoadFileGroup}
              onSaveGroup={openSaveFileGroup}
              compactionEnabled={compaction.compactionEnabled}
              onToggleCompaction={compaction.compactionAvailable && settings.selectedCli === 'claude-code' ? compaction.toggleCompaction : undefined}
              linkedRepos={linkedRepos}
              atMentionActive={atMention.atMentionQuery !== null}
              atMentionQuery={atMention.atMentionQuery || ''}
              atMentionResults={atMention.atMentionDisplayedResults}
              atMentionSelectedIndex={atMention.atMentionSelectedIndex}
              onAtMentionNavigate={atMention.handleAtMentionNavigate}
              onAtMentionSelect={atMention.handleAtMentionSelect}
              onAtMentionClose={atMention.handleAtMentionClose}
              fileStates={fileSelection.fileStates}
              onSetFileState={fileSelection.setFileState}
              fileSymbols={fileSymbolsHook}
              onToggleFile={fileSelection.toggleFileSelection}
              sessionId={terminalSessionId}
              onClearContext={handleClearContext}
              promptBase={promptBase}
              onClearRepos={clearLinkedRepos}
              onRemoveFile={fileSelection.removeFileFromSelection}
              keepFilesAfterSend={settings.keepFilesAfterSend}
              onToggleKeepFiles={settings.setKeepFilesAfterSend}
              skillHints={settings.selectedCli === 'claude-code'}
            />
          ) : !zenMode && (
            <ContextStatus
              selectedFiles={fileSelection.selectedFiles}
              fileSymbols={fileSymbolsHook}
              fileStates={fileSelection.fileStates}
              currentPath={currentPath}
              linkedRepos={linkedRepos}
              onSetFileState={fileSelection.setFileState}
              onRemoveFile={fileSelection.removeFileFromSelection}
              onUnlinkRepo={unlinkTabRepo}
              keepFilesAfterSend={settings.keepFilesAfterSend}
              onToggleKeepFiles={settings.setKeepFilesAfterSend}
              selectedTemplateId={selectedTemplateId}
              templateTitle={templateTitle}
              onSelectTemplate={setSelectedTemplateId}
              onManageTemplates={openManageTemplates}
              templateDropdownOpen={templateDropdownOpen}
              onTemplateDropdownOpenChange={setTemplateDropdownOpen}
              projectPath={projectPath}
              onLoadGroup={fileSelection.handleLoadFileGroup}
              onSaveGroup={openSaveFileGroup}
              promptBase={promptBase}
              filesPaneOpen={sidebar.sidebarOpen}
              hookDelivers={hookDelivers}
              attachedSummary={attachedSummary}
              onInsert={insertContext}
              onOpenBox={openPromptBox}
              tabId={tabId}
              sessionId={terminalSessionId}
              featureProject={projectPath}
            />
          )
        }
        statusBar={
          <>
          <TabBarStatusSlot slotId={ZEN_LINE_MARK_SLOT_ID}>
            <LirahMark size={16} lit={!!terminalSessionId} />
          </TabBarStatusSlot>
          <TabBarStatusSlot slotId={ZEN_LINE_TOKENS_SLOT_ID}>
            <span title="Billable tokens today in this project">today {formatTokenCount(todayTokens(projectStats))}</span>
          </TabBarStatusSlot>
          <TabBarStatusSlot>
          <StatusBar
            currentPath={currentPath}
            sessionId={terminalSessionId}
            branchName={branchName}
            onToggleHelp={toggleHelp}
            showTitleBar={settings.showTitleBar}
            onOpenDashboard={openDashboard}
            onOpenContextDetails={openContextDetails}
            changelogStatus={changelogStatus}
            onOpenSettings={openSettings}
            onAutoCommit={handleAutoCommit}
            autoCommitStage={autoCommit.hidden ? autoCommit.stage : 'idle'}
            onShowAutoCommit={autoCommit.show}
            onAutoMerge={handleAutoMerge}
            onClearContext={handleClearContext}
            onCompactContext={handleCompactContext}
            availableUpdate={availableUpdate}
          />
          </TabBarStatusSlot>
          </>
        }
        secondaryTerminal={
          <>
            {planning && (
              <PlanningPanel
                tabId={tabId}
                tabName={tabDisplayName({ customLabel, label, projectPath }, bookmarks)}
                projectPath={projectPath}
                selectedFiles={fileSelection.selectedFiles}
                addFiles={fileSelection.addFiles}
                removeFile={fileSelection.removeFileFromSelection}
                master={master}
              />
            )}
            {/* Hidden, not unmounted, while planning: unmounting closes its shell. */}
            {secondary.secondaryVisible && (
              <div style={{ display: planning ? 'none' : 'contents' }}>
                <SecondaryTerminal
                  key={secondary.secondaryKey}
                  ref={secondary.secondaryTerminalRef}
                  theme={theme.terminal}
                  visible={secondary.secondaryVisible}
                  onClose={secondary.closeSecondaryTerminal}
                  onFocusChange={secondary.setSecondaryFocused}
                  onSessionReady={secondary.setSecondarySessionId}
                  projectDir={secondary.projectDirOverride || resolvedProjectDir}
                  fullscreen={secondary.secondaryFullscreen}
                  onToggleFullscreen={toggleSecondaryFullscreen}
                  onPickerVisibilityChange={secondary.handlePickerVisibilityChange}
                  onFocusModeChange={handleFocusModeChange}
                  initialCommand={secondary.pendingCommand}
                  isActive={visible && !planning}
                />
              </div>
            )}
          </>
        }
      >
        <Terminal
          key={terminalKey}
          ref={terminalRef}
          theme={theme.terminal}
          isActive={visible}
          onSessionReady={handleSessionReady}
          onReady={handleTerminalReady}
          onSearchFocus={handleSearchFocus}
          onToggleGitFilter={treeView.handleToggleGitFilter}
          sandboxEnabled={settings.sandboxEnabled}
          networkIsolation={settings.networkIsolation}
          projectDir={resolvedProjectDir}
          onSandboxFailed={handleSandboxFailed}
          reattachKey={tabId}
          cli={settings.selectedCli}
          cliRunning={cliRunning === tabCliProcess(settings.selectedCli)}
          onCliChange={settings.setSelectedCli}
          cliAvailability={cliAvailability}
          onToggleSandbox={toggleSandbox}
          onToggleNetworkIsolation={toggleNetwork}
          compactionEnabled={compaction.compactionEnabled}
          onToggleCompaction={!textareaVisible && compaction.compactionAvailable && settings.selectedCli === 'claude-code' ? compaction.toggleCompaction : undefined}
          onAgentViewChange={handleAgentViewChange}
          onClearContext={handleClearContext}
          master={master}
          plan={planHost ? tabDisplayName({ customLabel, label, projectPath }, bookmarks) : undefined}
          onPlanBack={planHost ? planBack : undefined}
          paneIndex={zenMode ? zenKey : 2}
          name={zenMode ? tabDisplayName({ customLabel, label, projectPath }, bookmarks) : undefined}
        />
        {zenMode && <ZenStrip tabId={tabId} zenKey={zenKey} isActive={isActive} visible={visible} cliName={cliRunning} branchName={branchName} />}
        {!autoLaunch && <LaunchAgentPrompt
          tabId={tabId}
          sessionId={terminalSessionId}
          isActive={visible}
          projectPath={projectPath}
          selectedCli={settings.selectedCli}
          onLaunch={launchClaude}
          onChangeCli={openCliSettings}
        />}
        <NoPluginBanner
          sessionId={terminalSessionId}
          isActive={visible}
          selectedCli={settings.selectedCli}
          onRelaunch={relaunchCli}
        />
      </Layout>

      {/* The tabs pane draws each tab's context fill as a moon. */}
      <TabContextFillSync tabId={tabId} isActive={visible} tokenUsageStore={tokenUsageStore} terminalSessionId={terminalSessionId} />
      {isActive && (
        <CommandPalette open={palette.open} onClose={palette.close} commands={commands} />
      )}
      <DialogHost
        dialogs={dialogs}
        currentPath={currentPath}
        projectPath={projectPath}
        revealInTree={revealInTree}
        workspaceId={workspaceId}
        settings={settings}
        sessionId={terminalSessionId}
        toggleSandbox={toggleSandbox}
        toggleNetwork={toggleNetwork}
        cliAvailability={cliAvailability}
        fileSelection={fileSelection}
        branchName={branchName}
        autoCommit={autoCommit}
        autoMerge={autoMerge}
        changelogStatus={changelogStatus}
        tokenUsageStore={tokenUsageStore}
        projectStats={projectStats}
        refreshProjectStats={refreshProjectStats}
        theme={theme}
        secondary={secondary}
        orchestrationCheck={orchestrationCheck}
        navigateToBookmark={navigateToBookmark}
        markdownFiles={markdownFiles}
        viewMarkdownFile={viewMarkdownFile}
        fillPrompt={fillPrompt}
      />
    </SidebarProvider>
    </TokenBudgetProvider>
  );
}
