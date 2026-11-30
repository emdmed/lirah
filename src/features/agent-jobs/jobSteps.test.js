import { it, expect, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ onCloseRequested() {} }) }));

const { groupRuns, jobSteps, nextStepIndex, stepBlocks, stepTimes } = await import('./AgentJobsContext');

const steps = [{ cli: 'claude', prompt: 'a' }, { cli: 'codex', prompt: 'b' }, { cli: 'claude', prompt: 'c' }];

it('moves to the next step only after a successful step of a running job', () => {
  expect(nextStepIndex({ status: 'running', steps, stepIndex: 0 }, true)).toBe(1);
  expect(nextStepIndex({ status: 'running', steps, stepIndex: 1 }, true)).toBe(2);
  expect(nextStepIndex({ status: 'running', steps, stepIndex: 2 }, true)).toBeNull();
  expect(nextStepIndex({ status: 'running', steps, stepIndex: 0 }, false)).toBeNull();
  expect(nextStepIndex({ status: 'cancelled', steps, stepIndex: 0 }, true)).toBeNull();
});

it('reads a job from before steps as one step', () => {
  const old = { status: 'running', cli: 'claude', prompt: 'x' };
  expect(jobSteps(old)).toEqual([{ cli: 'claude', prompt: 'x' }]);
  expect(nextStepIndex(old, true)).toBeNull();
});

it('groups re-runs into one card, ordered by the latest run', () => {
  const a1 = { id: 'a1', label: 'lint', repoPath: '/r', steps, startedAt: 1 };
  const b1 = { id: 'b1', label: 'test', repoPath: '/r', steps, startedAt: 2 };
  const a2 = { id: 'a2', label: 'lint', repoPath: '/r', steps, startedAt: 3 };
  const r1 = { id: 'r1', label: 'old name', recipeId: 'rec', startedAt: 0 };
  const r2 = { id: 'r2', label: 'new name', recipeId: 'rec', startedAt: 4 };
  expect(groupRuns([a1, b1, a2, r1, r2]).map((g) => g.map((j) => j.id))).toEqual([['r2', 'r1'], ['a2', 'a1'], ['b1']]);
});

it('closes the open step when the next one starts', () => {
  const job = { stepTimes: [{ startedAt: 10 }] };
  expect(stepTimes(job, 20, true)).toEqual([{ startedAt: 10, endedAt: 20 }, { startedAt: 20 }]);
  expect(job.stepTimes).toEqual([{ startedAt: 10 }]);
});

// Success, failure and cancel all end a job the same way: the open step closes at the job's end.
it.each(['done', 'failed', 'cancelled'])('closes the last step when the job ends %s', () => {
  const running = { stepTimes: [{ startedAt: 10, endedAt: 20 }, { startedAt: 20 }] };
  const ended = stepTimes(running, 35);
  expect(ended).toEqual([{ startedAt: 10, endedAt: 20 }, { startedAt: 20, endedAt: 35 }]);
  // A late second end (cancel, then the process exits) keeps the first end time.
  expect(stepTimes({ stepTimes: ended }, 99)).toEqual(ended);
});

it('leaves a job from before step times without any', () => {
  expect(stepTimes({ status: 'running' }, 5)).toBeUndefined();
  expect(stepTimes({ status: 'running' }, 5, true)).toBeUndefined();
});

it('gives the step code one block per step, faint after a failure', () => {
  const failed = { status: 'failed', steps, stepTimes: [{ startedAt: 0, endedAt: 60000 }, { startedAt: 60000, endedAt: 90000 }] };
  expect(stepBlocks(failed, 0)).toEqual([
    { cli: 'claude', state: 'done', ms: 60000 },
    { cli: 'codex', state: 'fault', ms: 30000 },
    { cli: 'claude', state: 'todo', ms: null },
  ]);
  const running = { status: 'running', steps, stepTimes: [{ startedAt: 0, endedAt: 10 }, { startedAt: 10 }] };
  expect(stepBlocks(running, 50).map((b) => [b.state, b.ms])).toEqual([['done', 10], ['live', 40], ['todo', null]]);
  expect(stepBlocks({ status: 'cancelled', cli: 'claude', stepTimes: [{ startedAt: 0, endedAt: 5 }] }, 0)).toEqual([
    { cli: 'claude', state: 'stopped', ms: 5 },
  ]);
});
