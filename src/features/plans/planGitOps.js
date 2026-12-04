// The git work done per chunk once a plan is set up: finding a chunk's
// commits, recording where it started, committing or reverting it, and the
// commit ranges a review diffs. Setup and teardown stay in planGit.js. These
// only talk to git; the callers keep the plan state.
import { errorMessage } from '../../lib/errorMessage';
import { currentBranch, git, gitLines } from '../../lib/git';
import { basename } from '../../utils/pathUtils';
import { chunkBases, chunkCommitsByRepo, planGit, workPath } from './planGit';
import { CHUNK_STATUS } from './planModel';
import { chunkCommitMessage, chunkTrailer, parseBuildsOn, parseDecisions, planFixTrailer } from './planPrompts';

// Commits a little older than the chunk's start still count: clocks and
// commit dates are not exact.
const SINCE_SLACK_S = 60;
const sinceArg = (chunk) => `--since=@${Math.floor((chunk.startedAt ?? Date.now()) / 1000) - SINCE_SLACK_S}`;

/**
 * The chunk's commits since it started, by repo root (oldest first), found by
 * its trailer. A repo that joined the plan after the chunk started has no
 * base sha for it, so there the search goes by time. A chunk never sent
 * (pending) is searched in the branch's whole history: the trailer names the
 * plan and the chunk, so only an agent that ran ahead (the app closed mid-run)
 * can have made it. Rolled-back chunks stay ranged: their reverted commits
 * still carry the trailer.
 */
export async function chunkCommits(plan, chunk) {
  // Its reverted commits still carry the trailer; finding them would mark it implemented again.
  if (chunk.status === CHUNK_STATUS.ROLLED_BACK) return {};
  const bases = chunkBases(plan, chunk);
  const commitsByRepo = {};
  for (const repo of planGit(plan).repos) {
    const base = bases[repo.root];
    const unsent = chunk.status === CHUNK_STATUS.PENDING;
    if (!base && !chunk.startedAt && !unsent) continue;
    const range = base ? `${base}..HEAD` : unsent ? null : sinceArg(chunk);
    const shas = (await gitLines(workPath(repo), [
      'log', ...(range ? [range] : []), '--format=%H', '--fixed-strings', `--grep=${chunkTrailer(plan, chunk)}`,
    ])).reverse();
    if (shas.length > 0) commitsByRepo[repo.root] = shas;
  }
  return commitsByRepo;
}

/**
 * The plan's review-fix commits, by repo root (oldest first), found by the fix
 * trailer in each repo's whole history: the trailer names the plan.
 */
export async function fixCommits(plan) {
  const commitsByRepo = {};
  for (const repo of planGit(plan).repos) {
    const shas = (await gitLines(workPath(repo), [
      'log', '--format=%H', '--fixed-strings', `--grep=${planFixTrailer(plan)}`,
    ])).reverse();
    if (shas.length > 0) commitsByRepo[repo.root] = shas;
  }
  return commitsByRepo;
}

/** The fix commits in `root` recorded on `plan.fixes` (each { commits: root -> shas }), in fix order. */
export function planFixCommits(plan, root) {
  return (plan.fixes ?? []).flatMap((f) => f.commits?.[root] ?? []);
}

/** A sent plan fix whose commits weren't found yet. */
export const isPendingFix = (fix) => Object.keys(fix.commits ?? {}).length === 0;

/**
 * plan.fixes with the fix commits (`commitsByRepo`, from fixCommits) not yet
 * recorded given to the latest pending fix, or null when there's nothing new.
 */
export function withFixCommits(plan, commitsByRepo) {
  const i = (plan.fixes ?? []).findLastIndex(isPendingFix);
  if (i < 0) return null;
  const fresh = {};
  for (const [root, shas] of Object.entries(commitsByRepo)) {
    const seen = new Set(planFixCommits(plan, root));
    const mine = shas.filter((sha) => !seen.has(sha));
    if (mine.length > 0) fresh[root] = mine;
  }
  if (Object.keys(fresh).length === 0) return null;
  return plan.fixes.map((f, j) => (j === i ? { ...f, commits: fresh } : f));
}

/**
 * What a chunk found already committed without being sent lacks: each repo's
 * base (the parent of its first commit, so reviews and rollback have a range)
 * and when it was done (its last commit's time, ms).
 */
export async function adoptedFacts(plan, commitsByRepo) {
  const baseShas = {};
  let doneAt = 0;
  for (const [root, shas] of Object.entries(commitsByRepo)) {
    if (!shas?.length) continue;
    const repo = planGit(plan).repos.find((r) => r.root === root);
    const path = repo ? workPath(repo) : root;
    // A root commit has no parent; the review then falls back to the commits alone.
    const base = (await git(path, ['rev-parse', '--verify', '--quiet', `${shas[0]}^`]).catch(() => '')).trim();
    if (base) baseShas[root] = base;
    const at = Number((await git(path, ['log', '-1', '--format=%ct', shas.at(-1)])).trim()) * 1000;
    if (at > doneAt) doneAt = at;
  }
  return { baseShas, doneAt: doneAt || Date.now() };
}

/**
 * The chunk's commits in repos the plan doesn't list (`roots`, e.g. the open
 * tabs' repos), found by its trailer since it started: an agent sometimes
 * works beyond the plan's repos. root -> { shas (oldest first), base }.
 */
export async function strayCommits(plan, chunk, roots) {
  if (chunk.status === CHUNK_STATUS.ROLLED_BACK) return {};
  const known = new Set(planGit(plan).repos.flatMap((r) => [r.root, workPath(r)]));
  const found = {};
  for (const root of new Set(roots)) {
    if (!root || known.has(root)) continue;
    const shas = (await gitLines(root, [
      'log', sinceArg(chunk), '--format=%H', '--fixed-strings', `--grep=${chunkTrailer(plan, chunk)}`,
    ]).catch(() => [])).reverse();
    if (shas.length === 0) continue;
    // A root commit has no parent; the review then falls back to the commits alone.
    const base = (await git(root, ['rev-parse', '--verify', '--quiet', `${shas[0]}^`]).catch(() => '')).trim();
    found[root] = { shas, base };
  }
  return found;
}

/**
 * The Decision: lines (`decisions`) and Builds on: D numbers (`buildsOn`) in the
 * bodies of `commitsByRepo` (root -> shas, oldest first), in commit order, deduplicated. A root the plan doesn't list yet (a
 * stray repo) is read in place.
 */
export async function commitDecisions(plan, commitsByRepo) {
  const repos = planGit(plan).repos;
  const decisions = [];
  const buildsOn = [];
  for (const [root, shas] of Object.entries(commitsByRepo)) {
    if (!shas?.length) continue;
    const repo = repos.find((r) => r.root === root);
    const bodies = await git(repo ? workPath(repo) : root, ['show', '--no-patch', '--format=%B', ...shas]);
    for (const d of parseDecisions(bodies)) if (!decisions.includes(d)) decisions.push(d);
    for (const d of parseBuildsOn(bodies)) if (!buildsOn.includes(d)) buildsOn.push(d);
  }
  return { decisions, buildsOn };
}

// A plan run in place on its branch must still be on it: the user may have switched away.
async function assertOnBranch(cfg, repo) {
  if (!cfg.branch || cfg.worktrees) return;
  const at = await currentBranch(workPath(repo)).catch(() => '');
  if (at !== cfg.branch) {
    throw new Error(`${basename(repo.root)} is on ${at || 'an unknown branch'}, not the plan's branch ${cfg.branch}; switch back first`);
  }
}

/** Each repo's HEAD in the plan's git settings `cfg`, before a chunk starts. Throws for a repo with no commits or off the plan's branch. */
export async function captureBaseShas(cfg) {
  const baseShas = {};
  for (const repo of cfg.repos) await assertOnBranch(cfg, repo);
  for (const repo of cfg.repos) {
    const sha = (await git(workPath(repo), ['rev-parse', 'HEAD']).catch(() => '')).trim();
    if (!sha) throw new Error(`${basename(repo.root)} has no commits yet`);
    baseShas[repo.root] = sha;
  }
  return baseShas;
}

/**
 * The uncommitted changes in the plan's repos, as { root, code, path }: the
 * porcelain XY code, and the path (renames as their new name). What `commitChunk` would commit.
 */
export async function uncommittedFiles(plan) {
  const out = [];
  for (const repo of planGit(plan).repos) {
    // Not gitLines: trimming would eat the status column's leading space.
    const lines = (await git(workPath(repo), ['status', '--porcelain'])).split('\n').filter((l) => l.length > 3);
    for (const l of lines) out.push({ root: repo.root, code: l.slice(0, 2), path: l.slice(3).split(' -> ').pop().replace(/^"|"$/g, '') });
  }
  return out;
}

/** Commit everything in each repo with changes as this chunk. */
export async function commitChunk(plan, chunk) {
  const cfg = planGit(plan);
  for (const repo of cfg.repos) await assertOnBranch(cfg, repo);
  for (const repo of cfg.repos) {
    const path = workPath(repo);
    if (!(await git(path, ['status', '--porcelain'])).trim()) continue;
    await git(path, ['add', '-A']);
    await git(path, ['commit', '-m', chunkCommitMessage(plan, chunk), '-m', chunkTrailer(plan, chunk)]);
  }
}

/**
 * git revert the chunk's commits in each repo, newest first. A failed revert is
 * aborted and reported with the repos already reverted; a retry finds their
 * revert commits and skips them. Returns the revert shas.
 */
export async function rollbackChunk(plan, chunk) {
  const cfg = planGit(plan);
  const byRepo = chunkCommitsByRepo(plan, chunk);
  const repos = cfg.repos.filter((r) => byRepo[r.root]?.length);
  for (const repo of repos) await assertOnBranch(cfg, repo);
  const revertShas = [];
  const reverted = [];
  for (const repo of repos) {
    const commits = byRepo[repo.root];
    const path = workPath(repo);
    // A repo's revert is all or nothing (a failure is aborted), so every commit reverted means a past try did it.
    const done = await gitLines(path, [
      'log', `${commits.at(-1)}..HEAD`, '--format=%H', '--fixed-strings',
      ...commits.map((sha) => `--grep=This reverts commit ${sha}`),
    ]);
    if (done.length >= commits.length) {
      revertShas.push(...done);
      reverted.push(basename(repo.root));
      continue;
    }
    const before = (await git(path, ['rev-parse', 'HEAD'])).trim();
    try {
      await git(path, ['revert', '--no-edit', ...[...commits].reverse()]);
    } catch (e) {
      await git(path, ['revert', '--abort']).catch(() => {});
      const msg = errorMessage(e).trim() || 'git revert failed';
      throw new Error(reverted.length
        ? `${basename(repo.root)}: ${msg} (already reverted in ${reverted.join(', ')})`
        : `${basename(repo.root)}: ${msg}`);
    }
    revertShas.push(...(await git(path, ['rev-list', `${before}..HEAD`]))
      .split('\n').map((l) => l.trim()).filter(Boolean));
    reverted.push(basename(repo.root));
  }
  if (revertShas.length === 0) throw new Error('git revert made no commit');
  return revertShas;
}

/** One review range per repo the chunk committed in: its commits, from the parent of the first. */
export function chunkReviewRanges(plan, chunk) {
  const byRepo = chunkCommitsByRepo(plan, chunk);
  return planGit(plan).repos
    .filter((r) => byRepo[r.root]?.length)
    .map((r) => ({ path: workPath(r), commits: byRepo[r.root], baseRef: `${byRepo[r.root][0]}^`, headRef: byRepo[r.root].at(-1) }));
}

/**
 * The whole plan as one review, per repo: from before the first implemented
 * chunk that committed there to the last chunk's last commit there, or the
 * newest plan fix commit there when there is one.
 */
export function planReviewRanges(plan) {
  const chunks = plan.chunks.filter((c) => c.status === CHUNK_STATUS.IMPLEMENTED && c.commits?.length > 0);
  const ranges = [];
  for (const repo of planGit(plan).repos) {
    const mine = chunks.filter((c) => chunkCommitsByRepo(plan, c)[repo.root]?.length && chunkBases(plan, c)[repo.root]);
    if (mine.length === 0) continue;
    const first = mine.reduce((a, c) => ((c.startedAt ?? 0) < (a.startedAt ?? 0) ? c : a));
    const last = mine.reduce((a, c) => ((c.doneAt ?? 0) > (a.doneAt ?? 0) ? c : a));
    const fixes = planFixCommits(plan, repo.root);
    ranges.push({
      path: workPath(repo),
      commits: [...mine.flatMap((c) => chunkCommitsByRepo(plan, c)[repo.root]), ...fixes],
      baseRef: chunkBases(plan, first)[repo.root],
      headRef: fixes.at(-1) ?? chunkCommitsByRepo(plan, last)[repo.root].at(-1),
    });
  }
  return ranges;
}

// The files that commit ranges touched, one range per repo, for one review.
// Only files the commits themselves touched: unrelated commits can land
// between a chunk and its fix.
export async function reviewOf(ranges) {
  const files = [];
  for (const r of ranges) {
    const rels = await gitLines(r.path, ['show', '--name-only', '--format=', ...r.commits]);
    for (const rel of new Set(rels)) files.push(`${r.path}/${rel}`);
  }
  return { files, filePath: files[0], ranges };
}
