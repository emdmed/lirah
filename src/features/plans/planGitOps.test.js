import { describe, expect, it, vi } from 'vitest';

// git runs through invoke('run_git_command', { repoPath, args }); answer by command.
const calls = [];
// A test can answer first (anything but undefined) with its own git state.
let answer = () => undefined;
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (_cmd, { args, repoPath }) => {
    calls.push(args);
    const own = answer(args, repoPath);
    if (own !== undefined) return own;
    if (args[0] === 'log' && args.includes('--format=%H')) return 'sha2\nsha1\n';
    if (args[0] === 'rev-parse') return 'base0\n';
    if (args[0] === 'log' && args.includes('--format=%ct')) return '1700000000\n';
    return '';
  }),
}));

const { adoptedFacts, captureBaseShas, chunkCommits, commitChunk, planReviewRanges, rollbackChunk, strayCommits, withFixCommits } = await import('./planGitOps');
const { noGitConfig } = await import('./planModel');

const plan = { id: 'p1', repoRoot: '/r', chunks: [] };

describe('commits made ahead of the run', () => {
  it('searches a never-sent chunk in the whole history, by its trailer', async () => {
    calls.length = 0;
    const found = await chunkCommits(plan, { id: 'c4', status: 'pending' });
    expect(found).toEqual({ '/r': ['sha1', 'sha2'] });
    expect(calls[0]).toEqual(['log', '--format=%H', '--fixed-strings', '--grep=Plan-Chunk: p1/c4']);
  });

  it('leaves a rolled-back chunk unsearched, even with a base and commits in range: its reverted commits still carry the trailer', async () => {
    calls.length = 0;
    const chunk = { id: 'c4', status: 'rolled-back', baseShas: { '/r': 'base0' }, startedAt: 1 };
    expect(await chunkCommits(plan, chunk)).toEqual({});
    expect(await strayCommits(plan, chunk, ['/other'])).toEqual({});
    expect(calls).toEqual([]);
  });

  it('gives an adopted chunk a base before its first commit and its last commit\'s time', async () => {
    expect(await adoptedFacts(plan, { '/r': ['sha1', 'sha2'] })).toEqual({ baseShas: { '/r': 'base0' }, doneAt: 1_700_000_000_000 });
  });
});

describe('no-git plans', () => {
  it('capture no base shas and never call git', async () => {
    calls.length = 0;
    expect(await captureBaseShas(noGitConfig('/x'))).toEqual({});
    expect(calls).toEqual([]);
  });
});

describe('plan review ranges', () => {
  const chunk = { id: 'c1', status: 'implemented', commits: ['a1', 'a2'], baseShas: { '/r': 'base0' }, startedAt: 1, doneAt: 2 };

  it('end at the last chunk commit without fixes', () => {
    expect(planReviewRanges({ ...plan, chunks: [chunk] })[0].headRef).toBe('a2');
  });

  it('end at the newest fix commit when the plan has one', () => {
    const fixes = [{ commits: { '/r': ['f1'] } }, { commits: { '/r': ['f2', 'f3'] } }];
    expect(planReviewRanges({ ...plan, chunks: [chunk], fixes })[0]).toMatchObject({
      baseRef: 'base0', headRef: 'f3', commits: ['a1', 'a2', 'f1', 'f2', 'f3'],
    });
  });
});

describe('withFixCommits', () => {
  it('gives the latest pending fix only the commits not recorded yet', () => {
    const fixes = [{ commits: { '/r': ['f1'] } }, { notes: 2, commits: {} }];
    expect(withFixCommits({ fixes }, { '/r': ['f1', 'f2'] })).toEqual([fixes[0], { notes: 2, commits: { '/r': ['f2'] } }]);
  });

  it('is null with no pending fix or nothing new', () => {
    expect(withFixCommits({}, { '/r': ['f1'] })).toBeNull();
    expect(withFixCommits({ fixes: [{ commits: { '/r': ['f1'] } }, { commits: {} }] }, { '/r': ['f1'] })).toBeNull();
  });
});

describe('plans run in place on a branch', () => {
  const git = (roots) => ({ worktrees: false, branch: 'plan/x', repos: roots.map((root) => ({ root, base: '', workPath: root, prepared: true })) });

  it('refuse to commit a chunk on another branch, before touching anything', async () => {
    calls.length = 0;
    answer = (args) => (args.join(' ') === 'rev-parse --abbrev-ref HEAD' ? 'main\n' : undefined);
    await expect(commitChunk({ ...plan, git: git(['/r']) }, { id: 'c1' })).rejects.toThrow("r is on main, not the plan's branch plan/x");
    await expect(captureBaseShas(git(['/r']))).rejects.toThrow('plan/x');
    expect(calls.every((a) => a[0] === 'rev-parse')).toBe(true);
    answer = () => undefined;
  });

  it('skip repos a failed rollback already reverted when it is retried', async () => {
    const reverts = [];
    const done = new Set();
    answer = (args, repo) => {
      const cmd = args.join(' ');
      if (cmd === 'rev-parse --abbrev-ref HEAD') return 'plan/x\n';
      if (args[0] === 'revert' && args[1] === '--no-edit') {
        reverts.push(repo);
        if (repo === '/b') throw new Error('conflict');
        done.add(repo);
        return '';
      }
      if (args[0] === 'log' && args.some((a) => a.startsWith('--grep=This reverts'))) return done.has(repo) ? 'rev1\n' : '';
      if (args[0] === 'rev-list') return 'rev1\n';
      return '';
    };
    const p = { ...plan, git: git(['/a', '/b']) };
    const chunk = { id: 'c1', commitsByRepo: { '/a': ['a1'], '/b': ['b1'] } };
    await expect(rollbackChunk(p, chunk)).rejects.toThrow('already reverted in a');
    await expect(rollbackChunk(p, chunk)).rejects.toThrow('already reverted in a');
    expect(reverts).toEqual(['/a', '/b', '/b']);
    answer = () => undefined;
  });
});
