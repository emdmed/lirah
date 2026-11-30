import { invoke } from '@tauri-apps/api/core';
import { remove, writeText } from '../../lib/fileStore';
import { artifactName, artifactsRel } from '../../lib/lirahPaths';

// A repo's HTML artifacts in ~/.lirah/artifacts/<repo>/. The CLI's file-only
// fallbacks (src-tauri/src/lirah_cli.js) do the same on disk; keep them in step.

/** The artifacts stored for a repo, sorted by name. */
export const listArtifacts = (repo) => invoke('store_list', { rel: artifactsRel(repo) })
  .then((names) => names.filter((n) => n.endsWith('.html')));

/** An artifact's `{mtime, size}` (ms since the epoch, bytes), or null if it is gone. */
export const artifactStat = (repo, name) => invoke('store_stat', { rel: `${artifactsRel(repo)}/${name}` });

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };

/** The page's `<title>` from the first 8 KB of `html`, or '' if it has none. */
export function artifactTitle(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html ?? '').slice(0, 8192));
  return m ? m[1].replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ENTITIES[e]).replace(/\s+/g, ' ').trim() : '';
}

/** A save time as "Nov 14", or "Nov 14, 23:35" with `time`. */
export const savedDate = (mtime, time = false) => new Date(mtime).toLocaleString('en', {
  month: 'short', day: 'numeric', ...(time && { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
});

/** A file size as "512 B", "19 KB" or "1.4 MB". */
export const fileSize = (bytes) => (bytes < 1024 ? `${bytes} B`
  : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const titles = new Map(); // `${repo}/${name}@${mtime}` -> title

/** An artifact's page title ('' if none), read once per name and save time. */
export async function readArtifactTitle(repo, name, mtime) {
  const key = `${repo}/${name}@${mtime}`;
  if (!titles.has(key)) {
    // shortcut: reads the whole file to parse 8 KB of it, add a ranged store read if artifacts get large
    titles.set(key, artifactTitle(await invoke('store_read_text', { rel: `${artifactsRel(repo)}/${name}` })));
  }
  return titles.get(key);
}

/** An artifact's absolute path, e.g. to attach it as context. */
export const artifactPath = async (repo, name) => `${await invoke('get_home_dir')}/.lirah/${artifactsRel(repo)}/${name}`;

/** Store `html` as `name` (made safe, .html added); resolves with the stored name and its absolute path. */
export async function saveArtifact(repo, name, html) {
  const safe = artifactName(name);
  return { name: safe, path: await writeText(`${artifactsRel(repo)}/${safe}`, html) };
}

async function existing(repo, name) {
  const safe = artifactName(name ?? '');
  if (!(await listArtifacts(repo)).includes(safe)) throw new Error(`no artifact "${name}" (see \`lirah artifacts\`)`);
  return safe;
}

/** Rename an artifact; refuses to overwrite another one. Resolves with the new name. */
export async function renameArtifact(repo, from, to) {
  const old = await existing(repo, from);
  const next = artifactName(to);
  if (next === old) return next;
  if ((await listArtifacts(repo)).includes(next)) throw new Error(`an artifact named "${next}" already exists`);
  const html = await invoke('store_read_text', { rel: `${artifactsRel(repo)}/${old}` });
  await writeText(`${artifactsRel(repo)}/${next}`, html ?? '');
  await remove(`${artifactsRel(repo)}/${old}`);
  return next;
}

/** Delete an artifact. Resolves with its name. */
export async function deleteArtifact(repo, name) {
  const safe = await existing(repo, name);
  await remove(`${artifactsRel(repo)}/${safe}`);
  return safe;
}
