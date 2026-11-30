import { FigLabel, INK, Leader, T, useFigureCompact } from '@/components/instrument/figure';
import { compactCount } from '@/components/instrument/DiffBar';
import { Star } from '@/components/icons';
import { plural } from '../../lib/plural';

// FIG.44: the workspace as an orrery. Each tab is a body on a dotted orbit
// round the workspace, first tab at 12 o'clock, clockwise. A body's size is
// its uncommitted lines (a hollow ring when clean); a working tab is a gold
// star, one waiting on you a gold ring with a dotted halo, as the row lamp.
// Leaders name at most three bodies: upper-half bodies in a row above the
// orbit, lower-half ones in a row below, so no leader crosses it; three totals
// sit under the drawing. Nothing moves: a state change only recolours.

const LABEL_W = 92; // room one label wants in its row
const LABELS_H = 42; // a label row above or below the orbit
const PAD = 14; // room outside the orbit for the ordinals
const ORD = 11; // how far outside the orbit an ordinal sits
const CHROME = 62; // the FIG. label and the totals under the drawing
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
 * `tabs` in tab order: { id, name, lines, state }. `width` (and `height`, when
 * bounded) is the room the figure has: the orbit grows to fill it, the type
 * stays its size. `onSwitch(id)` brings a tab forward. Compact figures draw nothing.
 */
export function Fig44Workspace({ tabs, workspace = '', width, height = Infinity, onSwitch, className }) {
  const compact = useFigureCompact();
  if (compact || !tabs?.length) return null;

  const W = width;
  // Which half a body is in doesn't depend on the orbit's size, so the label
  // rows are known before the orbit is sized to the room they leave.
  const picked = pickLabels(orbitBodies(tabs, { cx: 0, cy: 0, rx: 1, ry: 1 }));
  const low = new Set(picked.filter((b) => b.y > 0.01).map((b) => b.id));
  const top = picked.length > low.size ? LABELS_H : 0;
  const bottom = low.size ? LABELS_H : 0;
  // ry is rx / 2, so the drawing is top + bottom + rx + 2 * PAD tall.
  const rx = Math.max(20, Math.min((W - 2 * PAD) / 2, height - CHROME - top - bottom - 2 * PAD));
  const ry = rx / 2;
  const H = top + bottom + 2 * (ry + PAD);
  const cx = W / 2;
  const cy = top + PAD + ry;

  const bodies = orbitBodies(tabs, { cx, cy, rx, ry });
  // Columns run left to right in the bodies' own order, so leaders don't cross.
  const labelled = bodies.filter((b) => picked.some((p) => p.id === b.id)).sort((a, b) => a.x - b.x);
  // dir -1 is the row above (`edge` its bottom), 1 the row below (`edge` its top).
  const labelRow = (row, dir, edge) => {
    // Each label sits over its own body, nudged only to stay in the figure and clear of its neighbours.
    const col = Math.min(LABEL_W, W / (row.length || 1));
    const xs = row.map((b) => b.x);
    xs.forEach((x, i) => { xs[i] = Math.max(x, i ? xs[i - 1] + col : col / 2); });
    for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], i < xs.length - 1 ? xs[i + 1] - col : W - col / 2);
    return row.map((b, i) => {
      const x = xs[i];
      const elbow = edge - dir * 2;
      // The leader runs straight from the body when any part of the label is over it.
      const lx = Math.max(x - col / 2 + 6, Math.min(b.x, x + col / 2 - 6));
      const d = Math.hypot(lx - b.x, elbow - b.y) || 1;
      const off = b.r + 4;
      const nameY = dir < 0 ? 12 : edge + 22;
      return (
        <g key={b.id} aria-hidden="true" className="cursor-pointer" onClick={() => onSwitch?.(b.id)}>
          <Leader points={[[b.x + ((lx - b.x) / d) * off, b.y + ((elbow - b.y) / d) * off], [lx, elbow], [lx, edge + dir * 8]]} color={INK.muted} />
          <text x={x} y={nameY} textAnchor="middle" className="ins-name" style={{ fontSize: 12, fill: INK.fg }}>{clip(b.name, Math.floor((col - 8) / 6))}</text>
          <T x={x} y={nameY + 12} anchor="middle" color={b.state ? INK.lamp : INK.faint} tracking={0.4}>{bodyWord(b).toUpperCase()}</T>
        </g>
      );
    });
  };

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
        {labelRow(labelled.filter((b) => !low.has(b.id)), -1, top)}
        {labelRow(labelled.filter((b) => low.has(b.id)), 1, H - bottom)}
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
