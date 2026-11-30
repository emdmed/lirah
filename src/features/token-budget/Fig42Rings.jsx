import { Figure, INK, Leader, T, textWidth, useFigureCompact } from '@/components/instrument/figure';
import { contextRings } from './contextRings';
import { kfmt } from './contextGroups';

// FIG.42: what fills the context, as rings (contextRings.js). One ring per
// source, largest outside, a dot per 1k tokens from 12 o'clock clockwise;
// empty slots are dust, what the last turn added is gold. Leaders leave each
// ring on the right to one column of labels. Under the rings: used / window
// in a box, what is left, the scale key and the last turn's delta. Without a
// measured source (no transcript, or still reading) it is one line of text.

const W = 340;
const R0 = 80; // the outer ring: 120 slots on a 4.2px pitch
const GAP = 8; // 12 fewer slots per ring inward, on the same pitch
const CX = R0 + 4;
const ELBOW = CX + R0 + 10;
const LABEL_X = ELBOW + 12;
const ROW = 26;
const CAPTION = 'FIG.42 · CONTEXT · WHAT FILLS IT';

// An 11th ring has no radius left on the pitch; it sits inside the 10th.
const radius = (i) => Math.max(R0 - i * GAP, GAP / 2);

function Ring({ ring, r, cy }) {
  return Array.from({ length: ring.slots }, (_, k) => {
    const a = (k / ring.slots) * 2 * Math.PI - Math.PI / 2;
    const lit = k < ring.dots;
    const gold = lit && k >= ring.dots - ring.gold;
    return (
      <circle
        key={k}
        cx={(CX + r * Math.cos(a)).toFixed(1)}
        cy={(cy + r * Math.sin(a)).toFixed(1)}
        r={lit ? 1.3 : 0.6}
        style={{ fill: gold ? INK.lamp : lit ? INK.fg : INK.faint }}
      />
    );
  });
}

/**
 * `breakdown` is get_context_breakdown's result, `prev` the one before it
 * (previousBreakdown), `window` the model's context window and `used` the
 * tokens in context while there is no breakdown.
 */
export function Fig42Rings({ breakdown, prev, window, used, className }) {
  const compact = useFigureCompact();
  const m = contextRings({ breakdown, prev, window, used });
  const line = <p className={className}>{m.fallback}</p>;
  if (!m.rings.length) return line;

  const rows = m.more ? [...m.rings, m.more] : m.rings;
  const ringsH = Math.max(2 * CX, rows.length * ROW + 6);
  const cy = ringsH / 2;
  // Where row i's leader lands; the name sits on it, the value under.
  const rowY = (i) => cy + (i - (rows.length - 1) / 2) * ROW - 4;
  const y0 = ringsH + 8;
  const H = y0 + 40;

  const total = m.window ? `${kfmt(m.used)} / ${kfmt(m.window)}` : kfmt(m.used);
  const left = m.window ? `${kfmt(m.left)} left · ${Math.round(m.ratio * 100)}%` : null;
  const delta = m.added > 0 ? `+${kfmt(m.added)} last turn` : null;
  const label = [
    // The line ends on "+N more"; the figure also prints what those hold.
    m.more ? `${m.fallback} ${kfmt(m.more.tokens)}` : m.fallback,
    left,
    delta,
    ...m.rings.filter((r) => r.note).map((r) => `${r.label.toLowerCase()} ${r.note}`),
  ].filter(Boolean).join(' · ');

  return (
    <div className={className} style={{ width: compact ? 2 * CX : W, maxWidth: '100%' }}>
      <Figure
        fig="context-rings"
        title={CAPTION}
        viewBox={`0 0 ${W} ${H}`}
        compactViewBox={`0 0 ${2 * CX} ${ringsH}`}
        label={label}
        fallback={line}
        paper="var(--ins-raised)"
      >
        {m.rings.map((ring, i) => <Ring key={ring.group} ring={ring} r={radius(i)} cy={cy} />)}
        {!compact && (
          <>
            {rows.map((row, i) => {
              const y = rowY(i);
              const ring = i < m.rings.length ? row : null;
              // Every leader leaves its ring at 45° up-right, so they fan without crossing.
              const d = radius(i) * Math.SQRT1_2;
              return (
                <g key={row.label}>
                  {ring && <Leader points={[[CX + d, cy - d], [ELBOW, y], [LABEL_X - 6, y]]} color={INK.muted} />}
                  <T x={LABEL_X} y={y + 4} color={INK.faint} tracking={0.4}>{row.label.toUpperCase()}</T>
                  <T x={LABEL_X} y={y + 16} color={INK.fg}>
                    {ring ? ring.value : kfmt(row.tokens)}
                    {ring?.note && <tspan style={{ fill: INK.faint }}> · {ring.note}</tspan>}
                  </T>
                </g>
              );
            })}
            <rect x={0.5} y={y0 + 0.5} width={textWidth(total) + 16} height={20} style={{ fill: 'none', stroke: INK.edgeStrong }} />
            <T x={8} y={y0 + 14.5} color={INK.fg}>{total}</T>
            {left && <T x={0} y={y0 + 36}>{left}</T>}
            <T x={W} y={y0 + 14.5} anchor="end" color={INK.faint}>● = 1k tokens</T>
            {delta && <T x={W} y={y0 + 36} anchor="end" color={INK.lamp}>{delta}</T>}
          </>
        )}
      </Figure>
      {compact && <p>{m.fallback}</p>}
    </div>
  );
}
