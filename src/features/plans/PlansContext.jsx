import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { errorMessage } from '../../lib/errorMessage';
import { basename } from '../../utils/pathUtils';
import { invoke } from '@tauri-apps/api/core';
import { currentBranch, repoTop } from '../../lib/git';
import { hash8, shortId } from '../../lib/ids';
import {
  AUTOPILOT_STATUS, CHUNK_STATUS, canMoveChunk, defaultGitConfig, HALT_REASON, noGitConfig, isAutopilotLive, newChunks, nextChunkId, planProgress, planStarted, renumber, runRank, SPLIT_STATUS, toImplemented, toInProgress,
  planFilesDir, toRolledBack, UNTITLED_PLAN,
} from './planModel';
import { useToast } from '../toast';
import { useTabManager } from '../tabs/TabContext';
import { getTabPrompt } from '../tabs/tabPrompts';
import { usePlanStore } from './usePlanStore';
import { readPlanSource } from './usePlanFiles';
import { useAutopilot } from './useAutopilot';
import { sendSaved } from './sentPrompts';
import { usePlanLifecycleSync } from './planLifecycle';
import {
  adoptedFacts, captureBaseShas, chunkCommits, commitChunk as commitChunkChanges, commitDecisions, fixCommits, isPendingFix, rollbackChunk as revertChunk, strayCommits, withFixCommits,
} from './planGitOps';
import {
  chunkBases, cleanupGit, defaultBranch, planGit, prepareGit, withRepos,
} from './planGit';
import {
  buildChunkPrompt,
  buildFixPrompt,
  buildPlanFixPrompt,
  buildPlanRevisePrompt,
  buildSplitPrompt,
  markdownTitle,
  parseSplitResult,
  slugify,
} from './planPrompts';

// Plans live in ~/.lirah/plans/<YYYY-MM>/<plan-id>/plan.json, one file per plan,
// beside their .md files, never inside a repo (a plan may span repos). Chunks are implemented by the tab's live agent,
// one commit each (found again by its Plan-Chunk trailer), so review is that
// commit's diff and rollback is `git revert`.
//
// A plan's git settings (plan.git, see planGit.js) can add more repos, a
// branch for the plan and worktrees; chunks are then checked, committed and
// rolled back in every repo, each keyed by its root. A chunk's commits in an
// open tab's repo the plan doesn't list are found too, and that repo joins it.
//
// A chunk that needs no commit (a check, a test run) is done when the agent
// says so with a PLAN-STATUS: done line, or when you mark it done.
//
// Auto-pilot, which chains the chunks in one tab, lives in useAutopilot.js.
// With plan.clearBetweenChunks it clears the agent's context before each
// chunk after the first, so a chunk knows earlier ones only from its prompt
// (their titles and Decision: lines) and the code.

const PlansActionsContext = createContext(null);
const PlansStateContext = createContext(null);

export function PlansProvider({ children }) {
  const {
    plansByRepo, stateRef, getHome, loadRepo, mutate, updatePlan, updateChunk, findPlan, findChunk,
  } = usePlanStore({
    // Chunks that finished while the app was closed, and what the CLI left queued then.
    onLoad: (repoRoot, plans) => {
      for (const plan of plans) {
        if (plan.split === SPLIT_STATUS.QUEUED) runSplit(repoRoot, plan.id);
        // A run the app closed on is caught up in order (catchUp checks its in-progress chunk).
        const restarted = plan.autopilot?.reason === HALT_REASON.APP_RESTARTED;
        for (const chunk of plan.chunks) {
          if (chunk.status === CHUNK_STATUS.IN_PROGRESS && chunk.doneRequested) {
            markChunkDone(repoRoot, plan.id, chunk.id, chunk.doneRequested.result ?? null);
          } else if (chunk.awaitingFix || (chunk.status === CHUNK_STATUS.IN_PROGRESS && !restarted)) checkChunk(repoRoot, plan.id, chunk.id);
        }
        if (restarted) catchUp(repoRoot, plan.id);
        if (plan.fixes?.some(isPendingFix)) checkFixes(repoRoot, plan.id);
      }
    },
  });
  const checkingRef = useRef(new Set()); // chunk ids being checked
  const toast = useToast();
  const { tabs, switchTab, activeWorkspaceId } = useTabManager();
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeWorkspaceRef = useRef(activeWorkspaceId);
  activeWorkspaceRef.current = activeWorkspaceId;
  const tabRootsRef = useRef(new Map()); // tab folder -> repo root; misses aren't kept

  // The repos of the open tabs, where an agent may commit outside the plan's repos.
  const tabRepoRoots = useCallback(async () => {
    const cache = tabRootsRef.current;
    const paths = [...new Set(tabsRef.current.map((t) => t.projectPath).filter(Boolean))];
    await Promise.all(paths.filter((p) => !cache.has(p)).map(async (p) => {
      const root = await repoTop(p).catch(() => null);
      if (root) cache.set(p, root);
    }));
    return paths.map((p) => cache.get(p)).filter(Boolean);
  }, []);

  // Look for the chunk's commits since it was started. Found → implemented;
  // not found while in progress → the agent stopped without committing. A
  // pending chunk (never sent) is checked too: found, it was committed ahead
  // of the run and is adopted, with a base and times read from its commits.
  const checkChunk = useCallback(async (repoRoot, planId, chunkId) => {
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    const bases = plan && chunk ? chunkBases(plan, chunk) : {};
    const unsent = chunk?.status === CHUNK_STATUS.PENDING;
    if (!plan || (Object.keys(bases).length === 0 && !unsent) || checkingRef.current.has(chunkId)) return { found: false };
    checkingRef.current.add(chunkId);
    try {
      const commitsByRepo = await chunkCommits(plan, chunk);
      const strays = await strayCommits(plan, chunk, await tabRepoRoots());
      const strayBases = {};
      for (const [root, { shas, base }] of Object.entries(strays)) {
        commitsByRepo[root] = shas;
        if (base) strayBases[root] = base;
      }
      const commits = Object.values(commitsByRepo).flat();
      if (commits.length > 0) {
        // Only commits not read before (a fix commit on an implemented chunk):
        // decisions you edited in the row stay as you left them.
        const seen = new Set(chunk.status === CHUNK_STATUS.IMPLEMENTED ? chunk.commits ?? [] : []);
        const fresh = Object.fromEntries(Object.entries(commitsByRepo)
          .map(([root, shas]) => [root, shas.filter((sha) => !seen.has(sha))]));
        const found = await commitDecisions(plan, fresh);
        const strayRoots = Object.keys(strays);
        const adopted = unsent ? await adoptedFacts(plan, commitsByRepo) : null;
        updatePlan(repoRoot, planId, (p) => ({
          // Repos the agent committed in join the plan: later chunks are checked, reviewed and rolled back there too.
          ...(strayRoots.length > 0 && { git: withRepos(planGit(p), strayRoots) }),
          chunks: p.chunks.map((c) => (c.id !== chunkId ? c : {
            ...c,
            ...toImplemented(c, {
              commits,
              commitsByRepo,
              decisions: seen.size > 0
                ? [...(c.decisions ?? []), ...found.decisions.filter((d) => !c.decisions?.includes(d))]
                : found.decisions,
              buildsOn: seen.size > 0
                ? [...(c.buildsOn ?? []), ...found.buildsOn.filter((d) => !c.buildsOn?.includes(d))]
                : found.buildsOn,
              ...(adopted && { now: adopted.doneAt }),
            }),
            baseShas: { ...chunkBases(p, c), ...adopted?.baseShas, ...strayBases },
            // Adopted: it ran from when the chunk before it finished.
            ...(adopted && { startedAt: adoptedStart(p, adopted.doneAt) }),
          })),
        }));
        return { found: true, commits };
      }
      // Read fresh: the chunk may have been marked done while git ran.
      updatePlan(repoRoot, planId, (p) => ({
        chunks: p.chunks.map((c) => (c.id !== chunkId ? c : {
          ...c, needsCommit: c.status === CHUNK_STATUS.IN_PROGRESS, awaitingFix: false,
        })),
      }));
      return { found: false };
    } catch (e) {
      console.error('Plan chunk check failed:', e);
      return { found: false, error: String(e) };
    } finally {
      checkingRef.current.delete(chunkId);
    }
  }, [findChunk, updatePlan, tabRepoRoots]);

  // Give a sent plan fix the fix commits the agent made for it.
  const checkFixes = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan?.fixes?.some(isPendingFix)) return;
    try {
      const commitsByRepo = await fixCommits(plan);
      updatePlan(repoRoot, planId, (p) => {
        const fixes = withFixCommits(p, commitsByRepo);
        return fixes ? { fixes } : {};
      });
    } catch (e) {
      console.error('Plan fix check failed:', e);
    }
  }, [findPlan, updatePlan]);

  // The app closed mid-run while the agent kept going: adopt every chunk
  // committed since, in plan order, so the paused run shows what's really done.
  const catchUp = useCallback(async (repoRoot, planId) => {
    const adopted = [];
    for (const c of findPlan(repoRoot, planId)?.chunks ?? []) {
      if (c.status === CHUNK_STATUS.IMPLEMENTED || c.status === CHUNK_STATUS.SKIPPED) continue;
      if (c.status === CHUNK_STATUS.IN_PROGRESS && c.doneRequested) break; // markChunkDone has it
      const res = await checkChunk(repoRoot, planId, c.id);
      if (!res.found) break;
      adopted.push(c);
    }
    const plan = findPlan(repoRoot, planId);
    if (!adopted.length || plan?.autopilot?.reason !== HALT_REASON.APP_RESTARTED) return;
    const { done, total } = planProgress(plan);
    const [a, b] = [adopted[0].n, adopted.at(-1).n];
    const which = a === b ? `chunk ${a} is` : `chunks ${a}–${b} are`;
    const next = plan.chunks.find((c) => c.id === nextChunkId(plan));
    updatePlan(repoRoot, planId, (p) => ({
      autopilot: done === total
        ? { ...p.autopilot, status: AUTOPILOT_STATUS.DONE, chunkId: null, reason: null, message: null, endedAt: Date.now(), at: Date.now() }
        : {
          ...p.autopilot,
          chunkId: adopted.at(-1).id,
          message: `The app closed mid-run, but the agent kept going: ${which} committed and checked in.${next ? ` Resume sends chunk ${next.n}.` : ''}`,
          at: Date.now(),
        },
    }));
  }, [findPlan, checkChunk, updatePlan]);

  // An in-progress chunk done with nothing to commit; `result` is what the
  // agent said it did, `decisions` the Decision: lines of its reply, `buildsOn` its Builds on: D numbers. Commits
  // found first win.
  const markChunkDone = useCallback(async (repoRoot, planId, chunkId, result = null, decisions = [], buildsOn = []) => {
    const res = await checkChunk(repoRoot, planId, chunkId);
    if (res.found || res.error) return res;
    const { chunk } = findChunk(repoRoot, planId, chunkId);
    if (chunk?.status !== CHUNK_STATUS.IN_PROGRESS) return res;
    updateChunk(repoRoot, planId, chunkId, toImplemented(chunk, { commits: [], commitsByRepo: {}, result, decisions, buildsOn }));
    return { found: false, done: true };
  }, [checkChunk, findChunk, updateChunk]);

  const runSplit = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) return;
    // A started plan keeps its finished chunks; only the rest is split again.
    const kept = planStarted(plan)
      ? plan.chunks.filter((c) => c.status === CHUNK_STATUS.IMPLEMENTED || c.status === CHUNK_STATUS.SKIPPED)
      : [];
    const keptIds = new Set(kept.map((c) => c.id));
    updatePlan(repoRoot, planId, { split: SPLIT_STATUS.RUNNING, splitError: null });
    try {
      const out = await invoke('split_plan', { projectDir: repoRoot, prompt: buildSplitPrompt(plan.source, kept) });
      const result = parseSplitResult(out);
      updatePlan(repoRoot, planId, (p) => {
        const title = p.title || result.title || UNTITLED_PLAN;
        const slug = slugify(title);
        // The branch follows the title until you name it yourself.
        const gitCfg = p.git && !p.git.preparedAt && p.git.branch === defaultBranch(p.slug)
          ? { ...p.git, branch: defaultBranch(slug) } : p.git;
        return {
          title,
          slug,
          git: gitCfg,
          summary: result.summary,
          chunks: renumber([...p.chunks.filter((c) => keptIds.has(c.id)), ...newChunks(result.chunks)]),
          split: SPLIT_STATUS.DONE,
          splitError: null,
        };
      });
    } catch (e) {
      updatePlan(repoRoot, planId, { split: SPLIT_STATUS.FAILED, splitError: errorMessage(e) });
    }
  }, [findPlan, updatePlan]);

  /** A repo's plans, loaded first if needed. */
  const getPlans = useCallback(async (repoRoot) => {
    await loadRepo(repoRoot);
    return stateRef.current[repoRoot] || [];
  }, [loadRepo, stateRef]);

  // Stored in `workspaceId`'s folder; the active workspace's by default.
  const createPlan = useCallback(async (repoRoot, { source, importedFrom = null, workspaceId = activeWorkspaceRef.current, draft = false }) => {
    await loadRepo(repoRoot);
    const title = markdownTitle(source);
    const slug = slugify(title);
    const top = await repoTop(repoRoot).catch(() => null);
    const plan = {
      id: shortId('p'),
      slug,
      title: title || '',
      summary: '',
      repoRoot,
      workspaceId,
      source,
      importedFrom,
      split: SPLIT_STATUS.RUNNING,
      splitError: null,
      chunks: [],
      tabId: null,
      clearBetweenChunks: true, // each chunk starts fresh; the decisions block carries what it needs
      ...(draft && { draft: true }), // still being planned in planning mode (PLAN_STATUS.DRAFT)
      git: top ? defaultGitConfig(repoRoot, slug, await currentBranch(repoRoot).catch(() => '')) : noGitConfig(repoRoot),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mutate(repoRoot, (plans) => [plan, ...plans]);
    runSplit(repoRoot, plan.id);
    return plan.id;
  }, [loadRepo, mutate, runSplit]);

  // A plan file edited after import: take the new text and split it again,
  // keeping the chunks already done. Not while a chunk or a run is in flight.
  const replaceSource = useCallback((repoRoot, planId, { source, importedFrom }) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) throw new Error('Plan not found');
    if (isAutopilotLive(plan.autopilot)) throw new Error('Stop auto-pilot before re-chunking');
    if (plan.split === SPLIT_STATUS.RUNNING) throw new Error('Wait for the split to finish before re-chunking');
    const busy = plan.chunks.find((c) => c.status === CHUNK_STATUS.IN_PROGRESS || c.awaitingFix);
    if (busy) throw new Error(`Chunk ${busy.n} is in progress; finish or roll it back before re-chunking`);
    updatePlan(repoRoot, planId, (p) => ({
      source,
      importedFrom,
      autopilot: null,
      ...(!planStarted(p) && { chunks: [] }),
      revisions: [...(p.revisions ?? []), { at: Date.now(), hash: hash8(source) }],
    }));
    runSplit(repoRoot, planId);
  }, [findPlan, updatePlan, runSplit]);

  // The plan's file, written from plan.source first if the plan was pasted in.
  const ensurePlanFile = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) throw new Error('Plan not found');
    const known = plan.importedFrom?.path;
    if (known && await invoke('path_exists', { path: known }).catch(() => false)) return known;
    const dir = planFilesDir(await getHome(), plan.createdAt);
    let path = known || `${dir}/${plan.slug}_plan.md`;
    if (!known && await invoke('path_exists', { path }).catch(() => false)) path = `${dir}/${plan.slug}-${plan.id}_plan.md`;
    await invoke('write_file_content', { path, content: plan.source });
    updatePlan(repoRoot, planId, { importedFrom: { path, hash: hash8(plan.source) } });
    return path;
  }, [findPlan, updatePlan, getHome]);

  // Re-chunk from the plan's file as it is now (plan.source when there's no file).
  const rechunk = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) throw new Error('Plan not found');
    const path = plan.importedFrom?.path;
    const source = path ? await readPlanSource(path).catch(() => null) : null;
    replaceSource(repoRoot, planId, {
      source: source ?? plan.source,
      importedFrom: source != null ? { path, hash: hash8(source) } : plan.importedFrom ?? null,
    });
  }, [findPlan, replaceSource]);

  // Its worktrees go with it (uncommitted work in them too); branches stay.
  const deletePlan = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (plan) await cleanupGit(plan).catch((e) => toast.error(`Worktrees not removed: ${e?.message || e}`));
    mutate(repoRoot, (plans) => plans.filter((p) => p.id !== planId));
  }, [findPlan, mutate, toast]);

  // --- Git settings ---

  // Editable until the first chunk is sent.
  const setGitConfig = useCallback((repoRoot, planId, patch) => {
    updatePlan(repoRoot, planId, (p) => {
      const cfg = planGit(p);
      if (cfg.preparedAt) return {};
      return { git: { ...cfg, ...(typeof patch === 'function' ? patch(cfg) : patch) } };
    });
  }, [updatePlan]);

  const addPlanRepo = useCallback(async (repoRoot, planId, path) => {
    const root = await repoTop(path).catch(() => null);
    if (!root) throw new Error(`${basename(path)} is not a git repository`);
    const base = await currentBranch(root).catch(() => '');
    setGitConfig(repoRoot, planId, (cfg) => (cfg.repos.some((r) => r.root === root) ? {} : {
      repos: [...cfg.repos, { root, base, workPath: null, prepared: false }],
    }));
  }, [setGitConfig]);

  const removePlanRepo = useCallback((repoRoot, planId, root) => {
    if (root === repoRoot) return; // The primary repo holds the plan.
    setGitConfig(repoRoot, planId, (cfg) => ({ repos: cfg.repos.filter((r) => r.root !== root) }));
  }, [setGitConfig]);

  // Branches and worktrees, made once before the first chunk goes out.
  const ensureGit = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) throw new Error('Plan not found');
    const cfg = planGit(plan);
    if (cfg.preparedAt) return cfg;
    const save = (git) => updatePlan(repoRoot, planId, { git });
    return prepareGit(await getHome(), plan, save);
  }, [findPlan, updatePlan, getHome]);

  const removeWorktrees = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan) return;
    await cleanupGit(plan);
    updatePlan(repoRoot, planId, (p) => ({ git: { ...planGit(p), removedAt: Date.now() } }));
  }, [findPlan, updatePlan]);

  // Unlock the git setup of a plan no chunk has started: its worktrees go (the
  // branches stay) and the next send sets it up again from the edited choice.
  const reopenGit = useCallback(async (repoRoot, planId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan || planStarted(plan) || isAutopilotLive(plan.autopilot)) return;
    const cfg = planGit(plan);
    if (!cfg.preparedAt && !cfg.worktreesDir) return;
    if (!cfg.removedAt) await cleanupGit(plan);
    updatePlan(repoRoot, planId, (p) => {
      const { removedAt, worktreesDir, ...git } = planGit(p);
      return {
        git: {
          ...git,
          repos: git.repos.map((r) => ({ root: r.root, base: r.base, workPath: null, prepared: false })),
          workDir: null,
          preparedAt: null,
        },
      };
    });
  }, [findPlan, updatePlan]);

  const moveChunk = useCallback((repoRoot, planId, chunkId, delta) => {
    updatePlan(repoRoot, planId, (p) => {
      const i = p.chunks.findIndex((c) => c.id === chunkId);
      const j = i + delta;
      if (!canMoveChunk(p.chunks, i, delta)) return {};
      const chunks = [...p.chunks];
      [chunks[i], chunks[j]] = [chunks[j], chunks[i]];
      return { chunks: renumber(chunks) };
    });
  }, [updatePlan]);

  const deleteChunk = useCallback((repoRoot, planId, chunkId) => {
    updatePlan(repoRoot, planId, (p) => ({ chunks: renumber(p.chunks.filter((c) => c.id !== chunkId)) }));
  }, [updatePlan]);

  // Undo for deleteChunk: the chunk goes back at its old place.
  const restoreChunk = useCallback((repoRoot, planId, chunk, index) => {
    updatePlan(repoRoot, planId, (p) => {
      if (p.chunks.some((c) => c.id === chunk.id)) return {};
      const chunks = [...p.chunks];
      chunks.splice(Math.min(index, chunks.length), 0, chunk);
      return { chunks: renumber(chunks) };
    });
  }, [updatePlan]);

  const sendToTab = useCallback(async (tabId, text) => {
    const send = getTabPrompt(tabId)?.send;
    if (!send) throw new Error('That tab is closed');
    await send(text);
  }, []);

  // Send a chunk's prompt (kind: chunk, fix or nudge), save it to a file and list it in chunk.prompts.
  const sendChunkPrompt = useCallback(async (repoRoot, planId, chunkId, tabId, kind, text) => {
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    const entry = await sendSaved((t) => sendToTab(tabId, t), plan, chunk, kind, text);
    if (!entry) return;
    updatePlan(repoRoot, planId, (p) => ({
      chunks: p.chunks.map((c) => (c.id === chunkId ? { ...c, prompts: [...(c.prompts ?? []), entry] } : c)),
    }));
  }, [findChunk, sendToTab, updatePlan]);

  // Clears the agent's context in the tab: /clear, or /new in opencode.
  const clearTabContext = useCallback(async (tabId) => {
    const clear = getTabPrompt(tabId)?.clearContext;
    if (!clear) throw new Error('That tab is closed');
    return clear();
  }, []);

  const implementChunk = useCallback(async (repoRoot, planId, chunkId, tabId, { autopilot = false } = {}) => {
    const found = findChunk(repoRoot, planId, chunkId);
    if (!found.chunk) throw new Error('Chunk not found');
    if (found.plan.split === SPLIT_STATUS.RUNNING) throw new Error('Wait for the split');
    const cfg = await ensureGit(repoRoot, planId);
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    if (cfg.removedAt) throw new Error('The plan\'s worktrees were removed');
    const baseShas = await captureBaseShas(cfg);
    await sendChunkPrompt(repoRoot, planId, chunkId, tabId, 'chunk', buildChunkPrompt(plan, chunk, { autopilot }));
    updateChunk(repoRoot, planId, chunkId, toInProgress({ tabId, baseShas, primaryRoot: repoRoot }));
  }, [findChunk, ensureGit, sendChunkPrompt, updateChunk]);

  const sendFix = useCallback(async (repoRoot, planId, chunkId, notes, tabId) => {
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    if (!chunk || notes.length === 0) return;
    await sendChunkPrompt(repoRoot, planId, chunkId, tabId, 'fix', buildFixPrompt(plan, chunk, notes));
    updateChunk(repoRoot, planId, chunkId, { awaitingFix: true, tabId });
  }, [findChunk, sendChunkPrompt, updateChunk]);

  // Review notes on the whole plan's diff: one fix commit, not tied to a chunk.
  // Change requests for the plan's file; you re-chunk once the agent is done.
  const sendPlanRevise = useCallback(async (repoRoot, planId, notes, tabId) => {
    const path = await ensurePlanFile(repoRoot, planId);
    await sendToTab(tabId, buildPlanRevisePrompt(findPlan(repoRoot, planId), notes, path));
  }, [ensurePlanFile, findPlan, sendToTab]);

  const sendPlanFix = useCallback(async (repoRoot, planId, notes, tabId) => {
    const plan = findPlan(repoRoot, planId);
    if (!plan || notes.length === 0) return;
    await sendToTab(tabId, buildPlanFixPrompt(plan, notes));
    // Its commits are filled in by checkFixes when the agent's turn ends.
    updatePlan(repoRoot, planId, (p) => ({
      fixes: [...(p.fixes ?? []), { at: Date.now(), notes: notes.length, tabId, commits: {} }],
    }));
  }, [findPlan, sendToTab, updatePlan]);

  // Fallback when the agent didn't commit: commit everything as this chunk.
  const commitChunk = useCallback(async (repoRoot, planId, chunkId) => {
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    if (!chunk) return { found: false };
    await commitChunkChanges(plan, chunk);
    return checkChunk(repoRoot, planId, chunkId);
  }, [findChunk, checkChunk]);

  const rollbackChunk = useCallback(async (repoRoot, planId, chunkId) => {
    const { plan, chunk } = findChunk(repoRoot, planId, chunkId);
    if (!chunk?.commits?.length) throw new Error('This chunk has no commits to roll back');
    const revertShas = await revertChunk(plan, chunk);
    updateChunk(repoRoot, planId, chunkId, toRolledBack(revertShas));
  }, [findChunk, updateChunk]);

  // --- Auto-pilot ---

  const {
    startAutopilot, resumeAutopilot, stopAutopilot, dismissAutopilot, revealRun,
  } = useAutopilot({
    stateRef, findPlan, updatePlan, checkChunk, checkFixes, markChunkDone, implementChunk, sendChunkPrompt, clearTabContext, tabs, switchTab, toast,
  });

  // Out of the tabs pane, not deleted. A live run is turned off first, so nothing runs out of sight.
  const shelvePlan = useCallback((repoRoot, planId, shelved) => {
    if (shelved && isAutopilotLive(findPlan(repoRoot, planId)?.autopilot)) stopAutopilot(repoRoot, planId);
    updatePlan(repoRoot, planId, { shelved });
  }, [findPlan, stopAutopilot, updatePlan]);

  // Cancelled at any stage; a live run stops first. Uncancel by passing false.
  const cancelPlan = useCallback((repoRoot, planId, cancelled = true) => {
    if (cancelled && isAutopilotLive(findPlan(repoRoot, planId)?.autopilot)) stopAutopilot(repoRoot, planId);
    updatePlan(repoRoot, planId, { cancelledAt: cancelled ? Date.now() : null });
  }, [findPlan, stopAutopilot, updatePlan]);

  const actions = useMemo(() => ({
    loadRepo,
    getPlans,
    createPlan,
    replaceSource,
    rechunk,
    ensurePlanFile,
    runSplit,
    deletePlan,
    updatePlan,
    updateChunk,
    moveChunk,
    deleteChunk,
    restoreChunk,
    implementChunk,
    checkChunk,
    markChunkDone,
    commitChunk,
    rollbackChunk,
    sendFix,
    sendPlanFix,
    sendPlanRevise,
    startAutopilot,
    resumeAutopilot,
    stopAutopilot,
    dismissAutopilot,
    shelvePlan,
    cancelPlan,
    revealRun,
    setGitConfig,
    addPlanRepo,
    removePlanRepo,
    ensureGit,
    removeWorktrees,
    reopenGit,
  }), [loadRepo, getPlans, createPlan, replaceSource, rechunk, ensurePlanFile, sendPlanRevise, runSplit, deletePlan, updatePlan, updateChunk, moveChunk, deleteChunk, restoreChunk,
    implementChunk, checkChunk, markChunkDone, commitChunk, rollbackChunk, sendFix, startAutopilot, resumeAutopilot, stopAutopilot,
    dismissAutopilot, shelvePlan, cancelPlan, revealRun, sendPlanFix, setGitConfig, addPlanRepo, removePlanRepo, ensureGit, removeWorktrees, reopenGit]);

  return (
    <PlansActionsContext.Provider value={actions}>
      <PlansStateContext.Provider value={plansByRepo}>
        {Object.entries(plansByRepo).map(([root, plans]) => (
          <LifecycleSync key={root} repoRoot={root} plans={plans} updatePlan={updatePlan} removeWorktrees={removeWorktrees} />
        ))}
        {children}
      </PlansStateContext.Provider>
    </PlansActionsContext.Provider>
  );
}

// Per loaded repo, so merges are noticed with the plans pane closed.
function LifecycleSync({ repoRoot, plans, updatePlan, removeWorktrees }) {
  usePlanLifecycleSync(repoRoot, plans, updatePlan, removeWorktrees);
  return null;
}

/** When an adopted chunk began: the latest finish before its own, else its finish. */
function adoptedStart(plan, doneAt) {
  const before = plan.chunks.map((c) => c.doneAt).filter((t) => t && t <= doneAt);
  return before.length ? Math.max(...before) : doneAt;
}

export function usePlansActions() {
  const ctx = useContext(PlansActionsContext);
  if (!ctx) throw new Error('usePlansActions must be used within a PlansProvider');
  return ctx;
}

/** The plans of one repo (loaded on first use) plus the actions. */
export function usePlans(repoRoot) {
  const plansByRepo = useContext(PlansStateContext);
  const actions = usePlansActions();
  const { loadRepo } = actions;
  useEffect(() => {
    loadRepo(repoRoot);
  }, [repoRoot, loadRepo]);
  const plans = (repoRoot && plansByRepo?.[repoRoot]) || null;
  return { plans, loaded: !!plans, ...actions };
}

/** Every loaded repo's plans (repoRoot -> plans). */
export function usePlansByRepo() {
  return useContext(PlansStateContext);
}

const LIVE = new Set([AUTOPILOT_STATUS.RUNNING, AUTOPILOT_STATUS.PAUSED, AUTOPILOT_STATUS.FAILED]);

/** Auto-pilot runs that need watching, across loaded repos, most urgent first. */
export function useAutopilotRuns() {
  const plansByRepo = useContext(PlansStateContext);
  return useMemo(() => {
    const runs = [];
    for (const [repoRoot, plans] of Object.entries(plansByRepo || {})) {
      for (const plan of plans) {
        if (LIVE.has(plan.autopilot?.status)) runs.push({ repoRoot, plan });
      }
    }
    return runs.sort((a, b) => runRank(a.plan) - runRank(b.plan));
  }, [plansByRepo]);
}
