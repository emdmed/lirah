import { describe, expect, it, vi } from 'vitest';

// Just enough React to call the hook outside a renderer.
vi.mock('react', () => ({
  useState: (init) => [init, () => {}],
  useRef: (current) => ({ current }),
  useCallback: (fn) => fn,
  useEffect: () => {},
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const files = {};
vi.mock('../../lib/fileStore', () => ({
  list: async (rel) => [...new Set(Object.keys(files)
    .filter((f) => f.startsWith(`${rel}/`))
    .map((f) => f.slice(rel.length + 1).split('/')[0]))],
  load: async (rel) => structuredClone(files[rel]),
  save: async () => {},
  remove: async () => {},
  cancel: () => {},
  onExternalChange: () => () => {},
}));

const { usePlanStore } = await import('./usePlanStore');

describe('usePlanStore.loadRepo', () => {
  it('reads plans from disk for each newly loaded repo', async () => {
    files['plans/2026-12/a1/plan.json'] = { id: 'a1', repoRoot: '/a', title: 'A', chunks: [] };
    files['plans/2026-12/b1/plan.json'] = { id: 'b1', repoRoot: '/b', title: 'old', chunks: [] };
    const store = usePlanStore();
    await store.loadRepo('/a');
    files['plans/2026-12/b1/plan.json'].title = 'new';
    await store.loadRepo('/b');
    expect(store.stateRef.current['/b'][0].title).toBe('new');
  });
});
