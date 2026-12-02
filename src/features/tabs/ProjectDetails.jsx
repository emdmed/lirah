import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { DialogFacts } from '../../components/ui/dialog';
import { tildePath } from '../../components/ui/picker';
import { useWorklog } from '../worklog/worklogStore';
import { usePlans } from '../plans/PlansContext';
import { planProgress, SPLIT_STATUS } from '../plans/planModel';
import { formatAgo } from '../../lib/formatDuration';

// Arrow keys travel fast: read a project only once the cursor rests on it.
const SETTLE_MS = 150;

function useSettled(value) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), SETTLE_MS);
    return () => clearTimeout(t);
  }, [value]);
  return settled;
}

function useBranch(path) {
  const [branch, setBranch] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setBranch(null);
    // Not a repo is the common miss here, so it stays quiet.
    if (path) invoke('get_current_branch', { repoPath: path }).then((b) => !cancelled && setBranch(b || null)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [path]);
  return branch;
}

/**
 * Beside a project picker's list: what Lirah knows about the project under
 * the cursor, so you can tell which one Enter opens. Name and path, then a
 * sheet; rows with nothing to say are left out. `tab` is { number } when the
 * project is already open.
 */
export function ProjectDetails({ name, path, tab, className = '' }) {
  const settled = useSettled(path);
  const ready = settled === path ? path : null;
  const branch = useBranch(ready);
  const { entries, repo } = useWorklog(ready);
  const { plans } = usePlans(repo);

  const lastAt = ready && repo && entries
    ? entries.reduce((max, e) => (e.repo === repo && e.at > max ? e.at : max), 0)
    : 0;
  const plan = ready && plans?.find((p) => {
    if (p.shelved || p.split !== SPLIT_STATUS.DONE) return false;
    const { done, total } = planProgress(p);
    return done < total;
  });
  const progress = plan ? planProgress(plan) : null;

  const rows = [
    ['Branch', branch],
    ['Last turn', lastAt ? `${formatAgo(Date.now() - lastAt)} ago` : null],
    ['Open in', tab ? `tab ${tab.number}` : null],
    ['Plan', plan ? `${plan.title || 'untitled'} · ${progress.done} of ${progress.total}` : null],
  ].filter(([, value]) => value);

  if (!path) return <aside className={className} aria-hidden="true" />;
  return (
    <aside className={`flex min-w-0 flex-col gap-2 ${className}`} aria-label={`About ${name}`}>
      <span className="ins-name break-words text-[17px] leading-tight text-foreground">{name}</span>
      <span className="-mt-1 break-all text-[11px] text-muted-foreground">{tildePath(path)}</span>
      {rows.length > 0 && <DialogFacts facts={rows.map(([label, value]) => ({ label, value }))} />}
    </aside>
  );
}
