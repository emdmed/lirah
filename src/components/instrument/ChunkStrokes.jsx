import { INK } from './figure/kit';

// A plan's chunks as a tally of slashes, one per chunk. Done is ink, the one
// in flight is lamp gold, queued is a faint hairline, a skipped chunk is ink
// cut short, a fault is the fault colour. Nothing moves: a state change only
// recolours, warming fast and cooling slow (the filament).
//
// states: chunkRuler(plan).states ('done' | 'live' | 'fault' | 'todo'), plus
// 'skipped' for a chunk the ruler leaves out.

const PITCH = 6;
const H = 11;
const RUN = H * 0.55; // how far a full stroke leans right
const PAD = 1; // room for the stroke ends
const SKIP_CUT = 0.35;

const STROKES = {
  done: { stroke: INK.fg, strokeWidth: 1.7 },
  skipped: { stroke: INK.fg, strokeWidth: 1.7 },
  live: { stroke: INK.lamp, strokeWidth: 1.7 },
  fault: { stroke: INK.fault, strokeWidth: 1.7 },
  todo: { stroke: INK.faint, strokeWidth: 1 },
};

export function ChunkStrokes({ states, label }) {
  const w = Math.max(0, states.length - 1) * PITCH + RUN + PAD * 2;
  return (
    <svg role="img" aria-label={label} width={w} height={H} viewBox={`0 0 ${w} ${H}`} className="shrink-0">
      {states.map((s, i) => {
        const x = PAD + i * PITCH;
        const rise = s === 'skipped' ? 1 - SKIP_CUT : 1;
        return (
          <line
            key={i}
            data-state={s}
            x1={x}
            y1={H}
            x2={x + RUN * rise}
            y2={H * (1 - rise)}
            style={{
              ...(STROKES[s] ?? STROKES.todo),
              transition: `stroke var(${s === 'live' ? '--ins-warm' : '--ins-cool'}) var(--ins-ease-out)`,
            }}
          />
        );
      })}
    </svg>
  );
}
