//! Desktop GUI application (`weewlywall-ui`) built on a native Win32 window + on-demand
//! WebView2 (`wry`), Wallpaper Engine–inspired library browser, dynamic `project.json`
//! property inspector, multi-monitor display map, system tray integration, and an
//! isolated background wallpaper worker supervisor.

pub mod app;
pub mod archive;
pub mod autostart;
pub mod hotkeys;
pub mod i18n;
pub mod instance;
pub mod ipc;
pub mod protocol;
pub mod sources;
pub mod static_wallpaper;
pub mod supervisor;
pub mod updater;
pub mod window;

/// Returns the per-user diagnostics log directory (`%LOCALAPPDATA%\weewlywall\logs`).
#[must_use]
pub fn logs_dir() -> std::path::PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("weewlywall").join("logs")
}

pub use app::{UiApp, UiAppConfig};
pub use supervisor::{SupervisorStatus, WallpaperSupervisor};

/// Returns the crate identifier for smoke testing the workspace layout.
#[must_use]
pub const fn crate_name() -> &'static str {
    "weewlywall-ui"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn placeholder_smoke_test() {
        assert_eq!(crate_name(), "weewlywall-ui");
    }
}
