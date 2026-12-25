//! Hardware-accelerated video wallpaper playback backed by dynamically loaded
//! LGPL-2.1 `libmpv` (`libmpv-2.dll` / `mpv-2.dll`) over native D3D11VA zero-copy.

pub mod error;
#[cfg_attr(not(windows), path = "mpv_unsupported.rs")]
pub mod mpv_ffi;
#[cfg(windows)]
pub mod player;
pub mod scaling;

pub use error::{Result, VideoError};
pub use mpv_ffi::MpvLibrary;
#[cfg(windows)]
pub use mpv_ffi::{
    MPV_END_FILE_REASON_EOF, MPV_END_FILE_REASON_ERROR, MPV_END_FILE_REASON_QUIT,
    MPV_END_FILE_REASON_REDIRECT, MPV_END_FILE_REASON_STOP, MpvEventEndFile, MpvEventKind,
    MpvHandle, candidate_mpv_dll_paths,
};
#[cfg(windows)]
pub use player::{
    MpvRenderBackend, VideoPlaybackStats, VideoPlayer, VideoPlayerConfig,
    VideoScalingQuality,
};
pub use scaling::{MpvScalingOptions, VideoScaleMode};

/// Returns the crate identifier for smoke testing the workspace layout.
#[must_use]
pub const fn crate_name() -> &'static str {
    "weewlywall-video"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn placeholder_smoke_test() {
        assert_eq!(crate_name(), "weewlywall-video");
    }
}
