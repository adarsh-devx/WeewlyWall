<div align="center">

# weewlywall

**A fast, lightweight, open-source live wallpaper engine for Windows.**

Run crisp video, animated GIF, image, HTML/Web, Live2D, and Wallpaper Engine Scene wallpapers right on your desktop — engineered to stay quiet on battery, light on memory, and sharp on every screen.

![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20(x64)-000000?style=flat-square)
![Version](https://img.shields.io/badge/version-1.0.0-ffffff?style=flat-square&labelColor=111111)
![Built with Rust](https://img.shields.io/badge/built%20with-Rust%202024-000000?style=flat-square)
![License](https://img.shields.io/badge/license-GPL--3.0--only-000000?style=flat-square)

</div>

---

## Why weewlywall?

Most live wallpaper tools either bloat your RAM in the background, drain laptop battery while you're working, or overwhelm you with cluttered interfaces. **weewlywall** is built around one idea:

> **Full visual quality when you see your desktop. Near-zero footprint when you don't.**

- **Ultra-low background RAM** — Closing the manager window to the system tray completely destroys the WebView2 UI session and trims the working set, leaving only the lightweight native tray host and your active wallpaper worker running.
- **Smooth on laptops & desktops alike** — Hardware-accelerated video decoding (`d3d11va`) via `libmpv` (`vo=gpu`) avoids `libplacebo` memory overhead and keeps CPU usage near idle.
- **Battery-aware adaptive FPS** — Runs at full configured framerate (e.g., **60 FPS**) when plugged in, automatically caps at **30 FPS** on battery power, and pauses on **Battery Saver**.
- **Clean, distraction-free UI** — Monochrome desktop-first design with instant auto-save settings, full-width wallpaper grid with hover titles, and a floating click-to-inspect popup.

---

## Key Features

### Multi-Format Wallpaper Engine
| Type | Support |
| --- | --- |
| **Video & GIF** | `.mp4`, `.mkv`, `.webm`, `.mov`, `.avi`, `.gif` via hardware-accelerated `libmpv` (`d3d11va`) |
| **Images** | `.png`, `.jpg`, `.jpeg`, `.webp`, `.bmp` |
| **Web / HTML** | Interactive `.html` / `.htm` wallpapers hosted via WebView2 |
| **Scene & Packages** | Wallpaper Engine `project.json` / `.pkg` scenes rendered with `wgpu` (DX12 / Vulkan) and QuickJS scripts |
| **Live2D** | Cubism `.model3.json` models |
| **Archives & Apps** | Drag-and-drop or import `.zip`, `.7z`, folders, and `.exe` wallpapers |

### Smart Power & Performance
- **Auto-pause rules** — Pause automatically on **fullscreen apps**, **maximized windows**, or **Battery Saver** (optional pause on battery power).
- **Adaptive framerate** — Full FPS on AC charging; automatic **30 FPS cap** on laptop battery.
- **Smooth minimize** — Minimizing hides the UI immediately and delays memory trimming so window animations never stutter.
- **Integrated GPU friendly** — Defaults to preferring your integrated GPU on laptops with a toggle for dedicated GPUs in Settings.
- **Tight video buffers** — Bounded `4MiB` demuxer cache, `2` decode threads, `rgba8` FBO, and `swapchain-depth=2` for minimal RAM without sacrificing playback sharpness.

### Desktop Integration
- **Multi-monitor control** — Choose **Per Display**, **Clone**, or **Span All** layouts from the Displays view, with independent scaling (`Cover`, `Contain`, `Stretch`, `Center`).
- **Color & tone tuning** — Per-wallpaper **Saturation**, **Hue**, **Brightness**, **Contrast**, and **Gamma** sliders right inside the wallpaper popup.
- **Audio controls** — Global mute, master volume, per-wallpaper audio toggle/volume, and automatic mute when other apps play audio.
- **Global hotkeys** — `Ctrl + Alt + P` (Pause/Resume), `Ctrl + Alt + M` (Mute/Unmute), `Ctrl + Alt + N` (Next Wallpaper).
- **Windows sync** — Optionally sync a still frame of your live wallpaper to your Windows desktop background and lock screen.
- **System tray & startup** — Minimize-to-tray on close and optional **Start with Windows** (starts minimized in tray).
- **Built-in discovery & updater** — Browse and download free live wallpapers in **Get Now**, and receive release updates from GitHub Releases with SHA-256 verification.

### Clean Interface
- Full-width responsive wallpaper grid for **laptops, FHD, QHD, and ultrawide PC monitors** (`960px+`).
- **Hover-only titles** keep thumbnails clean and uncluttered.
- **Click-to-open popup inspector** with favorite toggle, display selector, color & tone controls, alignment, and wallpaper properties.
- **Instant auto-save Settings** — No "Save & Apply" button required; every toggle, dropdown, and slider applies immediately.
- **Multi-language** — Built-in English (`en`), Türkçe (`tr`), and Simplified Chinese (`zh-CN`).

---

## Installation

Download the latest release from [GitHub Releases](https://github.com/adarsh-devx/weewlywall/releases):

- **Windows Setup (`.msi`)** — Recommended. Cleanly installs `weewlywall`, creates shortcuts, integrates with Add/Remove Programs, and supports in-app updates.
- **Portable (`.zip`)** — Extract anywhere and run `weewlywall.exe` directly with no installation required.

### System Requirements
- **OS:** Windows 10 (1903+) or Windows 11 (64-bit)
- **Runtime:** [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (pre-installed on Windows 11 and most Windows 10 systems)
- **GPU:** Direct3D 11-compatible graphics adapter (integrated or dedicated)

---

## Quick Start

1. Launch **weewlywall** (first-run setup lets you choose your quality preset, pause rules, and startup behavior).
2. Click **`+` (Import)** in the top bar — or drag and drop a video, image, archive, or wallpaper folder right onto the window.
3. Click any wallpaper tile to open its **preview & settings popup**, choose your display, adjust alignment/color/audio, and click **Apply** (or double-click any tile to apply immediately).
4. Close the window (`×`) to keep your live wallpaper running quietly in the system tray.

---

## Building from Source

### Prerequisites
- Rust stable toolchain for Windows MSVC: **`stable-x86_64-pc-windows-msvc`**
- Visual Studio Build Tools with C++ desktop workload
- *(Optional, for `.msi` installer)* [WiX Toolset](https://wixtoolset.org/) 5.x (`wix` CLI with `WixToolset.UI.wixext` and `WixToolset.Util.wixext`)

### Development Check / Build

```powershell
# Check UI & video crates
cargo +stable-x86_64-pc-windows-msvc check -p weewlywall-ui -p weewlywall-tools

# Run video backend unit tests
cargo +stable-x86_64-pc-windows-msvc test -p weewlywall-video
```

### Release Packaging (`.msi` + portable `.zip`)

The release script compiles both binaries, verifies the pinned SHA-256 hashes for LGPL `libmpv-2.dll`, stages `LICENSE` and `THIRD_PARTY_NOTICES.txt`, and builds both the `.msi` setup installer and portable `.zip`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-release.ps1 -Tag v1.0.0
```

Artifacts are written to `dist/`:
- `weewlywall-v1.0.0-win64-setup.msi`
- `weewlywall-v1.0.0-win64-portable.zip`
- `SHA256SUMS.txt`

---

## Architecture Overview

```text
weewlywall/
├── crates/
│   ├── ui/            # Desktop manager window, WebView2 host, tray, updater, IPC & supervisor
│   │   └── assets/    # Embedded HTML / CSS / JS UI + i18n catalogs (en, tr, zh-CN)
│   ├── tools/         # Background wallpaper worker (`weewlywall-tools.exe`)
│   ├── video/         # Hardware-accelerated `libmpv` D3D11 video player backend
│   ├── render/        # `wgpu` Scene & Live2D rendering pipeline
│   ├── scene/         # Project/config parsing, library scanner, settings persistence
│   ├── pkg/           # Wallpaper Engine `.pkg` / texture / DXT / LZ4 loader
│   ├── script/        # QuickJS scripting engine (`rquickjs`)
│   ├── web/           # HTML/Web wallpaper WebView2 host & shim
│   ├── audio/         # Audio playback (`rodio`) & WASAPI media/FFT support
│   └── desktop-host/  # Progman/WorkerW embedding, monitors, DPI, tray & pause logic
├── installer/         # WiX Toolset `.msi` installer definition & license RTF
├── scripts/           # Release build & packaging script
└── third_party/mpv/   # Pinned LGPL `libmpv-2.dll`
```

---

## Configuration & Logs

Settings are saved automatically whenever you change an option:

- **Settings file:** `%APPDATA%\weewlywall\settings.json`
- **WebView2 UI cache:** `%LOCALAPPDATA%\weewlywall\webview-ui`
- **Logs:** Accessible from **Settings → Library & System → Open Logs Folder**

---

## License, Trademark & Third-Party Notices

- **Source code:** **weewlywall** is free and open-source software licensed under the **GNU General Public License, Version 3 (`GPL-3.0-only`)**. See [LICENSE](LICENSE) for full details.
- **Trademark & Brand Policy:** The **weewlywall™** name, logo (`logo.png`, `tray.png`), and app icon (`weewly.ico`) are **not** covered by the GPL-3.0 license grant. If you fork, modify, or redistribute this software, you must remove or replace the **weewlywall** name, logos, and icons with your own unless you have written permission from the maintainer (`adarsh-devx`).
- **Third-party notices:** See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) for attribution and license information covering `libmpv-2.dll` (LGPL-2.1-or-later), Microsoft Edge WebView2, Rust crate dependencies, and trademarks.

<div align="center">
  <sub>Built for smooth, quiet, distraction-free Windows desktops.</sub>
</div>
