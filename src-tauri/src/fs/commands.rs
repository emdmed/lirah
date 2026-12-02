#[tauri::command]
pub async fn check_command_exists(command: String) -> Result<bool, String> {
    crate::ipc::blocking("check_command_exists", move || {
        #[cfg(target_family = "unix")]
        let checker = "which";

        #[cfg(target_family = "windows")]
        let checker = "where";

        // Search the terminal's PATH, not the app's: a launcher-started app on Ubuntu lacks ~/.local/bin.
        let mut cmd = crate::util::hidden_command(checker);
        if let Some(path) = crate::util::terminal_path() {
            cmd.env("PATH", path);
        }
        let output = cmd
            .arg(&command)
            .output()
            .map_err(|e| format!("Failed to check command: {}", e))?;

        Ok(output.status.success())
    })
    .await
}

/// The kind of shell the terminal runs, so the frontend can quote for it.
#[tauri::command]
pub fn get_shell_kind() -> &'static str {
    crate::util::shell_kind()
}

#[tauri::command]
pub fn get_home_dir() -> Result<String, String> {
    crate::util::home_dir()
        .map(|p| crate::paths::to_app(&p))
        .ok_or_else(|| "Could not determine home directory".into())
}

/// Saves an image pasted into the prompt box and returns its path, for the
/// prompt to name. Under ~/.lirah, not /tmp: the sandbox gives the agent a private /tmp.
// shortcut: pasted images are never removed, prune old ones if the folder grows.
#[tauri::command]
pub async fn save_pasted_image(bytes: Vec<u8>, ext: String) -> Result<String, String> {
    crate::ipc::blocking("save_pasted_image", move || {
        // `ext` comes from the page and ends up in a path.
        if !["png", "jpeg", "gif", "webp"].contains(&ext.as_str()) {
            return Err(format!("Unsupported image type: {ext}"));
        }
        let dir = crate::util::lirah_dir().ok_or("Could not determine home directory")?.join("pastes");
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create {}: {e}", dir.display()))?;
        let ms = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis());
        let path = dir.join(format!("{ms}.{ext}"));
        std::fs::write(&path, &bytes).map_err(|e| format!("Failed to save image: {e}"))?;
        Ok(crate::paths::to_app(&path))
    })
    .await
}

#[tauri::command]
pub async fn set_file_executable(path: String) -> Result<(), String> {
    crate::ipc::blocking("set_file_executable", move || {
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let perms = std::fs::Permissions::from_mode(0o755);
            std::fs::set_permissions(&path, perms)
                .map_err(|e| format!("Failed to set executable: {}", e))
        }
        #[cfg(not(unix))]
        Ok(())
    })
    .await
}

#[tauri::command]
pub fn path_exists(path: String) -> bool {
    std::path::Path::new(&path).exists()
}

#[tauri::command]
pub async fn open_in_file_manager(path: String) -> Result<(), String> {
    crate::ipc::blocking("open_in_file_manager", move || {
        let p = crate::paths::canonical(std::path::Path::new(&path))
            .map_err(|e| format!("Cannot open {}: {}", path, e))?;
        if !p.is_dir() {
            return Err(format!("Not a folder: {}", p.display()));
        }
        tauri_plugin_opener::open_path(&p, None::<&str>)
            .map_err(|e| format!("Could not open file manager: {}", e))
    })
    .await
}
