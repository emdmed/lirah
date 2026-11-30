import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plan, Transfer, Trash, Undo } from '@/components/icons';
import { cn } from '../../lib/utils';
import { Lamp } from '../../components/instrument/Lamp';
import { PanelButton } from '../../components/instrument/PanelButton';
import { Scanner } from '../../components/instrument/Scanner';
import { Textarea } from '../../components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { ChunkStrokes } from '../../components/instrument/ChunkStrokes';
import { chunkStrokes } from '../plans/Fig16Chunks';
import { planProgress, SPLIT_STATUS } from '../plans/planModel';
import { plateStage } from '../plans/planPlate';
import { isDraftPath } from '../plans/planPrompts';
import { usePlanContexts } from './planContexts';
import { splitTaskText, TASK_STATUS, taskText } from './taskModel';
import '../markdown/markdown.css';

// Lazy: markdown parsing is ~100 KB and must stay out of startup JS.
const Markdown = lazy(() =>
  Promise.all([import('react-markdown'), import('remark-gfm')]).then(([md, gfm]) => ({
    default: ({ children }) => <md.default remarkPlugins={[gfm.default]}>{children}</md.default>,
  })),
);

export const TASK_LAMP = {
  [TASK_STATUS.BACKLOG]: { state: 'off', label: 'backlog' },
  [TASK_STATUS.PLANNING]: { state: 'on', blink: true, label: 'planning' },
  [TASK_STATUS.PLANNED]: { state: 'ok', label: 'planned' },
  [TASK_STATUS.DONE]: { state: 'ok', settled: true, label: 'done' },
};

/**
 * One task. Click (or Enter on the cursor) opens it: the story in full, a
 * click away from editing. `formatting` is on while a model rewrites it; the plan button opens planning mode on a draft for it and sends it
 * to the active tab's agent with the default plan context, its arrow picks another. `plan` and `plate`
 * (its plate number) feed the plan line under the title. `drag` is
 * useDragReorder's result, null for rows that don't reorder (done tasks).
 */
export const TaskRow = memo(function TaskRow({
  task, plan, plate, index, open, cursor, drag, formatting, moveLabel, onToggleOpen, onEdit, onPlan, onDone, onMove, onRemove, onOpenPlan,
  onEditContexts,
}) {
  const { contexts, defaultId } = usePlanContexts();
  const lamp = TASK_LAMP[task.status] || TASK_LAMP.backlog;
  const done = task.status === TASK_STATUS.DONE;
  const draft = !task.planId && !!task.planPath && isDraftPath(task.planPath); // opens in planning mode until approved
  const planning = task.status === TASK_STATUS.PLANNING;
  const hasPlan = (planning || task.status === TASK_STATUS.PLANNED) && !!task.planPath;
  const scope = SCOPE.exec(task.title);
  const { done: doneChunks, total } = plan ? planProgress(plan) : {};
  const strokes = plan?.split === SPLIT_STATUS.DONE && total > 0 ? chunkStrokes(plan) : null;
  const dropLine = drag?.dropLineAt(index);
  const rowRef = useRef(null);

  useEffect(() => {
    if (cursor) rowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  return (
    <div
      ref={rowRef}
      data-nav-row=""
      data-cursor={cursor || undefined}
      draggable={!!drag && !open}
      onDragStart={drag ? (e) => drag.onDragStart(e, index) : undefined}
      onDragOver={drag ? (e) => drag.onDragOver(e, index) : undefined}
      onDrop={drag?.onDrop}
      onDragEnd={drag?.endDrag}
      className={cn(
        'group relative flex flex-col gap-1 px-3 py-2 text-[11px]',
        !open && 'hover:bg-foreground/5',
        drag?.dragIndex === index && 'opacity-50',
      )}
    >
      {dropLine && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-0 z-10 h-px bg-[var(--ins-lamp)]',
            dropLine === 'after' ? 'bottom-0' : 'top-0',
          )}
        />
      )}
      <div className="flex min-w-0 items-start gap-2">
        <span className="flex h-[18px] w-3 shrink-0 items-center">
          <Lamp state={lamp.state} blink={lamp.blink} settled={lamp.settled} label={lamp.label} />
        </span>
        {/* Title and its hover actions share a box, so the actions cover only the title line, never the plan line under it. */}
        <span className="relative flex min-w-0 flex-1 items-start gap-2">
        {/* lamp · scope (58px) · title; with no scope the title takes both columns. */}
        <button
          type="button"
          onClick={() => onToggleOpen(task.id)}
          aria-expanded={open}
          title={open ? undefined : task.title}
          className="flex min-w-0 flex-1 gap-2 text-left text-[12px] leading-[18px] cursor-pointer outline-none"
        >
          {scope && (
            <span
              title={scope[1]}
              className="w-[58px] shrink-0 truncate font-[family-name:var(--font-legend)] text-[9.5px] uppercase tracking-wide text-[var(--ins-faint)]"
            >
              {scope[1]}
            </span>
          )}
          <span className={cn('min-w-0 flex-1', done ? 'text-muted-foreground line-through' : 'text-foreground', !open && 'truncate')}>
            {scope ? scope[2] : task.title}
          </span>
        </button>
        {formatting && <span className="flex h-[18px] shrink-0 items-center"><Scanner size="sm" label="Formatting as a user story" /></span>}
        {/* Closed rows float the actions over the title's end so hidden buttons don't steal its width. */}
        <span className={cn(
          'flex shrink-0 items-center gap-0.5',
          !open && 'absolute right-0 top-0 h-[18px] [--strip:color-mix(in_srgb,var(--color-foreground)_5%,var(--pane-bg,var(--ins-panel)))] bg-[var(--strip)] pl-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 before:pointer-events-none before:absolute before:inset-y-0 before:right-full before:w-4 before:bg-gradient-to-r before:from-transparent before:to-[var(--strip)] before:content-[""]',
        )}>
          {!done && (
            <span className="flex items-center">
              <button
                type="button"
                onClick={() => onPlan(task, defaultId)}
                className="tui-btn px-1"
                title="Plan it in planning mode, with the default plan context"
              >
                {hasPlan ? 'replan' : 'plan'}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <PanelButton icon={ChevronDown} title="Plan with another context" aria-label="Plan with another context" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[240px]">
                  <DropdownMenuLabel className="text-xs">Plan with</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {contexts.map((c) => (
                    <DropdownMenuItem key={c.id} onSelect={() => onPlan(task, c.id)} className="cursor-pointer text-xs">
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {c.id === defaultId && <span className="text-[11px] text-muted-foreground">default</span>}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={onEditContexts} className="cursor-pointer text-xs text-muted-foreground">
                    Edit plan contexts…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          )}
          <PanelButton
            icon={done ? Undo : Check}
            onClick={() => onDone(task)}
            title={done ? 'Back to the backlog' : 'Mark done'}
            aria-label={done ? 'Back to the backlog' : 'Mark done'}
          />
          {moveLabel && (
            <PanelButton icon={Transfer} onClick={() => onMove(task)} title={moveLabel} aria-label={moveLabel} />
          )}
          <PanelButton icon={Trash} onClick={() => onRemove(task)} title="Delete task" aria-label="Delete task" />
        </span>
        </span>
      </div>
      {hasPlan && (
        <div className="flex min-w-0 items-center gap-2 leading-4">
          <span className="flex w-3 shrink-0 justify-center"><Plan size={11} className="text-[var(--ins-faint)]" /></span>
          {planning && !draft ? (
            <span title={task.autoChunk ? 'Waiting for the plan, then chunks' : 'Waiting for the plan'} className="text-muted-foreground">waiting…</span>
          ) : (<>
            {plan ? (<>
              {plate != null && (
                <span aria-label={`Plan ${plate}`} className="shrink-0 font-[family-name:var(--font-legend)] text-[11px] font-medium tabular-nums text-foreground">
                  P<span className="text-[var(--ins-faint)]">/</span>{String(plate).padStart(2, '0')}
                </span>
              )}
              {strokes && (
                <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-foreground" title={strokes.label}>
                  <ChunkStrokes {...strokes} maxWidth={72} />
                  <span>{doneChunks}<span className="text-[var(--ins-faint)]">/{total}</span></span>
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-[var(--ins-faint)]">{plateStage(plan)}</span>
            </>) : (<>
              <span className="shrink-0 text-muted-foreground">{draft ? 'draft' : 'not imported'}</span>
              <span className="min-w-0 flex-1 truncate text-[var(--ins-faint)]">no chunks yet</span>
            </>)}
            <button
              type="button"
              onClick={() => onOpenPlan(task)}
              title={task.planId ? 'plan' : draft ? 'draft' : 'import & chunk'}
              className="tui-btn shrink-0 whitespace-nowrap"
            >
              open
            </button>
          </>)}
        </div>
      )}

      {open ? (
        <TaskEditor task={task} onEdit={onEdit} />
      ) : (
        // Only the cursor row unfolds its story, like the tabs ledger, so the list stays one line a task.
        cursor && task.notes && <TaskNotes notes={task.notes} className="line-clamp-2 [&>:first-child]:mt-0" />
      )}
    </div>
  );
});

// "Plans: improve the sidebar" -> a "Plans" scope column, so related tasks group by eye.
const SCOPE = /^([^:\s][^:]{0,23}):\s+(.+)$/s;

// Memoized: rows still re-render while dragging, and markdown parsing is the costly part.
const TaskNotes = memo(function TaskNotes({ notes, className }) {
  return (
    <div className={cn('markdown-body markdown-compact mt-0.5 pl-5 text-muted-foreground', className)}>
      <Suspense fallback={<p className="whitespace-pre-wrap">{notes}</p>}>
        <Markdown>{notes}</Markdown>
      </Suspense>
    </div>
  );
});

// The story rendered; click it to edit the whole text in one field. Saved on
// blur or Ctrl+Enter, Esc puts it back.
function TaskEditor({ task, onEdit }) {
  const [text, setText] = useState(null); // null: reading
  const original = taskText(task);

  const save = () => {
    const next = splitTaskText(text);
    setText(null);
    if (next.title && text.trim() !== original) onEdit(task, next);
  };

  if (text === null) {
    return (
      <div className="flex flex-col gap-1">
        {task.notes && <TaskNotes notes={task.notes} />}
        <button
          type="button"
          onClick={() => setText(original)}
          className="tui-btn ml-5 self-start"
        >
          edit
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 pl-5" onKeyDown={(e) => e.stopPropagation()}>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.blur();
          if (e.key === 'Escape') setText(null);
        }}
        autoFocus
        aria-label="Task"
        rows={8}
        className="min-h-[120px] text-xs"
      />
      <span className="text-[11px] text-muted-foreground">first line is the title · Ctrl+↵ saves and reformats · Esc cancels</span>
    </div>
  );
}
