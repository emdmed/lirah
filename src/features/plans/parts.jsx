import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { INK, Node, STROKE, T, textWidth, useFigureCompact } from '@/components/instrument/figure';
import { Add } from '@/components/icons';
import { Keycap } from '@/components/instrument/Keycap';
import { EmptyPlate } from '@/components/EmptyState';
import { cn } from '../../lib/utils';
import { AUTOPILOT_STATUS, CHUNK_STATUS, HALT_REASON } from './planModel';

// Small presentational pieces of the plans pane.

// An empty pane's plate: the shared empty orbit, the line in italic and the
// hint as its note.
export function EmptyLine({ children, hint }) {
  return <EmptyPlate title={children} description={hint} />;
}

// The `+ new X … [key]` row that ends each Workspace pane section. The pane's N
// clicks it ([data-new-row]), so N does nothing where the row isn't shown.
// `scope` names what the new thing lands in (the plans' project).
export function NewRow({ label, scope, keys, onClick }) {
  return (
    <button
      data-new-row
      onClick={onClick}
      className="edge-t-engraved flex items-center gap-1.5 px-2.5 py-2 text-[11px] text-muted-foreground hover:text-sidebar-foreground cursor-pointer transition-colors"
    >
      <Add size={12} className="shrink-0" />
      <span className="min-w-0 truncate">new {label}{scope && ` in ${scope}`}</span>
      <Keycap size="sm" className="ml-auto shrink-0">{keys}</Keycap>
    </button>
  );
}

// Agent-written prose: `code` spans read brighter, and long text folds to a
// few lines behind a [more] toggle so one chunk can't fill the pane.
const CLAMP = { 3: 'line-clamp-3', 4: 'line-clamp-4' };

export function Prose({ text, clamp, className }) {
  const [full, setFull] = useState(false);
  const long = clamp && (text.length > clamp * 70 || text.split('\n').length > clamp);
  const parts = text.split(/`([^`\n]+)`/);
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
      {/* wrap-anywhere (not break-words) lets long paths and identifiers shrink
          the min-content width, so they wrap instead of widening the pane. */}
      <p
        className={cn('whitespace-pre-wrap wrap-anywhere', long && !full && CLAMP[clamp])}
      >
        {parts.map((part, i) =>
          i % 2 ? <code key={i} className="text-foreground">{part}</code> : part
        )}
      </p>
      {long && (
        <button
          onClick={() => setFull((v) => !v)}
          className="tui-btn self-start"
          aria-expanded={full}
        >
          {full ? 'less' : 'more'}
        </button>
      )}
    </div>
  );
}

/**
 * A plan-detail block under calibrated's ruled section head (.cal-sec-h):
 * ── NAME ──────────── aside. The head is the separator; the space above it
 * is wider than below, so each block hangs from its own title.
 */
export function Section({ title, aside, className, children }) {
  return (
    <section aria-label={title} className={cn('flex flex-col gap-3 px-3 pt-5 pb-2', className)}>
      <div className="flex min-h-5 min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="w-3 shrink-0 border-t border-[var(--ins-edge-strong)]" />
        <h4 className="shrink-0 font-[family-name:var(--font-legend)] text-[12px] leading-none tracking-[0.06em] text-foreground uppercase">{title}</h4>
        <span aria-hidden="true" className="min-w-4 flex-1 border-t border-[var(--ins-edge-strong)]" />
        {aside && <div className="flex min-w-0 shrink-0 items-center gap-1.5">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="engraved-label">{label}</span>
      {children}
    </div>
  );
}

// P4: chunk progress as the FIG.16 node line. Filled for done, outlined for
// to-do (struck through when skipped or rolled back), a fault square for the
// chunk that needs you, and the lamp star only while a chunk runs. Full boxes
// the done/total count after the line; compact is the nodes alone, with the
// count in the tooltip. Too narrow for the nodes, it falls back to text.
// `paper` matches the host surface for the outlined nodes and the box.

const NODE = 6;
const MIN_SP = 5;
const MAX_SP = 12;
const PAD = 7; // room for the live star's points at either end
const H = 18;
const BOX_GAP = 8;

/** Each chunk's node, pure: done, todo, live or fault (needs you). */
export function chunkNodes(plan) {
  const ap = plan.autopilot;
  const halted = ap?.status === AUTOPILOT_STATUS.PAUSED || ap?.status === AUTOPILOT_STATUS.FAILED;
  return plan.chunks.map((c) => {
    const needsYou = !!c.needsCommit || (halted && c.id === ap.chunkId && c.status !== CHUNK_STATUS.IMPLEMENTED);
    const live = !needsYou && (c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
    return {
      n: c.n,
      state: needsYou ? 'fault' : live ? 'live' : c.status === CHUNK_STATUS.IMPLEMENTED ? 'done' : 'todo',
      struck: c.status === CHUNK_STATUS.SKIPPED || c.status === CHUNK_STATUS.ROLLED_BACK,
    };
  });
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export function ProgressReadout({ plan, done, total, paper }) {
  const compact = useFigureCompact();
  const [ref, avail] = useWidth();
  const nodes = useMemo(() => chunkNodes(plan), [plan]);
  const count = nodes.length;

  const live = nodes.find((nd) => nd.state === 'live');
  const fault = nodes.find((nd) => nd.state === 'fault');
  const label = `${done} of ${total} chunks implemented${
    fault ? ` · chunk ${fault.n} needs you` : live ? ` · chunk ${live.n} running` : ''}`;

  const complete = total > 0 && done === total;
  const tally = complete ? `${done}/${total} complete` : `${done}/${total}`;
  const boxW = compact ? 0 : textWidth(tally) + 12;
  const boxPart = compact ? 0 : BOX_GAP + boxW;
  const room = avail == null ? Infinity : avail - 2 * PAD - boxPart;
  const spacing = count > 1 ? Math.min(MAX_SP, room / (count - 1)) : 0;
  const tooNarrow = count > 1 && spacing < MIN_SP;

  const xAt = (i) => PAD + i * spacing;
  const lineEnd = xAt(count - 1);
  const width = Math.ceil(lineEnd + PAD + boxPart);
  const y = H / 2;
  const size = Math.min(NODE, Math.max(3, spacing - 3)) || NODE;
  let inkTo = nodes.findIndex((nd) => nd.state === 'live' || nd.state === 'fault');
  if (inkTo < 0) nodes.forEach((nd, i) => { if (nd.state === 'done') inkTo = i; });

  return (
    <div ref={ref} className="min-w-0" title={label}>
      {tooNarrow ? (
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground" role="img" aria-label={label}>
          <span className={done > 0 ? 'text-foreground' : undefined}>{done}</span>/{total}{' '}chunks
          {complete && <span className="text-[var(--ins-ok)]"> · complete</span>}
        </span>
      ) : (
        <svg
          role="img"
          aria-label={label}
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          // A finished plan inks in the ok colour: done nodes and the line draw with --color-foreground.
          style={{ display: 'block', overflow: 'visible', '--fig-paper': paper, ...(complete && { '--color-foreground': 'var(--ins-ok)' }) }}
        >
          {count > 1 && (
            <line x1={PAD} x2={lineEnd} y1={y} y2={y} style={{ stroke: INK.edge, strokeWidth: STROKE.hair }} />
          )}
          {inkTo > 0 && (
            <line x1={PAD} x2={xAt(inkTo)} y1={y} y2={y} style={{ stroke: INK.fg, strokeWidth: STROKE.hair }} />
          )}
          {nodes.map((nd, i) => {
            const x = xAt(i);
            const h = size / 2 + 1;
            return (
              <g key={nd.n}>
                {nd.state === 'fault' ? (
                  <rect x={x - size / 2} y={y - size / 2} width={size} height={size} style={{ fill: INK.fault }} />
                ) : (
                  <Node x={x} y={y} state={nd.state} size={nd.state === 'live' ? Math.max(5, size) : size} />
                )}
                {nd.struck && (
                  <line
                    x1={x - h}
                    y1={y + h}
                    x2={x + h}
                    y2={y - h}
                    style={{ stroke: INK.muted, strokeWidth: STROKE.hair }}
                  />
                )}
              </g>
            );
          })}
          {!compact && (
            <g>
              <rect
                x={width - boxW + 0.5}
                y={0.5}
                width={boxW - 1}
                height={H - 1}
                style={{ fill: INK.paper, stroke: complete ? INK.ok : INK.edgeStrong, strokeWidth: STROKE.hair }}
              />
              <T x={width - boxW / 2} y={y + 4} anchor="middle">
                <tspan style={{ fill: done > 0 ? INK.fg : INK.muted }}>{done}</tspan>/{total}
                {complete && <tspan style={{ fill: INK.ok }}> complete</tspan>}
              </T>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

// The lamp for each auto-pilot status, in the pane and the status bar.
export const AUTOPILOT_LAMP = {
  [AUTOPILOT_STATUS.RUNNING]: { state: 'on', blink: true },
  [AUTOPILOT_STATUS.PAUSED]: { state: 'wait' },
  [AUTOPILOT_STATUS.FAILED]: { state: 'fault' },
  [AUTOPILOT_STATUS.DONE]: { state: 'ok' },
  [AUTOPILOT_STATUS.OFF]: { state: 'off' },
};

/** A run's lamp. Blocked is a warning (the run didn't break, the agent waits on something); only a pause that waits on you is gold. */
export function autopilotLamp(ap) {
  if (ap?.status === AUTOPILOT_STATUS.PAUSED && ap.reason === HALT_REASON.BLOCKED) return { state: 'warn' };
  return AUTOPILOT_LAMP[ap?.status] || AUTOPILOT_LAMP[AUTOPILOT_STATUS.PAUSED];
}
