import { Figure, INK, T, useFigureCompact } from '@/components/instrument/figure';
import { promptsWeek } from './promptsWeek';

// FIG.43: the week of prompts (promptsWeek.js). One row per day, today last,
// one dot per hour: dust for none, then four sizes of ink up to the week's
// busiest hour. The current hour is gold in a dotted halo. Under the grid the
// size key and the time; under a hairline the week's totals. Narrow, it is
// the totals in one line; an empty week draws nothing.

const P = 12; // cell pitch
const X0 = 30;
const TOP = 16;
const W = X0 + 24 * P;
const GRID_H = 7 * P;
const KEY_Y = TOP + GRID_H + 16;
const RULE_Y = KEY_Y + 8;
const H = RULE_Y + 20;
// Dot diameters: none (dust, 0.7 radius like FIG.42's), then quarters of the week's max.
const SIZES = [1.4, 2, 3, 4.2, 5.4];

const hh = (h) => `${String(h).padStart(2, '0')}:00`;
const weekday = (at, style) => new Date(at).toLocaleDateString(undefined, { weekday: style });

/** `entries` are log entries ({ at }); `now` picks the week and the gold hour, `since` only filters further. */
export function Fig43PromptsWeek({ entries, now, since, className }) {
  const compact = useFigureCompact();
  const m = promptsWeek(entries, now, since);
  if (!m.total) return null;

  const busiest = weekday(m.days[m.busiest].at, 'long');
  const label = `prompts ${m.total} · busiest ${busiest} · peak hour ${hh(m.peakHour)}`;
  const line = <p className={className}>{label}</p>;
  const level = (count) => (count ? Math.ceil((count / m.max) * 4) : 0);

  return (
    <div className={className} style={{ width: compact ? 24 * P : W, maxWidth: '100%' }}>
      <Figure
        fig="prompts-week"
        viewBox={`0 0 ${W} ${H}`}
        compactViewBox={`${X0} ${TOP} ${24 * P} ${GRID_H}`}
        minWidth={240}
        compactMinWidth={160}
        label={label}
        fallback={line}
      >
        {m.days.map((d, i) => {
          const cy = TOP + i * P + P / 2;
          return d.cells.map((count, h) => {
            const cx = X0 + h * P + P / 2;
            const here = i === m.current.day && h === m.current.hour;
            const lv = level(count);
            return (
              <g key={`${d.key}-${h}`}>
                {here && <circle cx={cx} cy={cy} r={5} style={{ fill: 'none', stroke: INK.lamp, strokeDasharray: '1 2' }} />}
                <circle
                  cx={cx}
                  cy={cy}
                  r={SIZES[here ? Math.max(lv, 1) : lv] / 2}
                  style={{ fill: here ? INK.lamp : lv ? INK.fg : INK.faint }}
                />
              </g>
            );
          });
        })}
        {!compact && (
          <>
            {[0, 6, 12, 18].map((h) => (
              <T key={h} x={X0 + h * P} y={9} color={INK.faint}>{String(h).padStart(2, '0')}</T>
            ))}
            {m.days.map((d, i) => (
              <T key={d.key} x={0} y={TOP + i * P + P / 2 + 4} color={i === m.current.day ? INK.fg : INK.faint}>
                {weekday(d.at, 'short').toUpperCase()}
              </T>
            ))}
            <T x={0} y={KEY_Y} color={INK.faint} tracking={0.4}>LESS</T>
            {SIZES.slice(1).map((s, k) => <circle key={s} cx={40 + k * 10} cy={KEY_Y - 4} r={s / 2} style={{ fill: INK.fg }} />)}
            <T x={80} y={KEY_Y} color={INK.faint} tracking={0.4}>MORE</T>
            <T x={W} y={KEY_Y} anchor="end" color={INK.lamp}>NOW {hh(m.current.hour)}</T>
            <line x1={0} x2={W} y1={RULE_Y + 0.5} y2={RULE_Y + 0.5} style={{ stroke: INK.edge }} />
            <T x={0} y={RULE_Y + 16} color={INK.faint}>prompts <tspan style={{ fill: INK.fg }}>{m.total}</tspan></T>
            <T x={W / 2 - 8} y={RULE_Y + 16} anchor="middle" color={INK.faint}>
              busiest <tspan className="ins-name" style={{ fill: INK.fg, fontStyle: 'italic' }}>{busiest}</tspan>
            </T>
            <T x={W} y={RULE_Y + 16} anchor="end" color={INK.faint}>peak hour <tspan style={{ fill: INK.fg }}>{hh(m.peakHour)}</tspan></T>
          </>
        )}
      </Figure>
      {compact && <p>{label}</p>}
    </div>
  );
}
