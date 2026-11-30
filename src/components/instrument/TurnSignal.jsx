import { INK } from './figure/kit';

// A session's last turns as a line of dashes and dots, oldest first. A turn
// that edited files is a dash, longer the longer it ran; a turn that only
// talked is a dot. The one still running is lamp gold.
//
// turns: getTurns(sessionId) from agentHookState.

const H = 5;
const DOT = 2;
const GAP = 3.5;
const DASH_MIN = 6;
const DASH_PER_MIN = 1.6;
const DASH_MAX = 28;

export function TurnSignal({ turns, now = Date.now() }) {
  if (!turns?.length) return null;
  const marks = turns.map((t, i) => {
    const mins = Math.max(0, (t.endedAt ?? now) - t.startedAt) / 60000;
    const files = t.edited.size;
    const what = files ? `${mins < 1 ? '<1' : Math.round(mins)}m · ${files} ${files === 1 ? 'file' : 'files'}` : 'talk';
    return { files, mins, live: !t.endedAt, title: `turn ${t.n ?? i + 1} · ${what}` };
  });
  const edits = marks.filter((m) => m.files).length;
  const label = `last ${marks.length} turns, ${edits} edited files${marks.at(-1).live ? ', one running' : ''}`;
  return (
    <span role="img" aria-label={label} className="inline-flex shrink-0 items-center" style={{ gap: GAP, height: H }}>
      {marks.map((m) => (
        <span
          className="ins-round" // the app squares every corner without it
          key={m.title}
          title={m.title}
          data-mark={m.files ? 'dash' : 'dot'}
          style={{
            width: m.files ? Math.min(DASH_MAX, DASH_MIN + DASH_PER_MIN * m.mins) : DOT,
            height: m.files ? H : DOT,
            borderRadius: H,
            background: m.live ? INK.lamp : 'var(--ins-legend)',
          }}
        />
      ))}
    </span>
  );
}
