import { AUTOPILOT_STATUS, CHUNK_STATUS, planProgress, planStarted, SPLIT_STATUS } from './planModel';

/** The plan's plate number: its 1-based position among the repo's plans in creation order, or null if it isn't there. */
export function plateNumber(plans, planId) {
  const i = [...(plans ?? [])].sort((a, b) => a.createdAt - b.createdAt).findIndex((p) => p.id === planId);
  return i < 0 ? null : i + 1;
}

/** The run state on the plate's tag. Only `auto-pilot` (a run going right now) is lit. */
export function plateState(plan) {
  if (plan.cancelledAt) return 'cancelled';
  if (plan.merged) return 'merged';
  const ap = plan.autopilot?.status;
  if (ap === AUTOPILOT_STATUS.RUNNING) return 'auto-pilot';
  if (ap === AUTOPILOT_STATUS.PAUSED || ap === AUTOPILOT_STATUS.FAILED) return 'paused';
  const { done, total } = planProgress(plan);
  if (total > 0 && done === total) return 'done';
  return planStarted(plan) ? 'building' : 'planned';
}

/** A one-line stage for a plan: the chunk in flight ("chunk 13") while one runs, else the plate's state. */
export function plateStage(plan) {
  if (plan.split !== SPLIT_STATUS.DONE) return plan.split === SPLIT_STATUS.RUNNING ? 'splitting' : 'split failed';
  const state = plateState(plan);
  const live = (state === 'auto-pilot' || state === 'building')
    && plan.chunks.find((c) => c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
  return live ? `chunk ${live.n}` : state;
}
