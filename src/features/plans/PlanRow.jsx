import { cn } from '../../lib/utils';
import { Lamp } from '../../components/instrument/Lamp';
import { Scanner } from '../../components/instrument/Scanner';
import { ChunkStrokes } from '../../components/instrument/ChunkStrokes';
import { chunkStrokes } from './Fig16Chunks';
import { plateState } from './planPlate';
import { AUTOPILOT_STATUS, CHUNK_STATUS, HALT_REASON, haltWord, planProgress, SPLIT_STATUS, UNTITLED_PLAN } from './planModel';

/** The plan's lamp and auto-pilot tag, as its row and its tab show them. */
// A run's tag takes its lamp's tone.
export const TAG_TONE = { fault: 'text-[var(--ins-fault)]', warn: 'text-[var(--ins-warn)]' };

export function planStatus(plan) {
  const { done, total } = planProgress(plan);
  const running = plan.chunks.some((c) => c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
  const ap = plan.autopilot;
  const tag = ap?.status === AUTOPILOT_STATUS.RUNNING ? 'auto-pilot' : AUTOPILOT_LIVE.has(ap?.status) ? haltWord(ap) : undefined;
  const lampState = plan.split === SPLIT_STATUS.FAILED || ap?.status === AUTOPILOT_STATUS.FAILED ? 'fault'
    : ap?.status === AUTOPILOT_STATUS.PAUSED ? (ap.reason === HALT_REASON.BLOCKED ? 'warn' : 'wait')
      : running ? 'on' : total > 0 && done === total ? 'ok' : 'off';
  return { done, total, running, tag, lampState };
}

// The stage tag's tone, by the plate's word. Only a run going right now is gold.
const STAGE_TONE = { 'auto-pilot': 'text-[var(--ins-lamp)]', done: 'text-[var(--ins-ok)]', cancelled: 'text-[var(--ins-fault)]' };

/** One plan in the list: lamp, name and plate number, then its strokes and the detail plate's stage tag. `plate` is its plate number. */
export function PlanRow({ plan, plate, onOpen }) {
  const { done, total, running, tag, lampState } = planStatus(plan);
  const split = plan.split === SPLIT_STATUS.DONE;
  const stage = split ? plateState(plan) : plan.split === SPLIT_STATUS.RUNNING ? 'splitting' : 'split failed';
  const tone = !split ? TAG_TONE[lampState]
    : stage === 'paused' ? TAG_TONE[lampState] ?? TAG_TONE.warn
      : STAGE_TONE[stage];
  const strokes = split && total > 0 ? chunkStrokes(plan) : null;
  return (
    <button
      onClick={onOpen}
      className="flex flex-col gap-1.5 px-3 py-2.5 text-left text-[11px] cursor-pointer hover:bg-foreground/5 outline-none focus-visible:shadow-[inset_0_0_0_1px_var(--ins-lamp)]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-4 shrink-0 items-center">
          {plan.split === SPLIT_STATUS.RUNNING ? (
            <Scanner />
          ) : (
            <Lamp
              state={lampState}
              blink={running}
              label={plan.split === SPLIT_STATUS.FAILED ? 'split failed' : tag || (lampState === 'ok' ? 'complete' : running ? 'in progress' : 'idle')}
            />
          )}
        </span>
        <span className={cn('ins-name min-w-0 truncate text-[14px] leading-5', plan.cancelledAt ? 'text-muted-foreground' : 'text-foreground')}>{plan.title || UNTITLED_PLAN}</span>
        {plate != null && (
          <span aria-label={`Plan ${plate}`} className="ml-auto shrink-0 p-0.5 font-[family-name:var(--font-legend)] text-[15px] font-medium leading-none tabular-nums text-foreground">
            P <span className="text-[var(--ins-faint)]">/</span> {String(plate).padStart(2, '0')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
        {strokes && (
          <span className="flex min-w-0 items-center gap-1.5 tabular-nums" title={strokes.label}>
            <ChunkStrokes {...strokes} maxWidth={72} />
            {done}/{total}
          </span>
        )}
        {/* The detail plate's tag, at the row's size. */}
        <span className={cn('ml-auto shrink-0 border border-current px-1.5 py-1 font-[family-name:var(--font-legend)] text-[11px] uppercase leading-none', tone)}>
          {stage}
        </span>
      </div>
    </button>
  );
}

const AUTOPILOT_LIVE = new Set([AUTOPILOT_STATUS.PAUSED, AUTOPILOT_STATUS.FAILED]);
