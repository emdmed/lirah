import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { Edit, File, Trash } from '@/components/icons';
import { Keycap } from '@/components/instrument/Keycap';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { Button } from '../../components/ui/button';
import { Scanner } from '../../components/instrument/Scanner';
import { useConfirm, useDialogStore } from '../dialogs/DialogProvider';
import { useToast } from '../toast';
import { RenameField } from '../tabs/RenameField';
import { EmptyLine } from '../plans/parts';
import { useRepoRoot } from '../plans/planRepoRoot';
import { artifactName, artifactsRel } from '../../lib/lirahPaths';
import { basename } from '../../utils/pathUtils';
import { artifactStat, deleteArtifact, fileSize, listArtifacts, readArtifactTitle, renameArtifact, savedDate } from './artifactFiles';

// The project's HTML artifacts (~/.lirah/artifacts/<repo>/), kept fresh by the ~/.lirah watcher.
export function useArtifacts(projectPath) {
  const { repoRoot } = useRepoRoot(projectPath);
  return { repoRoot, names: useRepoArtifacts(repoRoot) };
}

/** A repo's artifact names, or null while loading. */
export function useRepoArtifacts(repoRoot) {
  const [names, setNames] = useState(null);

  useEffect(() => {
    if (!repoRoot) return undefined;
    let cancelled = false;
    const load = () => listArtifacts(repoRoot).then((n) => !cancelled && setNames(n), () => !cancelled && setNames([]));
    load();
    const dir = `${artifactsRel(repoRoot)}/`;
    // `${rel}/` also matches the repo's folder itself, reported when it's new.
    const unlisten = listen('lirah-files-changed', (e) => { if (e.payload.some((rel) => `${rel}/`.startsWith(dir))) load(); });
    return () => {
      cancelled = true;
      unlisten.then((fn) => fn()).catch(() => {});
    };
  }, [repoRoot]);

  return names;
}

const CAPS = 'font-[family-name:var(--font-legend)] text-[10.5px] uppercase tracking-wider text-faint';
const HINTS = [['↵', 'view'], ['e', 'edit'], ['del', 'remove']];

// An artifact's papers: the card its row shows under the pointer. The page
// title is read when the card opens.
function ArtifactPapers({ repo, name, stat }) {
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (!stat) return undefined;
    let cancelled = false;
    readArtifactTitle(repo, name, stat.mtime).then((t) => !cancelled && setTitle(t), () => {});
    return () => { cancelled = true; };
  }, [repo, name, stat?.mtime]);

  return (
    <TooltipContent side="left" align="start" sideOffset={6} className="w-max max-w-[380px] px-3 py-2 text-left text-wrap">
      <div className="flex items-baseline justify-between gap-4">
        <span className="ins-name min-w-0 break-words text-[15px] leading-tight text-foreground">{name.replace(/\.html$/, '')}</span>
        <span className={`${CAPS} shrink-0 whitespace-nowrap`}>html{stat && ` · ${fileSize(stat.size)}`}</span>
      </div>
      {stat && (
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {title && `“${title}” · `}saved {savedDate(stat.mtime, true)}
        </div>
      )}
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {HINTS.map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1 whitespace-nowrap"><Keycap size="sm">{key}</Keycap>{label}</span>
        ))}
      </div>
    </TooltipContent>
  );
}

// The list of useArtifacts' artifacts; each opens in the artifact dialog, and
// renames (e, F2, double-click) or deletes (Del) in place.
export function ArtifactsPane({ projectPath, repoRoot, names }) {
  const dialogs = useDialogStore();
  const confirm = useConfirm();
  const toast = useToast();
  const [renaming, setRenaming] = useState(null);
  const [papers, setPapers] = useState(null); // the name whose card is open
  const [stats, setStats] = useState({}); // name -> { mtime, size }

  useEffect(() => {
    if (!repoRoot || !names) return undefined;
    let cancelled = false;
    Promise.all(names.map((n) => artifactStat(repoRoot, n).catch(() => null)))
      .then((all) => !cancelled && setStats(Object.fromEntries(names.map((n, i) => [n, all[i]]))));
    return () => { cancelled = true; };
  }, [repoRoot, names]);

  if (!projectPath) return <EmptyLine hint="open a project tab to see its artifacts">no project</EmptyLine>;
  if (!names) return <div className="flex justify-center py-4"><Scanner size="md" label="Loading artifacts" /></div>;
  if (names.length === 0) {
    return <EmptyLine hint="agents store HTML pages here with `lirah artifacts add <file.html>`">no artifacts in {basename(repoRoot || projectPath)}</EmptyLine>;
  }

  const rename = async (name, to) => {
    setRenaming(null);
    if (!to.trim() || artifactName(to) === name) return;
    try {
      await renameArtifact(repoRoot, name, to);
    } catch (e) {
      toast.error(`Rename failed: ${e?.message || e}`);
    }
  };
  const remove = async (name) => {
    const ok = await confirm({ title: `Delete ${name}?`, description: 'The page is removed from ~/.lirah/artifacts.', confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      await deleteArtifact(repoRoot, name);
    } catch (e) {
      toast.error(`Delete failed: ${e?.message || e}`);
    }
  };
  const hide = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100';

  return (
    <div className="flex flex-col">
      {names.map((name) => {
        const label = name.replace(/\.html$/, '');
        const stat = stats[name];
        const open = papers === name && renaming !== name;
        return (
          <div
            key={name}
            className="group flex items-center gap-2 px-3 py-1 text-[11px] hover:bg-sidebar-accent/40"
            title={`~/.lirah/${artifactsRel(repoRoot)}/${name}`}
          >
            <File size={12} className="shrink-0 text-muted-foreground" />
            {renaming === name ? (
              <RenameField initial={label} label="Artifact name" onCommit={(to) => rename(name, to)} onCancel={() => setRenaming(null)} />
            ) : (
              <Tooltip open={open} onOpenChange={(o) => setPapers((cur) => (o ? name : cur === name ? null : cur))}>
                {/* Pointer only, like the tab papers: tabbing through the list opens no cards. */}
                <TooltipTrigger asChild onFocus={(e) => e.preventDefault()}>
                  <button
                    type="button"
                    onClick={() => dialogs.open('artifact', { repo: repoRoot, name }, null)}
                    onDoubleClick={() => setRenaming(name)}
                    onKeyDown={(e) => {
                      if (e.key === 'F2' || e.key === 'e') { e.preventDefault(); setRenaming(name); }
                      if (e.key === 'Delete') { e.preventDefault(); remove(name); }
                    }}
                    className="ins-name min-w-0 flex-1 truncate text-left text-[14px] leading-tight text-foreground/90 hover:text-foreground cursor-pointer"
                  >
                    {label}
                  </button>
                </TooltipTrigger>
                {open && <ArtifactPapers repo={repoRoot} name={name} stat={stat} />}
              </Tooltip>
            )}
            {/* The saved date gives its place to the row's buttons under the pointer. */}
            <span className="grid shrink-0 items-center justify-items-end [&>*]:col-start-1 [&>*]:row-start-1">
              {stat && <span className="whitespace-nowrap text-[10.5px] tabular-nums text-faint group-hover:opacity-0 group-focus-within:opacity-0">{savedDate(stat.mtime)}</span>}
              <span className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="icon-panel" onClick={() => setRenaming(name)} aria-label={`Rename ${name}`} title="Rename (F2)" className={hide}>
                  <Edit />
                </Button>
                <Button variant="ghost" size="icon-panel" onClick={() => remove(name)} aria-label={`Delete ${name}`} title="Delete (Del)" className={hide}>
                  <Trash />
                </Button>
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
