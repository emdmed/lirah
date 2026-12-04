import { describe, it, expect, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('./dataCache', () => ({ default: { getProjects: () => null, setProjects: () => {} } }));

import { invoke } from '@tauri-apps/api/core';
import { scanAllProjects } from './projectScanner';
import { getModelPricing } from '../config/pricing';

describe('scanAllProjects', () => {
  it('prices cache writes from the JS table and ignores the Rust cost fields', async () => {
    invoke.mockResolvedValue({
      projects: [{
        name: 'p',
        total_cost: 999,
        sessions: [{
          model: 'claude-opus-5-5',
          input_tokens: 1_000_000,
          output_tokens: 1_000_000,
          cache_read_input_tokens: 1_000_000,
          cache_creation_input_tokens: 1_000_000,
        }],
      }],
      totals: { all_projects_cost: 999 },
    });
    const { projects, totals } = await scanAllProjects(true);
    const r = getModelPricing('claude-opus-5-5');
    const want = r.input + r.output + r.cacheRead + r.cacheWrite;
    expect(want).toBeCloseTo(4 + 20 + 0.2 + 5);
    expect(projects[0].sessions[0].cost).toBeCloseTo(want);
    expect(projects[0].totalCost).toBeCloseTo(want);
    expect(totals.allProjectsCost).toBeCloseTo(want);
  });
});
