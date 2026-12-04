use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use crate::fs::git::{common_git_dir, git_command};
use crate::fs::{read_current_branch, resolve_git_dir};
use crate::watch_registry::drain_debounced;
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

pub struct CommitWatcherState {
    /// One watcher per repo with its number of users (tabs on that repo), so
    /// stopping one tab's watcher does not stop it for the others.
    pub watchers: HashMap<PathBuf, (RecommendedWatcher, usize)>,
    pub last_hashes: HashMap<PathBuf, String>,
}

impl CommitWatcherState {
    pub fn new() -> Self {
        Self {
            watchers: HashMap::new(),
            last_hashes: HashMap::new(),
        }
    }
}

pub type CommitWatcherStore = Arc<Mutex<CommitWatcherState>>;

pub fn create_commit_watcher_store() -> CommitWatcherStore {
    Arc::new(Mutex::new(CommitWatcherState::new()))
}

/// How long the refs must stay still before HEAD is compared, and the longest
/// a run of commits can hold the report back.
const QUIET: Duration = Duration::from_millis(300);
const MAX_WAIT: Duration = Duration::from_secs(2);

fn git_out(repo_path: &Path, args: &[&str]) -> Option<String> {
    let out = git_command(repo_path).args(args).output().ok()?;
    out.status.success().then(|| String::from_utf8_lossy(&out.stdout).into_owned())
}

/// HEAD's commit, resolved by git so worktrees and packed refs work.
fn get_current_commit(repo_path: &Path) -> Option<String> {
    git_out(repo_path, &["rev-parse", "--verify", "-q", "HEAD"]).map(|s| s.trim().to_string())
}

/// Commits that came into HEAD between `old` and `new`, oldest first, so one
/// debounced report still names every commit of a quick run.
fn new_commits(repo_path: &Path, old: Option<&str>, new: &str) -> Vec<String> {
    let mut hashes: Vec<String> = old
        .and_then(|old| git_out(repo_path, &["rev-list", "--max-count=50", &format!("{old}..{new}")]))
        .map(|out| out.lines().map(str::to_string).collect())
        .unwrap_or_default();
    if hashes.is_empty() {
        hashes.push(new.to_string());
    }
    hashes.reverse();
    hashes
}

/// Compare HEAD with the last seen hash and report any change.
fn check_head(repo_path: &Path, store: &CommitWatcherStore, emit: &impl Fn(serde_json::Value)) {
    let Some(new_hash) = get_current_commit(repo_path) else { return };
    let old = {
        let mut st = store.lock().unwrap_or_else(|e| e.into_inner());
        match st.last_hashes.insert(repo_path.to_path_buf(), new_hash.clone()) {
            Some(old) if old == new_hash => return,
            old => old,
        }
    };
    emit(serde_json::json!({
        "branch": read_current_branch(repo_path).unwrap_or_default(),
        "commit_hash": new_hash,
        "commit_hashes": new_commits(repo_path, old.as_deref(), &new_hash),
        "repo_path": crate::paths::to_app(repo_path),
    }));
}

/// Watch a repo's refs and HEAD, calling `emit` with a commit-detected payload
/// once the refs settle after a change. Blocking: it runs git.
pub fn start_watcher(
    repo_path: PathBuf,
    store: CommitWatcherStore,
    emit: impl Fn(serde_json::Value) + Send + 'static,
) -> Result<(), String> {
    let git_dir = resolve_git_dir(&repo_path).ok_or("Not a git repository")?;

    // Already watched by another tab: just count the new user.
    if let Some((_, users)) = store
        .lock()
        .map_err(|e| e.to_string())?
        .watchers
        .get_mut(&repo_path)
    {
        *users += 1;
        return Ok(());
    }

    if let Some(hash) = get_current_commit(&repo_path) {
        store
            .lock()
            .map_err(|e| e.to_string())?
            .last_hashes
            .insert(repo_path.clone(), hash);
    }

    // Branch refs live in the common dir; a worktree's HEAD in its own git dir.
    let refs_dir = common_git_dir(&git_dir).join("refs").join("heads");
    if !refs_dir.exists() {
        std::fs::create_dir_all(&refs_dir).map_err(|e| e.to_string())?;
    }

    let (tx, rx) = mpsc::channel::<notify::Result<Event>>();
    let mut watcher =
        RecommendedWatcher::new(tx, Config::default()).map_err(|e| e.to_string())?;
    watcher
        .watch(&refs_dir, RecursiveMode::Recursive)
        .map_err(|e| e.to_string())?;
    watcher
        .watch(&git_dir.join("HEAD"), RecursiveMode::NonRecursive)
        .map_err(|e| e.to_string())?;

    let repo_path_clone = repo_path.clone();
    let store_clone = store.clone();
    // Ends when the watcher (the sender) is dropped.
    std::thread::spawn(move || {
        while let Ok(event) = rx.recv() {
            let Ok(event) = event else { continue };
            if !matches!(event.kind, EventKind::Modify(_) | EventKind::Create(_)) {
                continue;
            }
            drain_debounced(&rx, Instant::now(), QUIET, MAX_WAIT, |_| {});
            check_head(&repo_path_clone, &store_clone, &emit);
        }
    });

    let mut st = store.lock().map_err(|e| e.to_string())?;
    match st.watchers.get_mut(&repo_path) {
        // Another start won the race while this one was being set up.
        Some((_, users)) => *users += 1,
        None => {
            st.watchers.insert(repo_path, (watcher, 1));
        }
    }

    Ok(())
}

/// Drop one user of a repo's commit watcher; it stops with the last one.
pub fn stop_watcher(repo_path: &Path, store: &CommitWatcherStore) -> Result<(), String> {
    let mut st = store.lock().map_err(|e| e.to_string())?;
    let last_user = match st.watchers.get_mut(repo_path) {
        Some((_, users)) if *users > 1 => {
            *users -= 1;
            false
        }
        Some(_) => true,
        None => false,
    };
    if last_user {
        st.watchers.remove(repo_path);
        st.last_hashes.remove(repo_path);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::Command;

    fn git(dir: &Path, args: &[&str]) {
        let ok = Command::new("git")
            .args(["-c", "user.name=t", "-c", "user.email=t@t"])
            .args(args)
            .current_dir(dir)
            .status()
            .unwrap()
            .success();
        assert!(ok, "git {args:?}");
    }

    fn head(dir: &Path) -> String {
        get_current_commit(dir).unwrap()
    }

    #[test]
    fn reports_two_quick_commits_in_a_worktree() {
        let root = std::env::temp_dir().join(format!("lirah-commit-watch-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let main = root.join("main");
        std::fs::create_dir_all(&main).unwrap();
        git(&main, &["init", "-q", "-b", "main"]);
        git(&main, &["commit", "-q", "--allow-empty", "-m", "base"]);
        let wt = root.join("wt");
        git(&main, &["worktree", "add", "-q", "-b", "feat", wt.to_str().unwrap()]);

        let store = create_commit_watcher_store();
        let (tx, rx) = mpsc::channel();
        start_watcher(wt.clone(), store.clone(), move |p| tx.send(p).unwrap()).unwrap();

        git(&wt, &["commit", "-q", "--allow-empty", "-m", "one"]);
        let first = head(&wt);
        std::thread::sleep(Duration::from_millis(100));
        git(&wt, &["commit", "-q", "--allow-empty", "-m", "two"]);
        let second = head(&wt);

        let mut reported = Vec::new();
        while let Ok(p) = rx.recv_timeout(Duration::from_secs(3)) {
            assert_eq!(p["branch"], "feat");
            for h in p["commit_hashes"].as_array().unwrap() {
                reported.push(h.as_str().unwrap().to_string());
            }
            if reported.contains(&second) {
                break;
            }
        }
        stop_watcher(&wt, &store).unwrap();
        let _ = std::fs::remove_dir_all(&root);
        assert_eq!(reported, vec![first, second]);
    }
}
