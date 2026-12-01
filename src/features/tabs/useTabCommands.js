import { useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { requestJobsPane, requestTabsPane } from '../agent-jobs/jobsPane';
import { requestAutopilotToggle, requestPlanChunkCommand, requestPlansPane } from '../plans/plansPaneEvents';
import { requestQuickTask, requestTasksPane } from '../tasks/tasksPaneEvents';
import { useWatcher } from '../watcher';
import { tabDisplayName, useTabActions } from './TabContext';
import { useBookmarks } from '../bookmarks';
import { useDialog } from '../dialogs/DialogProvider';
import { requestAttentionJump } from './useAgentAttention';
import { SCROLLBACK_OPTIONS, setScrollback } from '../../lib/terminalPrefs';
import { getSettings, setSetting } from '../settings/settingsStore';
import { useToast } from '../toast/ToastContext';
import { IS_WINDOWS, isAbsolute } from '../../utils/pathUtils';
import { buildFeatureMap } from '../feature-map/useFeatureMap';
import { isPlanningMode, setPlanningMode } from '../planning/planningModeStore';
import {
  addStartupProject, getStartup, removeStartupProject, setStartupMode,
} from '../agent-control/actions';

/**
 * The `:` command palette's commands. Each maps to an action that already
 * exists elsewhere (a shortcut, a status-bar control or a menu item), so the
 * palette adds reach, not behaviour. A command's shortcut, if it has one, comes
 * from src/lib/shortcuts.js and is shown by the palette, not written in `hint`.
 */
export function useTabCommands({
  tabId,
  projectPath,
  dialogs,
  settings,
  themes,
  changeTheme,
  secondary,
  onToggleCompaction,
  compactionEnabled,
  compactionAvailable,
  onAutoCommit,
  onAutoMerge,
  onLaunchCli,
  onOpenLazygit,
  onClearContext,
  onInsertContext,
  toggleSandbox,
  toggleNetwork,
  onToggleGitFilter,
  onToggleMarkdownFilter,
  setSidebarOpen,
  setTextareaVisible,
}) {
  const { setCliSelectionModalOpen, setDashboardOpen, setBudgetDialogOpen, setAutoChangelogDialogOpen,
    setManageTemplatesDialogOpen, setBookmarksPaletteOpen, setShowHelp,
    setSettingsOpen, setFeatureExplorerOpen, setChangesOpen } = dialogs;
  const { sandboxEnabled, networkIsolation, setShowTitleBar, keepFilesAfterSend, setKeepFilesAfterSend } = settings;
  const { secondaryVisible, closeSecondaryTerminal, setSecondaryVisible, openWithCommand, toggleShell } = secondary;
  const { addTab, requestCloseTab, openWorkspace, renameWorkspace, openMaster, placeZenColumn, dropZenColumn, getWorkspaceTabs } = useTabActions();
  const { bookmarks } = useBookmarks();
  const { open: openDialog } = useDialog();
  const { fileWatchingEnabled, toggleWatchers } = useWatcher();
  const { success: toastSuccess, info: toastInfo, error: toastError } = useToast();

  return useMemo(() => {
    // `:startup add|remove [path]`: the path defaults to this tab's project;
    // a relative one is taken from it too.
    const startupTarget = (raw) => {
      const path = raw?.trim();
      if (!path) {
        if (!projectPath) throw new Error('no project in this tab; give a path');
        return projectPath;
      }
      if (isAbsolute(path) || path === '~' || path.startsWith('~/')) return path;
      if (!projectPath) throw new Error(`path must be absolute, not "${path}"`);
      return `${projectPath.replace(/\/+$/, '')}/${path}`;
    };
    const onOff = (arg, current) => (arg === 'on' ? true : arg === 'off' ? false : !current);
    const commands = [
      // Tabs
      // Same as Ctrl+T: open in this tab's project, else home.
      { id: 'tab', aliases: ['new'], hint: 'new tab in this project', run: async () => {
        if (projectPath) { addTab(projectPath); return; }
        const home = await invoke('get_home_dir');
        if (home) addTab(home);
      } },
      { id: 'close', hint: 'close this tab', run: () => requestCloseTab(tabId) },
      { id: 'waiting', aliases: ['next'], hint: 'jump to the next agent waiting on you', run: () => requestAttentionJump() },

      // Agent & terminals
      { id: 'launch', aliases: ['claude'], hint: 'launch the CLI in the terminal', run: () => onLaunchCli() },
      { id: 'cli', hint: 'choose the CLI tool', run: () => setCliSelectionModalOpen(true) },
      { id: 'clear', hint: 'clear the CLI context (/clear)', run: () => onClearContext() },
      { id: 'term', hint: 'toggle the secondary terminal', run: () => {
        if (secondaryVisible) closeSecondaryTerminal();
        else setSecondaryVisible(true);
      } },
      { id: 'nvim', hint: 'nvim in the secondary terminal', run: () => openWithCommand('nvim') },
      { id: 'lazygit', aliases: ['lg'], hint: 'lazygit in the secondary terminal', run: () => onOpenLazygit() },
      { id: 'scrollback', hint: 'terminal scrollback lines', options: SCROLLBACK_OPTIONS.map((o) => String(o.value)), run: (arg) => {
        const lines = Number(arg);
        if (!SCROLLBACK_OPTIONS.some((o) => o.value === lines)) throw new Error('pick one of the listed sizes');
        setScrollback(lines);
      } },

      // Prompt
      { id: 'compact', hint: 'compaction hook for this tab\'s agent', options: ['on', 'off'], run: (arg) => {
        if (!compactionAvailable) throw new Error('the compaction hook is off in settings');
        if (onOff(arg, compactionEnabled) !== compactionEnabled) onToggleCompaction();
      } },
      // Runs for minutes, so it reports by toast instead of holding the palette.
      // `build` updates the map from git's changes (a full build the first time); `rebuild` redoes it all.
      // Without an argument it opens the explorer.
      { id: 'features', hint: 'explore the feature map, or build|rebuild it (agents get a feature\'s files when a prompt names it)', options: ['build', 'rebuild'], argOptional: true, run: (arg) => {
        if (arg && arg !== 'build' && arg !== 'rebuild') throw new Error(`no features action "${arg}"`);
        if (!projectPath) throw new Error('no project in this tab');
        if (!arg) { setFeatureExplorerOpen(true); return; }
        buildFeatureMap(projectPath, arg === 'rebuild')
          .then((summary) => toastSuccess(`${summary} → .orchestration/tools/features.json`))
          .catch((e) => toastError(`Feature map failed: ${e}`));
        toastInfo('Mapping features to files…');
      } },
      { id: 'changes', hint: 'this week\'s changes by feature, from the work log; workspace: every tab\'s', options: ['workspace'], argOptional: true, run: (arg) => {
        if (arg === 'workspace') { openDialog('workspaceChanges', {}, null); return; }
        if (arg) throw new Error(`no changes view "${arg}"`);
        if (!projectPath) throw new Error('no project in this tab');
        setChangesOpen(true);
      } },
      { id: 'keep', hint: 'keep attached files after sending', options: ['on', 'off'], run: (arg) => {
        setKeepFilesAfterSend(onOff(arg, keepFilesAfterSend));
      } },
      { id: 'insert', hint: 'type the context into the terminal (CLIs without the hook)', run: () => {
        if (!onInsertContext) throw new Error('no context to insert');
        return onInsertContext();
      } },
      { id: 'templates', hint: 'manage prompt templates', run: () => setManageTemplatesDialogOpen(true) },

      // Git
      { id: 'commit', hint: 'auto commit', run: () => onAutoCommit() },
      { id: 'merge', hint: 'merge this branch into a base branch', run: () => onAutoMerge() },

      // Files & panes
      { id: 'plan-mode', hint: 'planning mode: terminal on the left, draft and plan on the right', options: ['on', 'off'], run: (arg) => setPlanningMode(tabId, onOff(arg, isPlanningMode(tabId))) },
      { id: 'agent-view', hint: 'Claude\'s conversation as rows over its terminal', options: ['on', 'off'], run: (arg) => setSetting('agentView', onOff(arg, getSettings().agentView)) },
      { id: 'zen', hint: 'zen mode: only the terminal', options: ['on', 'off'], run: (arg) => setSetting('zenMode', onOff(arg, getSettings().zenMode)) },
      // `:column 1|2|3|off [tab]`: the named tab (default this one) into that Zen column, or off screen.
      { id: 'column', aliases: ['col'], hint: 'zen columns: put a tab (default this one) in column 1-3, or off screen', options: ['1', '2', '3', 'off'], run: (line) => {
        const [slot = '', ...rest] = (line || '').trim().split(/\s+/);
        const name = rest.join(' ').toLowerCase();
        const tab = name ? getWorkspaceTabs().find((t) => tabDisplayName(t, bookmarks).toLowerCase().startsWith(name)) : { id: tabId };
        if (!tab) throw new Error(`no tab "${name}" in this workspace`);
        if (slot === 'off') return dropZenColumn(tab.id);
        if (!['1', '2', '3'].includes(slot)) throw new Error(`use 1, 2, 3 or off${slot ? `, not "${slot}"` : ''}`);
        placeZenColumn(tab.id, Number(slot) - 1);
      } },
      { id: 'shell', hint: 'fullscreen shell in this project', run: () => toggleShell() },
      { id: 'git', hint: 'show only git changes', run: () => onToggleGitFilter() },
      { id: 'md', hint: 'show only markdown files', run: () => onToggleMarkdownFilter() },
      { id: 'watch', hint: `file watching (${fileWatchingEnabled ? 'on' : 'off'})`, options: ['on', 'off'], run: (arg) => {
        if (onOff(arg, fileWatchingEnabled) !== fileWatchingEnabled) toggleWatchers();
      } },
      { id: 'explore', aliases: ['finder'], hint: 'open this folder in the file manager', run: () => {
        if (!projectPath) throw new Error('no project in this tab');
        return invoke('open_in_file_manager', { path: projectPath });
      } },
      { id: 'files', hint: 'toggle the files pane', run: () => setSidebarOpen(prev => !prev) },
      { id: 'prompt', hint: 'toggle the prompt pane', run: () => setTextareaVisible(prev => !prev) },
      { id: 'jobs', hint: 'toggle the jobs pane', run: () => requestJobsPane('toggle', 'jobs') },
      { id: 'tabs', hint: 'the workspace\'s tabs', run: () => requestTabsPane('toggle') },
      { id: 'plans', hint: 'plans: split, implement, review, roll back', run: () => requestPlansPane('toggle') },
      { id: 'plan', hint: 'plans: open (next) or send (implement) the open plan\'s next chunk', options: ['next', 'implement'], run: (arg) => {
        if (arg && arg !== 'next' && arg !== 'implement') throw new Error(`no plan action "${arg}"`);
        requestPlanChunkCommand(arg || 'next');
      } },
      { id: 'tasks', hint: 'tasks: this workspace\'s tasks and the global tasks', run: () => requestTasksPane('toggle') },
      { id: 'log', aliases: ['worklog'], hint: 'work log: every Claude Code prompt, by repo and branch, with the files it changed', run: () => requestJobsPane('toggle', 'log') },
      { id: 'task', hint: 'add a task (type it after the command to prefill)', run: (arg) => requestQuickTask(arg) },
      { id: 'autopilot', aliases: ['ap'], hint: 'plans: run or stop auto-pilot on the open plan', run: () => requestAutopilotToggle() },
      { id: 'marks', aliases: ['bookmarks'], hint: 'bookmarked directories', run: () => setBookmarksPaletteOpen(true) },
      { id: 'master', hint: 'show the workspace terminal, whose agent drives the tabs (opens it the first time)', run: () => openMaster() },
      { id: 'workspace', aliases: ['ws'], hint: 'switch to a workspace by name, or add it; rename <name> renames this one', run: (name) => {
        if (!name?.trim()) throw new Error('type the workspace name after the command');
        const [first, ...rest] = name.trim().split(/\s+/);
        if (first === 'rename') {
          if (!rest.length) throw new Error('type the new name after rename');
          return renameWorkspace(null, rest.join(' '));
        }
        openWorkspace(name);
      } },

      // Settings
      { id: 'theme', hint: 'switch theme', options: () => Object.keys(themes), run: (name) => {
        if (!name) return;
        if (!themes[name]) throw new Error(`no theme "${name}"`);
        changeTheme(name);
      } },
      { id: 'sandbox', hint: 'sandbox the terminal (restarts it)', options: ['on', 'off'], run: (arg) => {
        if (IS_WINDOWS) throw new Error('the sandbox is not available on Windows');
        if (onOff(arg, sandboxEnabled) !== sandboxEnabled) toggleSandbox();
      } },
      { id: 'net', hint: 'isolate network in the sandbox', options: ['on', 'off'], run: (arg) => {
        if (IS_WINDOWS) throw new Error('the sandbox is not available on Windows');
        if (!sandboxEnabled) throw new Error('sandbox is off');
        // "net on" means network allowed, i.e. isolation off.
        const wantIsolated = arg === 'off' ? true : arg === 'on' ? false : !networkIsolation;
        if (wantIsolated !== networkIsolation) toggleNetwork();
      } },
      { id: 'tokens', hint: 'token metrics', run: () => setDashboardOpen(true) },
      { id: 'budget', hint: 'token budget', run: () => setBudgetDialogOpen(true) },
      { id: 'changelog', hint: 'auto changelog settings', run: () => setAutoChangelogDialogOpen(true) },
      { id: 'titlebar', hint: 'show or hide the window controls', run: () => setShowTitleBar(prev => !prev) },
      { id: 'startup', hint: 'what opens at launch: add/remove a project, or set the mode',
        options: ['add', 'remove', 'mode projects', 'mode restore'], run: async (line) => {
          const [sub = '', ...rest] = (line || '').trim().split(/\s+/);
          const arg = rest.join(' ');
          if (sub === 'add') {
            const { entry, added } = await addStartupProject(startupTarget(arg));
            const note = getStartup().mode === 'projects' ? '' : ' (mode is restore; :startup mode projects to use it)';
            toastSuccess(`${added ? 'Added' : 'Already a'} startup project: ${entry.name || entry.path}${note}`);
          } else if (sub === 'remove' || sub === 'rm') {
            const { removed } = await removeStartupProject(startupTarget(arg));
            if (!removed) throw new Error(`not a startup project: ${startupTarget(arg)}`);
            toastSuccess(`Removed startup project: ${removed.name || removed.path}`);
          } else if (sub === 'mode') {
            const plan = setStartupMode(arg);
            if (!plan.changed) { toastInfo(`Startup mode is already ${plan.mode}`); return; }
            const empty = plan.mode === 'projects' && !getStartup().projects.length;
            toastSuccess(`Startup → ${plan.mode === 'projects' ? 'open startup projects' : 'restore last tabs'}${empty ? ' (none listed yet, so last tabs still restore)' : ''}`);
          } else {
            throw new Error(`use add [path], remove [path] or mode projects|restore${sub ? `, not "${sub}"` : ''}`);
          }
        } },
      { id: 'help', aliases: ['keys'], hint: 'keyboard shortcuts', run: () => setShowHelp(true) },
    ];
    if (setSettingsOpen) {
      commands.push({ id: 'settings', aliases: ['prefs'], hint: 'all settings', run: () => setSettingsOpen(true) });
    }
    return commands;
  }, [tabId, projectPath, openDialog, addTab, placeZenColumn, dropZenColumn, getWorkspaceTabs, bookmarks, requestCloseTab, openWorkspace, renameWorkspace, openMaster, onLaunchCli, onClearContext, onInsertContext, onOpenLazygit,
    secondaryVisible, closeSecondaryTerminal, setSecondaryVisible, openWithCommand, toggleShell,
    keepFilesAfterSend, setKeepFilesAfterSend, fileWatchingEnabled, toggleWatchers,
    onToggleCompaction, compactionEnabled, compactionAvailable, onAutoCommit, onAutoMerge, themes, changeTheme, sandboxEnabled, networkIsolation, setShowTitleBar,
    toggleSandbox, toggleNetwork, onToggleGitFilter, onToggleMarkdownFilter, setSidebarOpen, setTextareaVisible,
    setCliSelectionModalOpen, setDashboardOpen, setBudgetDialogOpen, setAutoChangelogDialogOpen,
    setManageTemplatesDialogOpen, setBookmarksPaletteOpen, setShowHelp, setSettingsOpen, setFeatureExplorerOpen,
    toastSuccess, toastInfo, toastError]);
}
