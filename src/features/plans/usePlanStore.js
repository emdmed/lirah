import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { cancel, list, load, onExternalChange, remove, save } from '../../lib/fileStore';
import { normalizeLoadedPlan, planDir } from './planModel';
import { pathSegments } from '../../utils/pathUtils';

// The plans state and its files: one ~/.lirah/plans/<YYYY-MM>/<plan-id>/plan.json
// per plan, in the month it was created (one global folder: a plan may span repos).
// The folder listing is the index. In memory plans are grouped by repo root.

const PERSIST_DEBOUNCE = 400;

export const MONTH_DIR = /^\d{4}-\d{2}$/; // also skips the old plans/<repo>-<hash>/ backups
const planFile = (plan) => `${planDir(plan)}/plan.json`;

// Every plan on disk, grouped by repoRoot.
export async function loadAllPlans() {
  const byRepo = new Map();
  const months = (await list('plans').catch(() => [])).filter((m) => MONTH_DIR.test(m));
  for (const month of months) {
    const ids = await list(`plans/${month}`).catch(() => []);
    // .md plan files sit beside the plan folders; plan ids have no dot.
    const docs = await Promise.all(ids.filter((id) => !id.includes('.')).map((id) => load(`plans/${month}/${id}/plan.json`).catch((e) => {
      console.error(`Failed to read plan plans/${month}/${id}:`, e);
      return null;
    })));
    for (const doc of docs) {
      if (!doc?.repoRoot) continue;
      const { version, revision, ...plan } = doc;
      byRepo.set(plan.repoRoot, [...(byRepo.get(plan.repoRoot) ?? []), plan]);
    }
  }
  for (const plans of byRepo.values()) plans.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  return byRepo;
}

/**
 * `onLoad(repoRoot, plans)` runs once a repo's plans are read, e.g. to check
 * chunks that finished while the app was closed.
 */
export function usePlanStore({ onLoad } = {}) {
  const [plansByRepo, setPlansByRepo] = useState({}); // repoRoot -> plan[]
  const stateRef = useRef(plansByRepo);
  stateRef.current = plansByRepo;
  const homeRef = useRef(null);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;

  const getHome = useCallback(async () => {
    if (!homeRef.current) homeRef.current = await invoke('get_home_dir');
    return homeRef.current;
  }, []);

  const loadRepo = useCallback(async (repoRoot) => {
    if (!repoRoot || stateRef.current[repoRoot]) return;
    // Read fresh each time: a cache from the first repo's load would miss later edits on disk.
    const all = await loadAllPlans().catch((e) => {
      console.error('Failed to load plans:', e);
      return new Map();
    });
    if (stateRef.current[repoRoot]) return;
    const plans = (all.get(repoRoot) ?? []).map(normalizeLoadedPlan);
    stateRef.current = { ...stateRef.current, [repoRoot]: plans };
    setPlansByRepo(stateRef.current);
    onLoadRef.current?.(repoRoot, plans);
  }, []);

  // A plan changed on disk (`lirah plans import/revise/done`): swap it into its
  // repo's list if that repo is loaded, and run onLoad for its queued work.
  useEffect(() => onExternalChange(
    (rel) => /^plans\/\d{4}-\d{2}\/[^/]+\/plan\.json$/.test(rel),
    (doc, rel) => {
      cancel(rel); // the disk wins over a queued save
      const [, , id] = pathSegments(rel);
      const { version, revision, ...raw } = doc ?? {};
      // Not normalizeLoadedPlan: that is for startup (it fails running splits, pauses autopilot).
      const plan = doc?.repoRoot ? raw : null;
      const roots = Object.keys(stateRef.current).filter((root) =>
        root === plan?.repoRoot || stateRef.current[root].some((p) => p.id === id));
      if (!roots.length) return;
      stateRef.current = {
        ...stateRef.current,
        ...Object.fromEntries(roots.map((root) => {
          const rest = stateRef.current[root].filter((p) => p.id !== id);
          return [root, root === plan?.repoRoot ? [plan, ...rest].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)) : rest];
        })),
      };
      setPlansByRepo(stateRef.current);
      if (plan && stateRef.current[plan.repoRoot]) onLoadRef.current?.(plan.repoRoot, [plan]);
    },
  ), []);

  // Changed plans are saved (debounced per file); removed plans lose their folder.
  // The ref is updated at once, not on the next render, so a chain of awaits
  // (auto-pilot: check a chunk, then pick the next) reads its own writes.
  const mutate = useCallback((repoRoot, fn) => {
    const prev = stateRef.current[repoRoot] || [];
    const next = fn(prev);
    stateRef.current = { ...stateRef.current, [repoRoot]: next };
    setPlansByRepo(stateRef.current);
    const was = new Map(prev.map((p) => [p.id, p]));
    for (const plan of next) {
      if (was.get(plan.id) === plan) continue;
      save(planFile(plan), plan, { debounce: PERSIST_DEBOUNCE })
        .catch((e) => console.error('Failed to save plan:', e));
    }
    const kept = new Set(next.map((p) => p.id));
    for (const plan of prev) {
      if (kept.has(plan.id)) continue;
      remove(planDir(plan)).catch((e) => console.error('Failed to delete plan folder:', e));
    }
  }, []);

  const updatePlan = useCallback((repoRoot, planId, patch) => {
    mutate(repoRoot, (plans) =>
      plans.map((p) => {
        if (p.id !== planId) return p;
        const next = typeof patch === 'function' ? patch(p) : patch;
        return { ...p, ...next, updatedAt: Date.now() };
      })
    );
  }, [mutate]);

  const updateChunk = useCallback((repoRoot, planId, chunkId, patch) => {
    updatePlan(repoRoot, planId, (p) => ({
      chunks: p.chunks.map((c) => (c.id === chunkId ? { ...c, ...patch } : c)),
    }));
  }, [updatePlan]);

  // Lookups read the ref, so they see writes made earlier in the same chain.
  const findPlan = useCallback((repoRoot, planId) => stateRef.current[repoRoot]?.find((p) => p.id === planId), []);

  const findChunk = useCallback((repoRoot, planId, chunkId) => {
    const plan = findPlan(repoRoot, planId);
    return { plan, chunk: plan?.chunks.find((c) => c.id === chunkId) };
  }, [findPlan]);

  return {
    plansByRepo, stateRef, getHome, loadRepo, mutate, updatePlan, updateChunk, findPlan, findChunk,
  };
}
