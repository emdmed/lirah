import { memo, useMemo, useState } from 'react';
import { Agent, Branch, ChevronDown, ChevronRight, Link, Plan } from '@/components/icons';
import { cn } from '../../lib/utils';
import { plural } from '../../lib/plural';
import { MiddleTruncate } from '../../components/MiddleTruncate';
import { ContextMoon } from '../../components/instrument/ContextMoon';
import { DiffBar } from '../../components/instrument/DiffBar';
import { activityLamp } from './tabActivity';
import { RowAction } from './RowAction';
import { isStoppedRun, rowKeys } from './rowKeys';
import { Scanner } from '../../components/instrument/Scanner';
import { Lamp } from '../../components/instrument/Lamp';
import { RenameField } from './RenameField';
import { RoleChip } from './RoleMenu';
import { RowMenu } from './RowMenu';
import { WorktreeMenu } from './WorktreeMenu';
import { TurnTrail } from './TurnTrail';
import { TurnSignal } from '../../components/instrument/TurnSignal';
import { getTurns } from './agentHookState';
import { getTabSession } from './terminalActivity';
import { TabPapers } from './TabPapers';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { Fig42Rings } from '../token-budget/Fig42Rings';
import { previousBreakdown } from '../token-budget/contextRings';
import { useContextBreakdown } from '../token-budget/useContextBreakdown';
import { isSettledPlan, TabPlanTier } from '../plans/TabPlanTier';

// Line counts past four digits read as a size, not a number: +146812 → +147k.
function compactCount(n) {
  if (n < 10000) return String(n);
  if (n < 1e6) return `${Math.round(n / 1000)}k`;
  return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}

// An auto commit stands in for the diff it is committing: a scanner while it
// stages and writes the message, a lamp once the message waits for review.
const AUTO_COMMIT = {
  // The lit lamp in place of the scanner says the message is ready.
  ready: { lamp: 'ok', title: 'Auto commit: message ready to review' },
  error: { lamp: 'fault', label: ' failed', tone: 'text-[var(--ins-fault)]', title: 'Auto commit failed' },
};

function AutoCommitMark({ stage }) {
  const settled = AUTO_COMMIT[stage];
  if (settled) {
    return (
      <span className="inline-flex items-center gap-1.5" title={settled.title}>
        <Lamp state={settled.lamp} />commit{settled.label && <span className={settled.tone}>{settled.label}</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5" title="Auto commit: writing the message">
      <Scanner label="auto committing" />commit
    </span>
  );
}

// Room left of the diff's zero tick: a −99 printed at its span end (7 + 5 + 20px).
const DIFF_LEFT = 32;

// At rest a row shows its lamp and diff; the other marks keep their slots and
// show under the pointer, on the cursor row and on the current tab.
const REVEAL = 'invisible group-hover:visible group-focus-within:visible';

// The moon's tooltip: FIG.42. Mounted only while open, so the session is read only then.
function MoonRings({ context }) {
  const { breakdown } = useContextBreakdown(context.sessionFile, context.used);
  return (
    <TooltipContent side="right" sideOffset={8} className="w-max max-w-[364px] px-3 py-2.5 text-left text-wrap">
      <Fig42Rings breakdown={breakdown} prev={previousBreakdown(context.sessionFile, breakdown)} window={context.max} used={context.used} />
    </TooltipContent>
  );
}

/** The row's right-hand readout: uncommitted lines, the context moon, the lamp. */
function Readout({ info, contextFill, context, moonOpen, onMoonOpen, autoCommit, lamp, label, onDiff, quiet }) {
  let diff = null;
  if (autoCommit && autoCommit !== 'done') {
    diff = <AutoCommitMark stage={autoCommit} />;
  } else if (info?.branch) {
    // Clean is the resting state: an empty slot says it.
    diff = info.files === 0 ? null : (
      <RowAction
        tabIndex={-1}
        onClick={onDiff}
        title={`${plural(info.files, 'file')} changed · +${info.added} −${info.deleted}\nClick to view the diff (d)`}
        className="-mx-1 inline-flex cursor-pointer px-1 hover:bg-foreground/10"
      >
        {info.added || info.deleted
          ? <DiffBar added={info.added} removed={info.deleted} side={24} fmt={compactCount} left={DIFF_LEFT} />
          : plural(info.files, 'file')}
      </RowAction>
    );
  }
  // Fixed slots, so the moons line up down the pane whatever the counts are.
  return (
    <span className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono tabular-nums text-muted-foreground">
      {/* Bars start at the slot's left edge with a fixed reserve, so every row's
          zero tick sits at one x; the slot fits up to −99 / +999 before it grows. */}
      <span className="inline-flex min-w-[84px] items-center justify-start @max-[300px]:hidden">{diff}</span>
      <span className={cn('inline-flex w-3 justify-center @max-[220px]:hidden', quiet && REVEAL)}>
        {contextFill != null && (
          <Tooltip open={moonOpen} onOpenChange={onMoonOpen}>
            <TooltipTrigger asChild><span className="inline-flex"><ContextMoon ratio={contextFill} /></span></TooltipTrigger>
            {moonOpen && context && <MoonRings context={context} />}
          </Tooltip>
        )}
      </span>
      {/* 15px slot: the lamp's reticle reaches 4px past its 7px box. */}
      <span className="inline-flex w-[15px] justify-center">
        <Lamp {...lamp} label={label} />
      </span>
    </span>
  );
}

// Keys on a focused row; j/k between rows are the pane's (see TabsSummaryPane).
export const ROW_KEYS = [
  { keys: ['j', 'k'], label: 'move' },
  { keys: ['↵'], label: 'switch' },
  { keys: ['l'], label: 'link' },
  { keys: ['a'], label: 'attach' },
  { keys: ['f'], label: 'folder' },
  { keys: ['o'], label: 'plan' },
  { keys: ['p'], label: 'resume' },
  { keys: ['e'], label: 'edits' },
  { keys: ['d'], label: 'diff' },
  { keys: ['w'], label: 'worktrees' },
  { keys: ['t'], label: 'role' },
  { keys: ['→'], label: 'unfold' },
  { keys: ['r'], label: 'rename' },
  { keys: ['x'], label: 'close' },
];

/**
 * One tab in the tabs summary pane: what it is doing, its branch, its agent's
 * latest turn, the plans it is working through and another agent working in its
 * repo. `contextFill` (0..1, or null) is its agent's context window, drawn as a
 * moon, and `context` its { used, max, ratio } for the papers card. `compact` folds a tab that is neither current nor selected to its first line. `drag` is
 * useDragReorder's result; `actions` the pane's handlers.
 * Memoized: the pane re-renders on its 1s clock, so activity and the turn
 * summary come in as primitives and a row only redraws when what it shows
 * (a running "since" or duration included) changes. `turnsKey` stands in for
 * the session's turns the same way: the row reads them when it changes.
 */
export const TabRow = memo(function TabRow({
  tab, index, name, info, contextFill, context, autoCommit, activityKind, activityLabel, activitySince, activityQuestion, workLabel, active, linked, closable, queuePos, flag,
  turn, turnsKey, summaryText, summaryRunning, trailOpen, renaming, roleMenuOpen, worktreeMenuOpen, plans, pendingPlans, compact, drag, actions,
}) {
  const activity = { kind: activityKind, label: activityLabel, since: activitySince };
  const summary = summaryText ? { text: summaryText, running: summaryRunning } : null;
  const root = tab.projectPath.replace(/\/+$/, '');
  const linkLabel = linked ? `Unlink ${name} from the current prompt` : `Link ${name} into the current prompt`;
  const dropLine = drag.dropLineAt(index);
  const livePlans = plans?.filter((p) => !isSettledPlan(p)) ?? [];
  // With nothing live, the latest finished plan holds the card's place.
  const settledPlans = livePlans.length ? [] : plans?.filter(isSettledPlan) ?? [];
  const cardPlans = livePlans.length ? livePlans : settledPlans.slice(-1);
  const settledNote = settledPlans.length > 1 ? `${settledPlans.length} plans complete`
    : settledPlans.length ? 'plan complete' : undefined;
  const permission = activity.kind === 'permission';
  // The status line shows one thing: a permission question, the latest turn, or another agent here.
  const showTrail = summary && !permission;
  const queued = queuePos >= 0;
  const onRoleMenu = (open) => actions.setRoleMenu(open ? tab.id : null);
  const onWorktreeMenu = (open) => actions.setWorktreeMenu(open ? tab.id : null);
  const edited = turn?.edited?.size ? [...turn.edited] : null;
  // Read again only when the key says a mark changed.
  const turns = useMemo(() => (turnsKey ? getTurns(getTabSession(tab.id)) : []), [tab.id, turnsKey]);

  const onKeyDown = (e) => {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const run = (fn) => {
      e.preventDefault();
      fn();
    };
    if (e.key === 'Enter' || e.key === ' ') return run(() => actions.switchTab(tab.id));
    const hit = rowKeys({ active, closable, edited, plans, summary, worktrees: info?.worktrees?.length, changed: info?.files > 0 }).find((k) => k.on.includes(e.key));
    if (!hit) return;
    run({
      attach: () => actions.attachEdits(edited),
      edits: () => actions.toggleTrail(tab.id),
      diff: () => actions.reviewChanges(tab),
      plan: () => actions.openPlan(tab.id, (livePlans[0] ?? plans[0]).id),
      resume: () => actions.resumePlan(plans.find(isStoppedRun)),
      link: () => actions.toggleLink(tab, name, linked),
      rename: () => actions.startRename(tab.id),
      close: () => actions.closeTab(tab.id),
      role: () => onRoleMenu(true),
      worktrees: () => onWorktreeMenu(true),
      folder: () => actions.openFolder(tab.projectPath),
      unfold: () => actions.toggleExpanded(tab.id),
    }[hit.label]);
  };

  // The papers card stays shut while the row is being renamed, dragged, has a menu open or shows the moon's rings.
  const [papersOpen, setPapersOpen] = useState(false);
  const [moonOpen, setMoonOpen] = useState(false);
  const papersBlocked = renaming || roleMenuOpen || worktreeMenuOpen || moonOpen || drag.dragIndex != null;

  // What a screen reader hears for the row: its children are presentational.
  const ariaLabel = [
    name,
    activity.label,
    queuePos >= 0 && `waiting on you, ${queuePos === 0 ? 'next' : `number ${queuePos + 1}`}`,
    flag,
    info?.branch && `branch ${info.branch}`,
    info?.branch && (info.files === 0 ? 'clean' : `${plural(info.files, 'file')} changed`),
    ...livePlans.map((p) => `plan ${p.title || 'untitled'}${p.autopilot?.status ? `, auto-pilot ${p.autopilot.status}` : ''}`),
    info?.worktrees?.length > 0 && plural(info.worktrees.length, 'other worktree'),
    linked && 'linked to the prompt',
    workLabel,
  ].filter(Boolean).join(', ');

  // The row's actions behind one button in a slot that is always there, so
  // hovering never moves the readout or rewraps the name.
  const rowMenu = (
    <span className={cn('inline-flex shrink-0', !roleMenuOpen && REVEAL)}>
      <RowMenu
        tab={tab}
        name={name}
        active={active}
        linked={linked}
        closable={closable}
        open={!tab.role && roleMenuOpen}
        onOpenChange={onRoleMenu}
        actions={actions}
      />
    </span>
  );

  return (
    <Tooltip open={papersOpen && !papersBlocked} onOpenChange={setPapersOpen}>
    {/* Pointer only, like the title it replaced: j/k through the list opens no cards. */}
    <TooltipTrigger asChild onFocus={(e) => e.preventDefault()}>
    {/* A div, not a <button>: it holds the rename input and other controls. */}
    <div
      role="option"
      aria-selected={active}
      aria-label={ariaLabel}
      aria-describedby="tab-row-keys"
      data-tab-row={tab.id}
      // One tab stop for the list: the active row. j/k move from there.
      tabIndex={active ? 0 : -1}
      draggable={closable && !renaming}
      onDragStart={(e) => drag.onDragStart(e, index)}
      onDragOver={(e) => drag.onDragOver(e, index)}
      onDrop={drag.onDrop}
      onDragEnd={drag.endDrag}
      onClick={() => actions.switchTab(tab.id)}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        if (e.button === 1 && closable) {
          e.preventDefault();
          actions.closeTab(tab.id);
        }
      }}
      aria-keyshortcuts="Enter r x l t w a f o e d ArrowRight"
      className={cn(
        // A container, so a narrow pane drops the readout's slots before the name or the actions shrink.
        '@container group relative flex flex-col gap-1 pl-3 pr-2.5 text-left text-[11px] cursor-pointer focus-visible:shadow-[inset_0_0_0_1px_var(--ins-lamp)]',
        compact ? 'py-1.5' : 'py-2.5',
        active ? 'ins-tab-current' : 'hover:bg-foreground/5',
        // Waiting on you: the row is framed in the lamp gold.
        queued ? 'outline-solid outline-1 -outline-offset-1 outline-[var(--ins-lamp)]' : 'outline-none',
        drag.dragIndex === index && 'opacity-50',
      )}
    >
      {/* Where the dragged tab will land: a lamp-lit hairline on the edge. */}
      {dropLine && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-0 z-10 h-px bg-[var(--ins-lamp)]',
            dropLine === 'after' ? 'bottom-0' : 'top-0',
          )}
        />
      )}
      {/* Tier 1: what it is and what it is doing. */}
      <div className="flex h-5 min-w-0 items-center gap-2">
        {/* Tab number, 16px wide so the tiers below line up at pl-6. Boxed only
            while it waits on you; otherwise a plain ordinal, not a keycap. */}
        <span
          aria-hidden="true"
          title={queued ? `Waiting on you · ${queuePos === 0 ? 'next' : `#${queuePos + 1}`} for Alt+A` : index < 9 ? `Ctrl+${index + 1}` : undefined}
          className={cn(
            'inline-flex h-4 w-4 shrink-0 items-center justify-center border font-mono text-[11px] tabular-nums',
            queued ? 'border-[var(--ins-lamp)] text-[var(--ins-lamp)]' : cn('border-transparent', active ? 'text-foreground' : 'text-muted-foreground'),
          )}
        >
          {index + 1}
        </span>
        {/* The agent's last reply flagged a problem; gone once you look. */}
        {flag && <span aria-hidden="true" className="shrink-0 text-[11px] text-[var(--ins-lamp)]">⚠</span>}
        {renaming ? (
          <RenameField
            initial={name}
            onCommit={(value) => actions.commitRename(tab, value)}
            onCancel={actions.cancelRename}
          />
        ) : (
          <span
            className="flex min-w-0"
            onDoubleClick={(e) => {
              e.stopPropagation();
              actions.startRename(tab.id);
            }}
          >
            <MiddleTruncate
              text={name}
              className={cn(
                'ins-name text-[15px] font-semibold! leading-5',
                active ? 'text-foreground' : compact ? 'text-muted-foreground' : 'text-foreground/80',
              )}
            />
          </span>
        )}
        {tab.role && <RoleChip tab={tab} open={roleMenuOpen} onOpenChange={onRoleMenu} />}
        {linked && (
          <RowAction
            tabIndex={-1}
            aria-pressed="true"
            aria-label={linkLabel}
            title="Linked to the current prompt — click to unlink (l)"
            onClick={() => actions.toggleLink(tab, name, linked)}
            className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[var(--ins-lamp)] hover:text-[var(--ins-fault)]"
          >
            <Link size={12} />
          </RowAction>
        )}

        <span className="ml-auto flex shrink-0 items-center gap-2">
          {rowMenu}
          {/* Fixed slots, empty or not, so the counts line up down the pane like the readout. */}
          <span className={cn('inline-flex w-8 shrink-0 justify-end @max-[380px]:hidden', !active && REVEAL)}>
          {pendingPlans > 0 && (
            <RowAction
              tabIndex={-1}
              title={`${plural(pendingPlans, 'pending plan')} in this repo, not on a tab`}
              onClick={(e) => {
                e.stopPropagation();
                actions.openPlans(tab.id);
              }}
              className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] tabular-nums text-muted-foreground hover:text-[var(--ins-lamp)]"
            >
              <Plan size={12} />{pendingPlans}
            </RowAction>
          )}
          </span>
          <span className={cn('inline-flex w-8 shrink-0 justify-end @max-[380px]:hidden', !active && !worktreeMenuOpen && REVEAL)}>
            <WorktreeMenu tab={tab} worktrees={info?.worktrees} open={worktreeMenuOpen} onOpenChange={onWorktreeMenu} onReview={actions.reviewWorktree} onMerge={actions.mergeWorktree} onDelete={actions.deleteWorktree} />
          </span>
          <Readout
            info={info}
            contextFill={contextFill}
            context={context}
            moonOpen={moonOpen}
            onMoonOpen={setMoonOpen}
            autoCommit={autoCommit}
            lamp={activityLamp(activity.kind, queued)}
            label={activity.label}
            onDiff={() => actions.reviewChanges(tab)}
            quiet={!active}
          />
          {/* Rows unfold only on request, so the list never jumps. */}
          <RowAction
            tabIndex={-1}
            aria-label={compact ? `Unfold ${name}` : `Fold ${name}`}
            title={compact ? 'Unfold (→)' : 'Fold (→)'}
            onClick={(e) => {
              e.stopPropagation();
              actions.toggleExpanded(tab.id);
            }}
            className={cn(
              '-mr-1 inline-flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground',
              // A folded row shows its fold key only under the pointer or the cursor; the slot stays.
              compact && !active && REVEAL,
            )}
          >
            {compact ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
          </RowAction>
        </span>
      </div>

      {!compact && (
        <>
          {/* Tier 2: the branch, truncated; the full name is in the tooltip. */}
          <div className="flex min-w-0 pl-6 text-[11px] text-muted-foreground">
            {info?.branch ? (
              <RowAction
                tabIndex={-1}
                onClick={() => actions.copyBranch(info.branch)}
                title={`${info.branch}\nClick to copy`}
                className="flex min-w-0 items-center gap-1 font-mono hover:text-[var(--ins-lamp)]"
              >
                <Branch size={12} className="shrink-0" />
                <span className="min-w-0 truncate">{info.branch}</span>
              </RowAction>
            ) : (
              <span>no repo</span>
            )}
          </div>

          {/* Tier 3: one status line, always there so the row keeps its height.
              Click the turn for the files it edited. */}
          <div className="flex min-w-0 items-start">
            {/* The session's turns, newest kept when the slot clips; -mr-4 leaves 8px before the status line's own indent.
                Hidden under a 260px pane: the row's own box is about 35px narrower than the pane. */}
            {turns.length > 0 && (
              <span className="ml-6 -mr-4 flex h-4 max-w-[96px] shrink-0 items-center justify-end overflow-hidden @max-[225px]:hidden">
                <TurnSignal turns={turns} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              {permission ? (
                <div className="flex h-4 min-w-0 items-baseline gap-1 pl-6 text-[11px] leading-4 text-muted-foreground">
                  <span className="ins-name min-w-0 truncate text-xs text-foreground">{activityQuestion ?? activity.label}</span>
                  {activity.since && <span className="shrink-0 tabular-nums text-[var(--ins-lamp)]">· {activity.since}</span>}
                </div>
              ) : showTrail ? (
                <TurnTrail
                  turn={turn}
                  summary={summary}
                  root={root}
                  open={trailOpen}
                  onToggle={() => actions.toggleTrail(tab.id)}
                  onAttach={actions.attachEdits}
                />
              ) : workLabel ? (
                <div className="flex h-4 min-w-0 items-center gap-1 pl-6 text-[11px] leading-4 text-[var(--ins-lamp)]">
                  <Agent size={12} className="shrink-0" />
                  <span className="min-w-0 truncate">{workLabel}</span>
                </div>
              ) : (
                <div className="h-4 pl-6 text-[11px] leading-4 text-muted-foreground">waiting for a first prompt</div>
              )}
            </div>
          </div>

          {/* Tier 4: the plan its agent is working through, or the last one it finished. */}
          {cardPlans.map((plan) => (
            <TabPlanTier
              key={plan.id}
              plan={plan}
              note={livePlans.length ? undefined : settledNote}
              onOpen={() => actions.openPlan(tab.id, plan.id)}
              onResume={() => actions.resumePlan(plan)}
              onStop={() => actions.stopPlan(plan)}
              onShelve={() => actions.shelvePlan(plan)}
              onMerge={() => actions.mergePlan(tab.id, plan)}
              terminalShown={!!plan.tabId && tab.showing === plan.tabId}
              onTerminal={plan.tabId ? () => actions.togglePlanTerminal(tab.id, plan) : null}
            />
          ))}
        </>
      )}
    </div>
    </TooltipTrigger>
    {papersOpen && !papersBlocked && (
      <TabPapers
        tab={tab}
        index={index}
        name={name}
        activity={activity}
        info={info}
        context={context}
        turns={turns}
        plan={cardPlans[0]}
        flag={flag}
        lastTurn={summary && (compact || !showTrail) ? summary.text : null}
        workLabel={activity.kind !== 'remote' ? workLabel : null}
        closable={closable}
      />
    )}
    </Tooltip>
  );
});
