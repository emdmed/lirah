use crate::claude::types::{SubagentInfo, SubagentStatus};
use crate::watch_registry::{drain_debounced, Acquired, WatchRegistry};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::BufRead;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

/// Encode a project path for the Claude directory structure
/// So /home/enrique/projects/nevo-terminal becomes -home-enrique-projects-nevo-terminal
fn encode_project_path(path: &str) -> String {
    super::tokens::claude_project_dir_name(path)
}

/// Store for the subagent filesystem watchers, ref-counted per project path.
pub struct SubagentWatcherStore {
    registry: WatchRegistry<String, SubagentWatcherHandle>,
}

struct SubagentWatcherHandle {
    // Dropping the sender stops the debounce thread, which owns the watcher.
    _stop_tx: std::sync::mpsc::Sender<()>,
}

impl SubagentWatcherStore {
    pub fn new() -> Self {
        Self {
            registry: WatchRegistry::new(),
        }
    }
}

/// A subagent whose transcript was written this recently is still running.
const SUBAGENT_RUNNING_WINDOW: Duration = Duration::from_secs(30);

/// The fields of a transcript line that the subagent list needs. Everything
/// else (tool inputs, results, thinking) is skipped by serde without being
/// materialized.
#[derive(Deserialize)]
struct TranscriptLine {
    #[serde(rename = "agentId")]
    agent_id: Option<String>,
    // Both spellings can appear on one line, so they are separate fields
    // rather than an alias (an alias rejects the line as a duplicate field).
    #[serde(rename = "agent_id")]
    agent_id_snake: Option<String>,
    slug: Option<String>,
    timestamp: Option<String>,
    message: Option<TranscriptMessage>,
}

#[derive(Deserialize)]
struct TranscriptMessage {
    content: Option<TranscriptContent>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum TranscriptContent {
    Text(String),
    Blocks(Vec<TranscriptBlock>),
    Other(serde::de::IgnoredAny),
}

#[derive(Deserialize)]
struct TranscriptBlock {
    #[serde(rename = "type")]
    kind: Option<String>,
    name: Option<String>,
    text: Option<String>,
}

/// Parse state of one `agent-*.jsonl`, kept between calls so a growing
/// transcript is only read from where the previous call stopped.
#[derive(Default)]
struct CachedSubagent {
    /// File length and mtime when last read; both unchanged means nothing to do.
    file_len: u64,
    mtime: Option<SystemTime>,
    /// Bytes of complete lines merged so far (a trailing partial line is not).
    consumed: u64,
    /// The first line was not a JSON object; the file is not listed.
    invalid: bool,
    has_header: bool,
    agent_id: String,
    slug: String,
    description: String,
    started_at: String,
    message_count: u32,
    last_tool: Option<String>,
    last_activity: String,
}

/// Per-file subagent parse cache. Pruned to the files seen by the latest scan
/// of each project, so it is bounded by the transcripts currently listed.
static SUBAGENT_CACHE: Mutex<Option<HashMap<PathBuf, CachedSubagent>>> = Mutex::new(None);

fn first_text(content: &TranscriptContent) -> Option<&str> {
    match content {
        TranscriptContent::Text(s) => Some(s),
        TranscriptContent::Blocks(blocks) => blocks.iter().find_map(|b| b.text.as_deref()),
        TranscriptContent::Other(_) => None,
    }
}

/// Merge complete lines from `reader` into `state`; returns the bytes consumed.
fn merge_subagent_lines<R: BufRead>(reader: &mut R, state: &mut CachedSubagent) -> u64 {
    let mut consumed = 0u64;
    let mut line: Vec<u8> = Vec::new();
    loop {
        line.clear();
        let n = match reader.read_until(b'\n', &mut line) {
            Ok(0) | Err(_) => break,
            Ok(n) => n,
        };
        // A final line without its newline is still being written.
        if line.last() != Some(&b'\n') {
            break;
        }
        consumed += n as u64;
        let content = line[..line.len() - 1].trim_ascii();
        if content.is_empty() {
            continue;
        }
        let parsed = serde_json::from_slice::<TranscriptLine>(content).ok();

        if !state.has_header {
            let Some(first) = parsed else {
                state.invalid = true;
                break;
            };
            state.has_header = true;
            state.agent_id = first.agent_id.or(first.agent_id_snake).unwrap_or_default();
            state.slug = first.slug.unwrap_or_default();
            state.started_at = first.timestamp.unwrap_or_default();
            state.last_activity = state.started_at.clone();
            state.description = first
                .message
                .as_ref()
                .and_then(|m| m.content.as_ref())
                .and_then(first_text)
                .map(|s| s.chars().take(500).collect())
                .unwrap_or_default();
            state.message_count = 1;
            continue;
        }

        state.message_count += 1;
        let Some(parsed) = parsed else { continue };
        if let Some(ts) = parsed.timestamp {
            state.last_activity = ts;
        }
        if let Some(TranscriptContent::Blocks(blocks)) = parsed.message.and_then(|m| m.content) {
            for block in blocks {
                if block.kind.as_deref() == Some("tool_use") {
                    if let Some(name) = block.name {
                        state.last_tool = Some(name);
                    }
                }
            }
        }
    }
    consumed
}

/// Bring the cached parse of one transcript up to date and describe it.
fn load_subagent(
    path: &Path,
    file_len: u64,
    mtime: Option<SystemTime>,
    now: SystemTime,
) -> Option<SubagentInfo> {
    // Take the entry out (no clone) and put it back when done.
    let cached = {
        let mut guard = SUBAGENT_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        guard.get_or_insert_with(HashMap::new).remove(path)
    };
    let mut state = match cached {
        Some(c) if c.file_len == file_len && c.mtime == mtime => c,
        // Appended to: resume after the last complete line.
        Some(c) if file_len > c.file_len && !c.invalid => c,
        // New, truncated or rewritten: start over.
        _ => CachedSubagent::default(),
    };

    if state.file_len != file_len || state.mtime != mtime || state.consumed == 0 {
        if let Ok(mut reader) = super::transcript::open_at(path, state.consumed) {
            let consumed = merge_subagent_lines(&mut reader, &mut state);
            state.consumed += consumed;
        }
        state.file_len = file_len;
        state.mtime = mtime;
    }

    let info = (state.has_header && !state.invalid).then(|| {
        let age = mtime
            .and_then(|m| now.duration_since(m).ok())
            .unwrap_or_default();
        SubagentInfo {
            agent_id: state.agent_id.clone(),
            slug: state.slug.clone(),
            status: if age < SUBAGENT_RUNNING_WINDOW {
                SubagentStatus::Running
            } else {
                SubagentStatus::Completed
            },
            description: state.description.clone(),
            last_tool: state.last_tool.clone(),
            message_count: state.message_count,
            started_at: state.started_at.clone(),
            last_activity: state.last_activity.clone(),
        }
    });

    let mut guard = SUBAGENT_CACHE.lock().unwrap_or_else(|e| e.into_inner());
    guard
        .get_or_insert_with(HashMap::new)
        .insert(path.to_path_buf(), state);
    info
}

fn project_subagents_blocking(
    project_path: &str,
    since_ms: Option<u64>,
) -> Result<Vec<SubagentInfo>, String> {
    let encoded_path = encode_project_path(project_path);
    let claude_dir = crate::util::claude_dir().ok_or("Could not get home directory")?;

    let project_dir = claude_dir.join("projects").join(&encoded_path);
    if !project_dir.exists() {
        return Ok(Vec::new());
    }

    let now = SystemTime::now();
    // Transcripts untouched since before the caller's cutoff are neither
    // running nor recent, and the frontend would drop them; skip them unread.
    let cutoff = since_ms.map(|ms| {
        let since = UNIX_EPOCH + Duration::from_millis(ms);
        let running_floor = now.checked_sub(SUBAGENT_RUNNING_WINDOW).unwrap_or(UNIX_EPOCH);
        since.min(running_floor)
    });

    let mut seen: HashSet<PathBuf> = HashSet::new();
    let mut all_subagents = Vec::new();

    // Scan all session directories for subagents
    let sessions = fs::read_dir(&project_dir).map_err(|e| e.to_string())?;
    for session in sessions.flatten() {
        let Ok(transcripts) = fs::read_dir(session.path().join("subagents")) else {
            continue;
        };
        for transcript in transcripts.flatten() {
            let path = transcript.path();
            let is_transcript = path
                .file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with("agent-") && n.ends_with(".jsonl"));
            if !is_transcript {
                continue;
            }
            let Ok(meta) = transcript.metadata() else { continue };
            let mtime = meta.modified().ok();
            if let (Some(cutoff), Some(mtime)) = (cutoff, mtime) {
                if mtime < cutoff {
                    continue;
                }
            }
            if let Some(info) = load_subagent(&path, meta.len(), mtime, now) {
                all_subagents.push(info);
            }
            seen.insert(path);
        }
    }

    // Forget transcripts of this project that this scan did not use.
    if let Some(cache) = SUBAGENT_CACHE
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_mut()
    {
        cache.retain(|path, _| !path.starts_with(&project_dir) || seen.contains(path));
    }

    // Sort by started_at descending (most recent first)
    all_subagents.sort_by(|a, b| b.started_at.cmp(&a.started_at));

    Ok(all_subagents)
}

/// Get all subagents across all sessions for a project.
///
/// Transcripts are parsed incrementally: an unchanged file costs one stat, a
/// growing one only its new lines. With `since_ms` (unix ms), transcripts last
/// written before it, and not within the running window, are skipped.
#[tauri::command]
pub async fn get_project_subagents(
    project_path: String,
    since_ms: Option<u64>,
) -> Result<Vec<SubagentInfo>, String> {
    crate::ipc::blocking("get_project_subagents", move || {
        project_subagents_blocking(&project_path, since_ms)
    })
    .await
}

fn build_subagent_watcher(
    project_path: String,
    app_handle: tauri::AppHandle,
) -> Result<SubagentWatcherHandle, String> {
    use notify::{RecommendedWatcher, RecursiveMode, Watcher};
    use std::sync::mpsc;
    use tauri::Emitter;

    let encoded_path = encode_project_path(&project_path);
    let claude_dir = crate::util::claude_dir().ok_or("Could not get home directory")?;

    let project_dir = claude_dir.join("projects").join(&encoded_path);
    if !project_dir.exists() {
        return Err("Project directory not found".to_string());
    }

    let (stop_tx, stop_rx) = mpsc::channel::<()>();
    let (event_tx, event_rx) = mpsc::channel::<()>();

    let mut watcher: RecommendedWatcher =
        notify::recommended_watcher(move |res: Result<notify::Event, notify::Error>| {
            if let Ok(event) = res {
                // Only emit for subagent file changes
                let is_subagent = event
                    .paths
                    .iter()
                    .any(|p| crate::paths::to_app(p).contains("/subagents/"));
                if is_subagent {
                    let _ = event_tx.send(());
                }
            }
        })
        .map_err(|e| format!("Failed to create watcher: {}", e))?;

    // Watch the entire project dir recursively to catch new session dirs + subagent files
    watcher
        .watch(&project_dir, RecursiveMode::Recursive)
        .map_err(|e| format!("Failed to watch project dir: {}", e))?;

    // Debounce thread — emits project_path so frontend knows which path changed
    std::thread::spawn(move || {
        let _watcher = watcher; // keep alive
        let quiet = Duration::from_millis(500);
        let max_wait = Duration::from_secs(2);

        loop {
            match stop_rx.try_recv() {
                Ok(()) | Err(mpsc::TryRecvError::Disconnected) => break,
                Err(mpsc::TryRecvError::Empty) => {}
            }

            match event_rx.recv_timeout(Duration::from_millis(200)) {
                Ok(()) => {
                    drain_debounced(&event_rx, Instant::now(), quiet, max_wait, |_| {});
                    let _ = app_handle.emit("subagents-changed", &project_path);
                }
                Err(mpsc::RecvTimeoutError::Timeout) => continue,
                Err(mpsc::RecvTimeoutError::Disconnected) => break,
            }
        }
    });

    Ok(SubagentWatcherHandle { _stop_tx: stop_tx })
}

/// Start watching a project's subagent directories for changes. Ref-counted:
/// each call must be paired with `stop_project_subagents_watcher`.
#[tauri::command]
pub async fn watch_project_subagents(
    project_path: String,
    app_handle: tauri::AppHandle,
    store: tauri::State<'_, Arc<SubagentWatcherStore>>,
) -> Result<(), String> {
    let store = store.inner().clone();
    let Acquired::New(generation) = store.registry.acquire(&project_path) else {
        return Ok(());
    };
    let key = project_path.clone();
    let built = crate::ipc::blocking("watch_project_subagents", move || {
        build_subagent_watcher(project_path, app_handle)
    })
    .await;
    match built {
        Ok(handle) => {
            store.registry.attach(&key, generation, handle);
            Ok(())
        }
        Err(e) => {
            store.registry.abandon(&key, generation);
            Err(e)
        }
    }
}

/// Release one user of a project's subagent watcher; it stops with the last.
#[tauri::command]
pub fn stop_project_subagents_watcher(
    project_path: String,
    store: tauri::State<std::sync::Arc<SubagentWatcherStore>>,
) -> Result<(), String> {
    store.registry.release(&project_path);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn subagent_lines_merge_incrementally() {
        let first = concat!(
            r#"{"agentId":"a1","slug":"explore","timestamp":"T0","message":{"role":"user","content":"Find the bug"}}"#, "\n",
            r#"{"timestamp":"T1","message":{"content":[{"type":"tool_use","name":"Grep","input":{"q":1}}]}}"#, "\n",
            r#"{"timestamp":"T2","message":{"con"#,
        );
        let mut state = CachedSubagent::default();
        let consumed = merge_subagent_lines(&mut Cursor::new(first.as_bytes()), &mut state);
        assert_eq!(state.agent_id, "a1");
        assert_eq!(state.description, "Find the bug");
        assert_eq!(state.message_count, 2);
        assert_eq!(state.last_tool.as_deref(), Some("Grep"));
        assert_eq!(state.last_activity, "T1");

        // The partial line was left for the next call.
        let rest = concat!(
            r#"{"timestamp":"T2","message":{"content":[{"type":"text","text":"ok"},{"type":"tool_use","name":"Read"}]}}"#, "\n",
        );
        state.consumed = consumed;
        merge_subagent_lines(&mut Cursor::new(rest.as_bytes()), &mut state);
        assert_eq!(state.message_count, 3);
        assert_eq!(state.last_tool.as_deref(), Some("Read"));
        assert_eq!(state.last_activity, "T2");
    }

    #[test]
    fn description_from_text_block_and_snake_case_id() {
        let jsonl = concat!(
            r#"{"agent_id":"b2","agentId":"b2","message":{"content":[{"type":"text","text":"Plan it"}]}}"#, "\n",
        );
        let mut state = CachedSubagent::default();
        merge_subagent_lines(&mut Cursor::new(jsonl.as_bytes()), &mut state);
        assert_eq!(state.agent_id, "b2");
        assert_eq!(state.description, "Plan it");
    }

    #[test]
    fn invalid_first_line_hides_transcript() {
        let mut state = CachedSubagent::default();
        merge_subagent_lines(&mut Cursor::new(b"not json\n{}\n".as_slice()), &mut state);
        assert!(state.invalid);
        assert!(!state.has_header);
    }
}
