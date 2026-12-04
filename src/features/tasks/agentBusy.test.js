import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const { agentBusy } = await import('./useTaskPlanLinks');

describe('agentBusy', () => {
  it('counts a permission prompt as busy', () => {
    expect(agentBusy('permission')).toBe(true);
    expect(agentBusy('working')).toBe(true);
    expect(agentBusy('waiting')).toBe(false);
    expect(agentBusy(undefined)).toBe(false);
  });
});
