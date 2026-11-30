import { FigLabel, INK, Leader, T, useFigureCompact } from '@/components/instrument/figure';
import { compactCount } from '@/components/instrument/DiffBar';
import { Star } from '@/components/icons';
import { plural } from '../../lib/plural';

// FIG.44: the workspace as an orrery. Each tab is a body on a dotted orbit
// round the workspace, first tab at 12 o'clock, clockwise. A body's size is
// its uncommitted lines (a hollow ring when clean); a working tab is a gold
// star, one waiting on you a gold ring with a dotted halo, as the row lamp.
// Leaders name at most three bodies in a column on the right; three totals
// sit under the drawing. Nothing moves: a state change only recolours.

const LABELS_W = 112; // the label column
const PAD = 14; // room outside the orbit for the ordinals
const ORD = 11; // how far outside the orbit an ordinal sits
const ROW = 26;
const MAX_W = 320;
const MAX_RX = 70;
const CAPS = 'font-[family-name:var(--font-legend)] text-[9.5px] uppercase tracking-wider text-faint';

/** Degrees of the i-th of n bodies (i from 1): the first at 12 o'clock, then clockwise. */
export const bodyAngle = (i, n) => -90 + (360 / n) * (i - 1);

/** A body's radius from its uncommitted lines. */
export const bodyRadius = (lines) => 2.2 + 1.05 * Math.log10(1 + Math.max(0, lines || 0));

/**
 * Places `tabs` ({ id, name, lines, state: 'wait' | 'live' | null }) on the
 * ellipse. Past 12 bodies the ordinals would touch, so they are dropped.
 */
export function orbitBodies(tabs, { cx, cy, rx, ry }) {
  const count = tabs.length;
  return tabs.map((tab, k) => {
    const a = (bodyAngle(k + 1, count) * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return {
      ...tab,
      n: k + 1,
      x: cx + rx * cos,
      y: cy + ry * sin,
      r: bodyRadius(tab.lines),
      ordinal: count > 12 ? null : { x: cx + (rx + ORD) * cos, y: cy + (ry + ORD) * sin },
    };
  });
}

const RANK = { wait: 0, live: 1 };

/** The bodies worth a label, at most `max`: waiting on you, then live, then the biggest diffs. */
export function pickLabels(bodies, max = 3) {
  return bodies
    .filter((b) => b.state || b.lines > 0)
    .sort((a, b) => (RANK[a.state] ?? 2) - (RANK[b.state] ?? 2) || b.lines - a.lines)
    .slice(0, max);
}

/** A body's state in words: the label's caps word and the end of its aria-label. */
export function bodyWord(b) {
  if (b.state === 'wait') return 'needs you';
  if (b.state === 'live') return 'working';
  return b.lines > 0 ? `+${compactCount(b.lines)} lines` : 'clean';
}

const clip = (s, chars) => (s.length > chars ? `${s.slice(0, Math.max(1, chars - 1))}…` : s);

function Body({ b, onSwitch }) {
  const lit = b.state === 'wait' || b.state === 'live';
  const star = 2 * (b.r + 2.5);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${b.n} ${b.name}, ${bodyWord(b)}`}
      className="cursor-pointer outline-none [&:focus-visible>.hit]:stroke-[var(--ins-lamp)]"
      onClick={() => onSwitch?.(b.id)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSwitch?.(b.id);
      }}
    >
      <title>{`${b.name} · ${bodyWord(b)}`}</title>
      {/* The click target and focus ring; its paper breaks the orbit behind a hollow body. */}
      <circle className="hit" cx={b.x} cy={b.y} r={b.r + 3.5} style={{ fill: lit || !b.lines ? INK.paper : 'transparent', stroke: 'transparent' }} />
      {b.state === 'wait' ? (
        <>
          <circle cx={b.x} cy={b.y} r={b.r + 3} style={{ fill: 'none', stroke: INK.lamp, strokeWidth: 1, strokeDasharray: '0.1 2.4', strokeLinecap: 'round' }} />
          <circle cx={b.x} cy={b.y} r={b.r} style={{ fill: 'none', stroke: INK.lamp, strokeWidth: 1.3 }} />
        </>
      ) : b.state === 'live' ? (
        <Star x={b.x - star / 2} y={b.y - star / 2} size={star} style={{ color: INK.lamp }} />
      ) : b.lines > 0 ? (
        <circle cx={b.x} cy={b.y} r={b.r} style={{ fill: INK.ok }} />
      ) : (
        <circle cx={b.x} cy={b.y} r={b.r} style={{ fill: 'none', stroke: INK.muted }} />
      )}
    </g>
  );
}

/**
 * `tabs` in tab order: { id, name, lines, state }. `width` is the room the
 * figure has; `onSwitch(id)` brings a tab forward. Compact figures draw nothing.
 */
export function Fig44Workspace({ tabs, workspace = '', width, onSwitch, className }) {
  const compact = useFigureCompact();
  if (compact || !tabs?.length) return null;

  const W = Math.min(width, MAX_W);
  const rx = Math.min(MAX_RX, (W - LABELS_W - 2 * PAD) / 2);
  const ry = rx / 2;
  const H = Math.max(2 * (ry + PAD), 3 * ROW + 6);
  const cx = PAD + rx;
  const cy = H / 2;
  const elbow = cx + rx + PAD + 2;
  const labelX = elbow + 10;

  const bodies = orbitBodies(tabs, { cx, cy, rx, ry });
  // Rows run top to bottom in the bodies' own order, so leaders don't cross.
  const labels = pickLabels(bodies).sort((a, b) => a.y - b.y);
  const rowY = (i) => cy + (i - (labels.length - 1) / 2) * ROW - 4;

  const live = tabs.filter((t) => t.state === 'live').length;
  const waiting = tabs.filter((t) => t.state === 'wait').length;
  const dirty = tabs.filter((t) => t.lines > 0);
  const lines = dirty.reduce((sum, t) => sum + t.lines, 0);

  return (
    <div className={className} style={{ width: W, maxWidth: '100%' }}>
      <svg
        role="group"
        aria-label={`Workspace ${workspace}: ${plural(tabs.length, 'tab')}`}
        viewBox={`0 0 ${W} ${H}`}
        style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible', '--fig-paper': 'var(--ins-panel)' }}
      >
        <ellipse cx={cx} cy={cy} rx={rx * 0.55} ry={ry * 0.55} style={{ fill: 'none', stroke: INK.faint, strokeWidth: 0.6, strokeDasharray: '1 3' }} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} style={{ fill: 'none', stroke: INK.edgeStrong, strokeWidth: 1.2, strokeDasharray: '0.1 3.2', strokeLinecap: 'round' }} />
        <circle cx={cx} cy={cy} r={4.5} style={{ fill: INK.paper, stroke: INK.muted, strokeWidth: 0.8 }} />
        <circle cx={cx} cy={cy} r={1.6} style={{ fill: INK.muted }} />
        <T x={cx} y={cy + 17} anchor="middle" color={INK.faint} halo>{clip(workspace, Math.floor((2 * rx - 12) / 7))}</T>
        {labels.map((b, i) => {
          const y = rowY(i);
          // The leader leaves the body's rim on the way to its row.
          const d = Math.hypot(elbow - b.x, y - b.y) || 1;
          const off = b.r + 4;
          return (
            <g key={b.id} aria-hidden="true" className="cursor-pointer" onClick={() => onSwitch?.(b.id)}>
              <Leader points={[[b.x + ((elbow - b.x) / d) * off, b.y + ((y - b.y) / d) * off], [elbow, y], [labelX - 6, y]]} color={INK.muted} />
              <text x={labelX} y={y + 4} className="ins-name" style={{ fontSize: 12, fill: INK.fg }}>{clip(b.name, Math.floor((W - labelX) / 6))}</text>
              <T x={labelX} y={y + 16} color={b.state ? INK.lamp : INK.faint} tracking={0.4}>{bodyWord(b).toUpperCase()}</T>
            </g>
          );
        })}
        {bodies.map((b) => b.ordinal && (
          <text key={b.id} x={b.ordinal.x} y={b.ordinal.y + 3} textAnchor="middle" aria-hidden="true" style={{ fontFamily: 'var(--font-legend)', fontSize: 8, fill: INK.faint }}>{b.n}</text>
        ))}
        {bodies.map((b) => <Body key={b.id} b={b} onSwitch={onSwitch} />)}
      </svg>
      <FigLabel title="FIG.44 · WORKSPACE" />
      <dl className="mt-1.5 flex gap-4 text-[11px] tabular-nums">
        <div><dt className={CAPS}>live</dt><dd>{live}</dd></div>
        <div><dt className={CAPS}>needs you</dt><dd className={waiting ? 'text-[var(--ins-lamp)]' : undefined}>{waiting}</dd></div>
        <div className="min-w-0"><dt className={CAPS}>uncommitted</dt><dd className="truncate">{dirty.length ? `${compactCount(lines)} in ${plural(dirty.length, 'tab')}` : 'none'}</dd></div>
      </dl>
    </div>
  );
}
