import { AUTOPILOT_STATUS, planProgress, planStarted } from './planModel';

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
