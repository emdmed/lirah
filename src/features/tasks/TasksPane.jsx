import { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import { lazyNamed } from '../../lib/lazyNamed';
import { errorMessage } from '../../lib/errorMessage';
import { loadJson, saveJson } from '../../lib/storage';
import { FrameHints } from '../../components/instrument/FrameHints';
import { Keycap } from '../../components/instrument/Keycap';
import { Lamp } from '../../components/instrument/Lamp';
import { PanelButton } from '../../components/instrument/PanelButton';
import { Scanner } from '../../components/instrument/Scanner';
import { useConfirm } from '../dialogs/DialogProvider';
import { getAgentHookState } from '../tabs/agentHookState';
import { getTabSession } from '../tabs/terminalActivity';
import { invoke } from '@tauri-apps/api/core';
import { Textarea } from '../../components/ui/textarea';
import { useAutoGrow } from '../../hooks/useAutoGrow';
import { useRowCursor } from '../../hooks/useRowCursor';
import { basename } from '../../utils/pathUtils';
import { useToast } from '../toast';
import { useTabManager } from '../tabs/TabContext';
import { useDragReorder } from '../tabs/useDragReorder';
import { EmptyLine } from '../plans/parts';
import { buildTaskPlanPrompt, isDraftPath } from '../plans/planPrompts';
import { openDraft } from '../planning/planningModeStore';
import { requestPlanFocus } from '../plans/plansPaneEvents';
import { usePlansByRepo } from '../plans/PlansContext';
import { plateNumber } from '../plans/planPlate';
import { planContext } from './planContexts';
import { useTasks } from './TasksContext';
import { GLOBAL, isOpen, planFilePath, planRootOf, splitTaskText, TASK_STATUS } from './taskModel';
import { subscribeQuickTask, takeQuickTask } from './tasksPaneEvents';
import { TASK_LAMP, TaskRow } from './TaskRow';
import { useProjectScope } from './useProjectScope';
import { agentBusy } from './useTaskPlanLinks';

const PlanContextsDialog = lazyNamed(() => import('./PlanContextsDialog'), 'PlanContextsDialog');

// The status filter chosen in each workspace: { [workspaceId]: 'all' | a task status }.
const FILTER_KEY = 'nevo-terminal:tasks-filter';

/** The backlog: this workspace's tasks or the global ones, a key away from a plan. */
export const TasksPane = memo(function TasksPane({ projectPath }) {
  const { scope: projectScope } = useProjectScope(projectPath);
  const { tabs, activeTabId, workspaces, activeWorkspaceId } = useTabManager();
  const [view, setView] = useState('project'); // 'project' (this workspace) | 'global'
  const scope = view === 'global' ? GLOBAL : activeWorkspaceId;
  const otherScope = view === 'global' ? activeWorkspaceId : GLOBAL;

  const {
    tasks, addTask, updateTask, removeTask, restoreTask, reorderTasks, moveToScope, planTask, importTaskPlan, formatTask,
  } = useTasks(scope);
  const { tasks: otherTasks } = useTasks(otherScope);
  const toast = useToast();
  const confirm = useConfirm();

  const [openId, setOpenId] = useState(null);
  const [filters, setFilters] = useState(() => loadJson(FILTER_KEY, {}));
  const pickFilter = (id) => {
    const next = { ...filters, [activeWorkspaceId]: id };
    setFilters(next);
    saveJson(FILTER_KEY, next);
  };
  const [contextsOpen, setContextsOpen] = useState(false);

  // Quick add: Enter saves; Shift+Enter starts a new line.
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  // One line to start, growing to eight as you write; it scrolls after that.
  useAutoGrow(inputRef, text, { maxLines: 8 });

  // Saved text is rewritten as a user story in the background; these rows show it.
  const [formatting, setFormatting] = useState(() => new Set());
  const handleFormat = useCallback(async (id) => {
    setFormatting((s) => new Set(s).add(id));
    try {
      const cwd = projectScope || await invoke('get_home_dir');
      await formatTask(scope, id, cwd);
    } catch (e) {
      toast.error(`Couldn't format the task, kept as written: ${errorMessage(e)}`);
    } finally {
      setFormatting((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }
  }, [formatTask, scope, projectScope, toast]);

  const focusQuickAdd = useCallback(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  // Alt+Q and the palette's `task`: open on this project's list, ready to type.
  useEffect(() => {
    const take = () => {
      const request = takeQuickTask();
      if (request === null) return;
      setView('project');
      if (typeof request === 'string') setText(request);
      focusQuickAdd();
    };
    take();
    return subscribeQuickTask(take);
  }, [focusQuickAdd]);

  const submit = async () => {
    if (!text.trim() || !scope) return;
    const id = await addTask(scope, { ...splitTaskText(text), repos: scope !== GLOBAL && projectScope ? [projectScope] : [] });
    setText('');
    focusQuickAdd();
    if (id) handleFormat(id);
  };

  const openTasks = useMemo(() => (tasks || []).filter(isOpen), [tasks]);
  const doneTasks = useMemo(() => (tasks || []).filter((t) => !isOpen(t)), [tasks]);
  const openIds = useMemo(() => openTasks.map((t) => t.id), [openTasks]);
  const counts = useMemo(() => {
    const c = { all: (tasks || []).length };
    for (const t of tasks || []) c[t.status] = (c[t.status] || 0) + 1;
    return c;
  }, [tasks]);
  // `planning` is on the line only while a task is planning; a stale choice falls back to all.
  const filterIds = ['all', TASK_STATUS.BACKLOG, ...(counts.planning ? [TASK_STATUS.PLANNING] : []), TASK_STATUS.PLANNED, TASK_STATUS.DONE];
  const saved = filters[activeWorkspaceId];
  const filter = filterIds.includes(saved) ? saved : 'all';
  const rows = useMemo(
    () => (filter === 'all' ? [...openTasks, ...doneTasks] : (tasks || []).filter((t) => t.status === filter)),
    [openTasks, doneTasks, tasks, filter]
  );

  const reorder = useCallback((from, to) => reorderTasks(scope, openIds, from, to), [reorderTasks, scope, openIds]);
  const { dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt } = useDragReorder(reorder);
  const drag = useMemo(
    () => ({ dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt }),
    [dragIndex, onDragStart, onDragOver, onDrop, endDrag, dropLineAt]
  );

  const handlePlan = useCallback(async (task, contextId) => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab || !projectScope) {
      toast.error('Open a project tab with an agent to plan in');
      return;
    }
    const tabName = tab.customLabel || tab.label;
    // The prompt is typed into the terminal: make sure an agent is there to read it.
    const agent = getAgentHookState(getTabSession(activeTabId));
    if (!agent || agentBusy(agent.state)) {
      const ok = await confirm({
        title: !agent ? `No agent detected in ${tabName}`
          : agent.state === 'permission' ? `The agent in ${tabName} is waiting on a permission prompt` : `The agent in ${tabName} is busy`,
        description: agent?.state === 'permission' ? 'Answer it in the terminal first: the task could be typed into it.'
          : agent ? 'The task will be queued behind what the agent is doing.'
          : 'The task is typed into this tab\'s terminal. Launch an agent there first (Ctrl+K), or send anyway if one is already running.',
        confirmLabel: 'Send anyway',
        destructive: false,
      });
      if (!ok) return;
    }
    try {
      const folder = await planTask(scope, task.id, { tabId: activeTabId, root: projectScope, contextId });
      toast.success(`Planning in ${tabName}: the draft goes to ${basename(folder)}`);
    } catch (e) {
      // Not sent: the prompt is still useful on the clipboard.
      const folder = planFilePath(await invoke('get_home_dir').catch(() => '~'), task, Date.now(), true);
      const text = buildTaskPlanPrompt({ task, context: planContext(contextId)?.text, folder });
      const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
      toast.error(`Couldn't send the task: ${errorMessage(e)}.${copied ? ' The prompt is on the clipboard.' : ''}`);
    }
  }, [tabs, activeTabId, projectScope, planTask, scope, toast, confirm]);

  const handleEdit = useCallback((task, patch) => {
    updateTask(scope, task.id, patch);
    handleFormat(task.id);
  }, [updateTask, scope, handleFormat]);

  const handleDone = useCallback((task) => {
    const back = task.status === TASK_STATUS.DONE;
    const status = back ? (task.planPath ? TASK_STATUS.PLANNED : TASK_STATUS.BACKLOG) : TASK_STATUS.DONE;
    updateTask(scope, task.id, { status });
  }, [updateTask, scope]);

  const handleRemove = useCallback((task) => {
    const removed = removeTask(scope, task.id);
    if (!removed) return;
    toast.info(`Deleted "${task.title}"`, {
      duration: 8000,
      action: { label: 'undo', onClick: () => restoreTask(scope, removed.task, removed.index) },
    });
  }, [removeTask, restoreTask, scope, toast]);

  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name || 'workspace';
  const moveLabel = otherScope ? (view === 'global' ? 'Move to this workspace' : 'Move to global tasks') : null;
  const handleMove = useCallback((task) => {
    if (!otherScope) return;
    moveToScope(scope, otherScope, task.id);
    toast.info(view === 'global' ? `Moved to ${workspaceName}` : 'Moved to global tasks');
  }, [moveToScope, scope, otherScope, view, toast, workspaceName]);

  // Linked: show the plan. Not imported yet: import it here, which splits it.
  const handleOpenPlan = useCallback(async (task) => {
    if (task.planId) {
      requestPlanFocus(task.planId);
      return;
    }
    if (isDraftPath(task.planPath)) {
      openDraft(activeTabId, task.planPath); // approved and split from the planning panel
      return;
    }
    try {
      const planId = await importTaskPlan(scope, task.id);
      toast.success(`Imported "${task.title}", splitting into chunks`, {
        action: { label: 'open', onClick: () => requestPlanFocus(planId) },
      });
    } catch (e) {
      toast.error(`Couldn't import the plan: ${errorMessage(e)}`);
    }
  }, [importTaskPlan, scope, toast, activeTabId]);

  const toggleOpen = useCallback((id) => setOpenId((cur) => (cur === id ? null : id)), []);

  // j/k over the rows, Enter opens one, p plans it with the default context.
  const { containerRef, registerList, onKeyDown: onCursorKey, onBlur, cursorIndex } = useRowCursor();
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  useEffect(() => {
    registerList({
      count: rows.length,
      activate: (i) => rowsRef.current[i] && toggleOpen(rowsRef.current[i].id),
      pin: (i) => {
        const task = rowsRef.current[i];
        if (task && isOpen(task)) handlePlan(task);
      },
      scrollToIndex: () => {},
    });
  }, [rows.length, registerList, toggleOpen, handlePlan]);
  useEffect(() => () => registerList(null), [registerList]);

  const onPaneKey = (e) => {
    if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
    if ((e.key === 'n' || e.key === 'a') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      focusQuickAdd();
      return;
    }
    onCursorKey(e);
  };

  const count = (list) => (list || []).filter(isOpen).length;
  const projectCount = view === 'global' ? count(otherTasks) : count(tasks);
  const globalCount = view === 'global' ? count(tasks) : count(otherTasks);

  // Stable so the memoized TaskRows skip re-rendering while the quick-add box is typed in.
  const openContexts = useCallback(() => setContextsOpen(true), []);
  const plansByRepo = usePlansByRepo();

  const renderRow = (task, index) => {
    const plans = (task.planId && task.planPath && plansByRepo?.[planRootOf(task)]) || null;
    return (
    <TaskRow
      key={task.id}
      task={task}
      plan={plans?.find((p) => p.id === task.planId)}
      plate={plateNumber(plans, task.planId)}
      index={index}
      open={openId === task.id}
      cursor={cursorIndex === index}
      // Reordering needs the whole open list: in `all` its rows come first, so the indices match.
      drag={filter === 'all' && isOpen(task) ? drag : null}
      moveLabel={moveLabel}
      onToggleOpen={toggleOpen}
      formatting={formatting.has(task.id)}
      onEdit={handleEdit}
      onPlan={handlePlan}
      onDone={handleDone}
      onMove={handleMove}
      onRemove={handleRemove}
      onOpenPlan={handleOpenPlan}
      onEditContexts={openContexts}
    />
    );
  };

  return (
    <div ref={containerRef} tabIndex={-1} onKeyDown={onPaneKey} onBlur={onBlur} className="flex flex-col outline-none">
      {/* The composer: one line at rest; the box grows and its help shows while focus is inside. */}
      <form
        className="group/composer flex flex-col gap-2 bg-[var(--tui-bar)] px-3 py-2 shadow-[inset_0_-1px_0_0_var(--tui-line-strong)]"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-start gap-2">
          <Textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              } else if (e.key === 'Escape') {
                e.currentTarget.blur();
              }
            }}
            disabled={!scope}
            rows={1}
            placeholder="+ add a task…"
            aria-label="New task"
            className="min-h-0 flex-1 resize-none px-2.5 py-1.5 text-xs leading-[18px] overflow-x-hidden placeholder:whitespace-nowrap"
          />
          {/* Either name selects its list. */}
          <div className="flex h-[30px] shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="group-focus-within/composer:hidden" aria-hidden="true"><Keycap size="sm">N</Keycap></span>
            <ScopeLabel label={workspaceName} count={projectCount} on={view === 'project'} onClick={() => setView('project')} />
            <span aria-hidden="true">/</span>
            <ScopeLabel label="global" count={globalCount} on={view === 'global'} onClick={() => setView('global')} />
          </div>
        </div>
        {/* Mouse-down is swallowed so a click here keeps the box focused, and this row drawn. */}
        <div
          className="hidden flex-col gap-2 text-[11px] text-muted-foreground group-focus-within/composer:flex"
          onMouseDown={(e) => e.preventDefault()}
        >
          <span>First line is the title; it's rewritten as a user story.</span>
          <div className="flex min-w-0 items-center gap-2">
            <span className="tui-frame-hints min-w-0">
              <FrameHints hints={[{ keys: ['↵'], label: 'add' }, { keys: ['⇧↵'], label: 'new line' }, { keys: ['esc'], label: 'leave' }]} />
            </span>
            <button
              type="button"
              onClick={() => setContextsOpen(true)}
              className="tui-btn ml-auto shrink-0"
              title="Edit the plan contexts sent with a task"
            >
              plan contexts
            </button>
            <PanelButton type="submit" disabled={!text.trim() || !scope} className="shrink-0">
              add
            </PanelButton>
          </div>
        </div>
      </form>

      {/* The status filter: arrow keys move along it, choosing as they go. */}
      {tasks?.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter tasks by status"
          className="flex h-[26px] shrink-0 items-center gap-1 px-2"
          onKeyDown={(e) => {
            const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            e.stopPropagation();
            const next = filterIds[(filterIds.indexOf(filter) + step + filterIds.length) % filterIds.length];
            pickFilter(next);
            e.currentTarget.querySelector(`[data-filter="${next}"]`)?.focus();
          }}
        >
          {filterIds.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              data-filter={id}
              aria-selected={filter === id}
              tabIndex={filter === id ? 0 : -1}
              onClick={() => pickFilter(id)}
              className="ins-legend ins-tab flex cursor-pointer items-center gap-1.5 focus-visible:outline-[var(--ins-lamp)]"
            >
              {TASK_LAMP[id] && <Lamp {...TASK_LAMP[id]} label={undefined} />}
              <span>{id}</span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--ins-faint)]">{counts[id] || 0}</span>
            </button>
          ))}
        </div>
      )}

      {!tasks ? (
        scope ? (
          <div className="flex justify-center py-4"><Scanner size="md" label="Loading tasks" /></div>
        ) : (
          <EmptyLine hint="open a project tab to keep its tasks">no project</EmptyLine>
        )
      ) : openTasks.length === 0 && doneTasks.length === 0 ? (
        <EmptyLine hint="jot it down, then send it to an agent to plan with [plan]. Alt+Q adds from anywhere">
          no tasks
        </EmptyLine>
      ) : (
        <div className="flex flex-col">
          {filter === 'all' && openTasks.length === 0 && <EmptyLine>backlog clear</EmptyLine>}
          {rows.map(renderRow)}
          {rows.length === 0 && <EmptyLine>no {filter} tasks</EmptyLine>}
        </div>
      )}

      <Suspense fallback={null}>
        {contextsOpen && <PlanContextsDialog open onOpenChange={setContextsOpen} />}
      </Suspense>
    </div>
  );
});

function ScopeLabel({ label, count, on, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'flex max-w-24 cursor-pointer items-center gap-1.5 text-[11px]',
        on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <span className="truncate">{label}</span>
      {count > 0 && <span className="tabular-nums">{count}</span>}
    </button>
  );
}
