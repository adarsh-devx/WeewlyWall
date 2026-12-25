//! Keyless, legal, free external wallpaper source clients powered by native Windows `WinHttp`:
//!
//! **MotionBGs** (`motionbgs.com`) — free 4K animated live wallpapers (MP4), scraped from HTML.
//!
//! Downloads are stored cleanly under `%LOCALAPPDATA%\weewlywall\downloads\<source>-<id>\` with a
//! valid `project.json` + `preview.jpg` so they behave identically to installed wallpapers.
//! Scraped sources are for personal use only: respect each site's terms and do not redistribute.

use std::collections::BTreeSet;
use std::ffi::c_void;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use std::time::Instant;

use serde::{Deserialize, Serialize};
use windows::Win32::Networking::WinHttp::{
    WINHTTP_ACCESS_TYPE, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_ACCESS_TYPE_NO_PROXY,
    WINHTTP_FLAG_SECURE, WINHTTP_OPTION_REDIRECT_POLICY, WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS,
    WINHTTP_OPTION_REDIRECT_POLICY_NEVER, WINHTTP_QUERY_CONTENT_LENGTH, WINHTTP_QUERY_FLAG_NUMBER,
    WINHTTP_QUERY_STATUS_CODE, WinHttpAddRequestHeaders, WinHttpCloseHandle, WinHttpConnect,
    WinHttpOpen, WinHttpOpenRequest, WinHttpQueryDataAvailable, WinHttpQueryHeaders,
    WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest, WinHttpSetOption,
    WinHttpSetTimeouts,
};
use windows::core::PCWSTR;

const USER_AGENT: &str = concat!(
    "weewlywall/",
    env!("CARGO_PKG_VERSION"),
    " (https://github.com/adarsh-devx/weewlywall)"
);
const MAX_JSON_BYTES: usize = 8 * 1024 * 1024;
const MAX_WALLPAPER_DOWNLOAD_BYTES: usize = 150 * 1024 * 1024;

/// Query parameters for browsing a keyless external wallpaper provider.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalSourceQuery {
    /// Provider slug: `"motionbgs"`.
    pub source: String,
    /// Optional search keyword.
    #[serde(default)]
    pub search: String,
    /// Optional sort mode (reserved for future providers).
    #[serde(default)]
    pub sort: String,
    /// Optional minimum resolution filter (e.g. `"1920x1080"`, `"2560x1440"`, `"3840x2160"`).
    #[serde(default)]
    pub resolution: String,
    /// When `true`, hides the Anime category.
    #[serde(default)]
    pub hide_anime: bool,
    /// 1-based page number.
    #[serde(default = "default_page")]
    pub page: u32,
}

fn default_page() -> u32 {
    1
}

/// One wallpaper entry returned by an external free provider.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalWallpaperItem {
    /// Stable provider-scoped ID (e.g. `"wh-9dp318"`, `"mb-42"`).
    pub id: String,
    /// Provider slug (`"motionbgs"`).
    pub source: String,
    /// Display title.
    pub title: String,
    /// Human-readable description or metadata summary.
    pub description: String,
    /// Thumbnail preview URL.
    pub preview_url: String,
    /// Direct download URL (or MotionBGs page URL resolved on download).
    pub download_url: String,
    /// Canonical attribution/source page URL.
    pub source_url: String,
    /// Creator / agency credit.
    pub author: String,
    /// Content license label (e.g. `"Personal Use (MotionBGs)"`).
    pub license: String,
    /// `"Video"` or `"Image"`.
    pub wallpaper_type: String,
    /// Resolution string (e.g. `"3840 x 2160"`), if reported.
    pub resolution: Option<String>,
    /// File size in bytes when known (`0` if unknown).
    pub file_size_bytes: u64,
    /// Display tags.
    pub tags: Vec<String>,
    /// `true` if already downloaded into the local library.
    pub installed: bool,
}

/// Live chunked download progress event pushed to `weewlywall-ui` while fetching an external wallpaper.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalDownloadProgress {
    /// External wallpaper item ID (e.g. `"wh-21j38m"`).
    pub id: String,
    /// Stage identifier: `"connecting"`, `"downloading"`, or `"saving"`.
    pub stage: String,
    /// Completion percentage (`0..=100`).
    pub percent: u8,
    /// Bytes downloaded so far.
    pub downloaded_bytes: u64,
    /// Expected total bytes when reported by `Content-Length` (`0` if unknown).
    pub total_bytes: u64,
    /// Human-readable status text.
    pub message: String,
}

/// Page response pushed back to `weewlywall-ui` after a background fetch.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalSourcePageResult {
    /// Provider slug (`"motionbgs"`).
    pub source: String,
    /// Current 1-based page.
    pub page: u32,
    /// Estimated total pages.
    pub total_pages: u32,
    /// Total matching items (if reported).
    pub total_count: u64,
    /// Items on this page.
    pub items: Vec<ExternalWallpaperItem>,
    /// Optional error message if the request failed.
    pub error: Option<String>,
}

/// Base directory storing wallpapers downloaded from free keyless external sources.
#[must_use]
pub fn external_downloads_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("weewlywall").join("downloads")
}

/// Fetches one page from the requested external free wallpaper provider.
#[must_use]
pub fn fetch_external_source_page(
    query: &ExternalSourceQuery,
    installed_ids: &BTreeSet<String>,
) -> ExternalSourcePageResult {
    let page = query.page.max(1);
    let source = query.source.trim().to_ascii_lowercase();
    let res = match source.as_str() {
        "motionbgs" => fetch_motionbgs_page(query, installed_ids),
        other => Err(format!("Unsupported external source `{other}`")),
    };

    match res {
        Ok(ok) => ok,
        Err(err) => ExternalSourcePageResult {
            source,
            page,
            total_pages: 1,
            total_count: 0,
            items: Vec::new(),
            error: Some(err),
        },
    }
}

/// Downloads an external free wallpaper into `%LOCALAPPDATA%\weewlywall\downloads\<slug>\`,
/// generating a valid `project.json` + local `preview.jpg`, and returns the installed folder path.
pub fn download_external_wallpaper(item: &ExternalWallpaperItem) -> Result<PathBuf, String> {
    download_external_wallpaper_with_progress(item, |_| {})
}

/// Same as [`download_external_wallpaper`], streaming live byte-level progress callbacks for UI animation.
pub fn download_external_wallpaper_with_progress<F>(
    item: &ExternalWallpaperItem,
    mut on_progress: F,
) -> Result<PathBuf, String>
where
    F: FnMut(ExternalDownloadProgress),
{
    let slug = sanitize_folder_slug(&item.id);
    if slug.is_empty() {
        return Err("Invalid external wallpaper identifier".to_string());
    }
    let dir = external_downloads_dir().join(&slug);
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create download folder `{}`: {e}", dir.display()))?;

    on_progress(ExternalDownloadProgress {
        id: item.id.clone(),
        stage: "connecting".to_string(),
        percent: 0,
        downloaded_bytes: 0,
        total_bytes: item.file_size_bytes,
        message: match item.source.as_str() {
            "motionbgs" => "Resolving MotionBGs 4K video stream…".to_string(),
            _ => "Connecting to media server…".to_string(),
        },
    });

    let media_url = match item.source.as_str() {
        "motionbgs" => resolve_motionbgs_mp4_url(&item.download_url)?,
        _ => item.download_url.clone(),
    };

    validate_allowed_download_url(&media_url)?;
    let ext = infer_media_extension(&media_url, &item.wallpaper_type);
    let media_filename = format!("wallpaper.{ext}");
    let media_path = dir.join(&media_filename);

    if !media_path.is_file() {
        let tmp_path = dir.join(format!("{media_filename}.tmp"));
        let item_id = item.id.clone();
        let fallback_total = item.file_size_bytes;
        let mut last_emit = Instant::now();
        let mut last_pct: u8 = 255;
        download_url_to_file_with_progress(
            &media_url,
            &tmp_path,
            MAX_WALLPAPER_DOWNLOAD_BYTES,
            |downloaded, header_total| {
                let total = if header_total > 0 {
                    header_total
                } else {
                    fallback_total
                };
                let pct = downloaded
                    .saturating_mul(100)
                    .checked_div(total)
                    .map_or(0, |p| p.min(99) as u8);
                if last_pct == 255
                    || pct >= last_pct.saturating_add(2)
                    || last_emit.elapsed().as_millis() >= 60
                {
                    last_pct = pct;
                    last_emit = Instant::now();
                    on_progress(ExternalDownloadProgress {
                        id: item_id.clone(),
                        stage: "downloading".to_string(),
                        percent: pct,
                        downloaded_bytes: downloaded,
                        total_bytes: total,
                        message: "Downloading wallpaper…".to_string(),
                    });
                }
            },
        )?;
        if media_path.exists() {
            let _ = fs::remove_file(&media_path);
        }
        fs::rename(&tmp_path, &media_path).map_err(|e| format!("Failed to save download: {e}"))?;
    }

    on_progress(ExternalDownloadProgress {
        id: item.id.clone(),
        stage: "saving".to_string(),
        percent: 100,
        downloaded_bytes: item.file_size_bytes,
        total_bytes: item.file_size_bytes,
        message: "Finalizing & launching wallpaper…".to_string(),
    });

    // Save a local preview image so the Installed grid renders offline and instantaneously.
    let preview_name = if !item.preview_url.is_empty()
        && validate_allowed_download_url(&item.preview_url).is_ok()
    {
        let p_ext = infer_image_extension(&item.preview_url);
        let p_name = format!("preview.{p_ext}");
        let p_path = dir.join(&p_name);
        if !p_path.is_file() {
            let tmp = dir.join(format!("{p_name}.tmp"));
            if download_url_to_file(&item.preview_url, &tmp, 16 * 1024 * 1024).is_ok() {
                let _ = fs::rename(&tmp, &p_path);
            } else {
                let _ = fs::remove_file(&tmp);
            }
        }
        if p_path.is_file() {
            Some(p_name)
        } else if item.wallpaper_type.eq_ignore_ascii_case("Image") {
            Some(media_filename.clone())
        } else {
            None
        }
    } else if item.wallpaper_type.eq_ignore_ascii_case("Image") {
        Some(media_filename.clone())
    } else {
        None
    };

    let mut desc_parts = Vec::new();
    if !item.description.trim().is_empty() {
        desc_parts.push(item.description.trim().to_string());
    }
    if !item.author.trim().is_empty() {
        desc_parts.push(format!("Credit: {}", item.author.trim()));
    }
    if !item.license.trim().is_empty() {
        desc_parts.push(format!("License: {}", item.license.trim()));
    }
    if !item.source_url.trim().is_empty() {
        desc_parts.push(format!("Source: {}", item.source_url.trim()));
    }

    let project_json = serde_json::json!({
        "title": item.title,
        "type": "video",
        "file": media_filename,
        "preview": preview_name,
        "description": desc_parts.join(" · "),
        "contentrating": "Everyone",
        "tags": item.tags,
        "workshopid": item.id,
    });
    let pretty = serde_json::to_string_pretty(&project_json)
        .map_err(|e| format!("Failed to encode project.json: {e}"))?;
    fs::write(dir.join("project.json"), pretty)
        .map_err(|e| format!("Failed to write project.json: {e}"))?;

    Ok(dir)
}

// ── Provider 2: MotionBGs (HTML scrape, free MP4 live wallpapers) ──

const MOTIONBGS_HOST: &str = "motionbgs.com";
const MOTIONBGS_BASE: &str = "https://motionbgs.com";

fn fetch_motionbgs_page(
    query: &ExternalSourceQuery,
    installed_ids: &BTreeSet<String>,
) -> Result<ExternalSourcePageResult, String> {
    let page = query.page.max(1);
    let search = query.search.trim();
    let first_path = if search.is_empty() {
        "/".to_string()
    } else {
        format!("/search?q={}", url_encode_component(search))
    };
    let mut html = String::from_utf8_lossy(&http_get_bytes(
        MOTIONBGS_HOST,
        &first_path,
        MAX_JSON_BYTES,
    )?)
    .into_owned();
    let base = pagination_base(&html);
    let mut total_pages = base
        .as_deref()
        .map(|b| pagination_max_page(&html, b))
        .unwrap_or(1);
    if page > 1 {
        let Some(base) = base else {
            return Ok(empty_external_page("motionbgs", page));
        };
        let path = format!("{base}{page}/");
        html = String::from_utf8_lossy(&http_get_bytes(MOTIONBGS_HOST, &path, MAX_JSON_BYTES)?)
            .into_owned();
        total_pages = total_pages.max(pagination_max_page(&html, &base));
    }
    parse_motionbgs_html(&html, installed_ids, page, total_pages)
}

fn parse_motionbgs_html(
    html: &str,
    installed_ids: &BTreeSet<String>,
    page: u32,
    total_pages: u32,
) -> Result<ExternalSourcePageResult, String> {
    let mut items = Vec::new();
    let mut seen = BTreeSet::new();
    let mut cursor = 0;
    while let Some(rel) = html[cursor..].find("<a ") {
        let start = cursor + rel;
        let Some(end_rel) = html[start..].find("</a>") else {
            break;
        };
        let end = start + end_rel + "</a>".len();
        let block = &html[start..end];
        cursor = end;

        let Some(href) = html_attr(block, "href") else {
            continue;
        };
        if !href.starts_with('/') || !seen.insert(href.clone()) {
            continue;
        }
        let title = html_class_text(block, "ttl")
            .map(|raw| strip_html_basic(&raw))
            .unwrap_or_default();
        if title.is_empty() {
            continue;
        }
        let preview_url = html_attr(block, "src")
            .map(|src| absolute_https_url(MOTIONBGS_BASE, &src))
            .unwrap_or_default();
        let resolution = html_class_text(block, "frm")
            .map(|raw| strip_html_basic(&raw))
            .filter(|r| !r.is_empty());
        let source_url = format!("{MOTIONBGS_BASE}{href}");
        let id = format!(
            "mb-{}",
            numeric_id_after(&preview_url, "/media/")
                .unwrap_or_else(|| sanitize_folder_slug(href.trim_start_matches('/')))
        );
        let mut tags = vec!["MotionBGs".to_string(), "Live Wallpaper".to_string()];
        if let Some(res) = &resolution {
            tags.push(res.clone());
        }
        items.push(ExternalWallpaperItem {
            installed: installed_ids.contains(&id),
            id,
            source: "motionbgs".to_string(),
            title,
            description: "Free animated live wallpaper from MotionBGs.".to_string(),
            preview_url,
            download_url: source_url.clone(),
            source_url,
            author: "MotionBGs Community".to_string(),
            license: "Personal Use (MotionBGs)".to_string(),
            wallpaper_type: "Video".to_string(),
            resolution,
            file_size_bytes: 0,
            tags,
        });
    }

    Ok(ExternalSourcePageResult {
        source: "motionbgs".to_string(),
        page,
        total_pages,
        total_count: if total_pages > 1 {
            0
        } else {
            items.len() as u64
        },
        items,
        error: None,
    })
}

/// Resolves the direct 4K MP4 URL from a MotionBGs wallpaper page (`/dl/4k/<id>`).
fn resolve_motionbgs_mp4_url(page_url: &str) -> Result<String, String> {
    let (host, path) = split_https_url(page_url)?;
    if !host.eq_ignore_ascii_case(MOTIONBGS_HOST) && !host.eq_ignore_ascii_case("www.motionbgs.com")
    {
        return Err(format!("Untrusted MotionBGs page host `{host}`"));
    }
    let body = http_get_bytes(&host, &path, MAX_JSON_BYTES)?;
    let html = String::from_utf8_lossy(&body);
    let mut cursor = 0;
    while let Some(rel) = html[cursor..].find("<a ") {
        let start = cursor + rel;
        let Some(end_rel) = html[start..].find('>') else {
            break;
        };
        let tag = &html[start..=start + end_rel];
        if let Some(href) = html_attr(tag, "href")
            && href.starts_with("/dl/")
        {
            return Ok(format!("{MOTIONBGS_BASE}{href}"));
        }
        cursor = start + end_rel + 1;
    }
    Err("MotionBGs download link was not found on the wallpaper page".to_string())
}

/// Reads an attribute value from a single HTML tag, supporting quoted and
/// unquoted values, and refusing partial matches such as `data-src` for `src`.
fn html_attr(tag: &str, name: &str) -> Option<String> {
    let needle = format!("{name}=");
    let mut offset = 0;
    while let Some(pos) = tag[offset..].find(&needle) {
        let at = offset + pos;
        let boundary = tag[..at]
            .chars()
            .next_back()
            .is_none_or(|c| c.is_whitespace() || c == '<' || c == '"' || c == '\'');
        if boundary {
            let value = tag[at + needle.len()..].trim_start();
            if let Some(rest) = value.strip_prefix('"') {
                return Some(rest.split('"').next().unwrap_or_default().to_string());
            }
            if let Some(rest) = value.strip_prefix('\'') {
                return Some(rest.split('\'').next().unwrap_or_default().to_string());
            }
            let raw: String = value
                .chars()
                .take_while(|c| !c.is_whitespace() && *c != '>')
                .collect();
            return Some(raw);
        }
        offset = at + needle.len();
    }
    None
}

/// Returns the inner text of the first tag carrying `class` as one of its classes.
fn html_class_text(block: &str, class: &str) -> Option<String> {
    let mut cursor = 0;
    while let Some(rel) = block[cursor..].find('<') {
        let start = cursor + rel;
        let end_rel = block[start..].find('>')?;
        let end = start + end_rel;
        let tag = &block[start..=end];
        if html_attr(tag, "class").is_some_and(|cls| cls.split_whitespace().any(|c| c == class)) {
            let after = &block[end + 1..];
            let text_end = after.find('<').unwrap_or(after.len());
            return Some(after[..text_end].to_string());
        }
        cursor = end + 1;
    }
    None
}

fn absolute_https_url(base: &str, url: &str) -> String {
    if url.starts_with("https://") || url.starts_with("http://") {
        url.to_string()
    } else if let Some(rest) = url.strip_prefix("//") {
        format!("https://{rest}")
    } else if url.starts_with('/') {
        format!("{base}{url}")
    } else {
        format!("{base}/{url}")
    }
}

fn numeric_id_after(url: &str, marker: &str) -> Option<String> {
    let start = url.find(marker)? + marker.len();
    let digits: String = url[start..]
        .chars()
        .take_while(char::is_ascii_digit)
        .collect();
    if digits.is_empty() {
        None
    } else {
        Some(digits)
    }
}

/// Collects every `<a href>` as a site-relative path.
fn anchor_href_paths(html: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cursor = 0;
    while let Some(rel) = html[cursor..].find("<a ") {
        let start = cursor + rel;
        let Some(end_rel) = html[start..].find('>') else {
            break;
        };
        let end = start + end_rel;
        if let Some(href) = html_attr(&html[start..=end], "href") {
            out.push(href_path(&href));
        }
        cursor = end + 1;
    }
    out
}

fn href_path(href: &str) -> String {
    for prefix in ["https://motionbgs.com", "http://motionbgs.com"] {
        if let Some(rest) = href.strip_prefix(prefix) {
            return rest.to_string();
        }
    }
    href.to_string()
}

/// Derives the pagination prefix (`/`, `/tag:anime/`, `/live-wallpapers/page/`)
/// from the first page-2 link on a listing page.
fn pagination_base(html: &str) -> Option<String> {
    for href in anchor_href_paths(html) {
        if let Some(base) = href.strip_suffix("/2/") {
            return Some(format!("{base}/"));
        }
    }
    None
}

/// Highest page number linked under `base`.
fn pagination_max_page(html: &str, base: &str) -> u32 {
    let mut max = 1;
    for href in anchor_href_paths(html) {
        if let Some(rest) = href.strip_prefix(base)
            && let Some(digits) = rest.strip_suffix('/')
            && !digits.is_empty()
            && digits.chars().all(|c| c.is_ascii_digit())
            && let Ok(n) = digits.parse::<u32>()
        {
            max = max.max(n);
        }
    }
    max
}

fn empty_external_page(source: &str, page: u32) -> ExternalSourcePageResult {
    ExternalSourcePageResult {
        source: source.to_string(),
        page,
        total_pages: page.saturating_sub(1).max(1),
        total_count: 0,
        items: Vec::new(),
        error: None,
    }
}

// ── Native Windows WinHttp Transport (RAII, Zero Extra Crates) ───────────────

struct WinHttpHandle(*mut c_void);

impl Drop for WinHttpHandle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            // SAFETY: Releases a valid WinHTTP handle owned by this RAII guard.
            unsafe {
                let _ = WinHttpCloseHandle(self.0);
            }
        }
    }
}

fn http_get_bytes(host: &str, path: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(64 * 1024);
    http_get_stream(host, path, max_bytes, |chunk, _| {
        out.extend_from_slice(chunk);
        Ok(())
    })?;
    Ok(out)
}

fn download_url_to_file(url: &str, dest: &Path, max_bytes: usize) -> Result<(), String> {
    download_url_to_file_with_progress(url, dest, max_bytes, |_, _| {})
}

fn download_url_to_file_with_progress<P>(
    url: &str,
    dest: &Path,
    max_bytes: usize,
    mut on_progress: P,
) -> Result<(), String>
where
    P: FnMut(u64, u64),
{
    validate_allowed_download_url(url)?;
    let (host, path) = split_https_url(url)?;
    let mut file = fs::File::create(dest)
        .map_err(|e| format!("Failed to create `{}`: {e}", dest.display()))?;
    let mut downloaded: u64 = 0;
    http_get_stream(&host, &path, max_bytes, |chunk, total_bytes| {
        file.write_all(chunk)
            .map_err(|e| format!("Failed writing download chunk: {e}"))?;
        downloaded = downloaded.saturating_add(chunk.len() as u64);
        on_progress(downloaded, total_bytes);
        Ok(())
    })?;
    file.flush()
        .map_err(|e| format!("Failed flushing downloaded file: {e}"))
}

fn http_get_stream<F>(
    host: &str,
    path: &str,
    max_bytes: usize,
    mut on_chunk: F,
) -> Result<(), String>
where
    F: FnMut(&[u8], u64) -> Result<(), String>,
{
    http_get_stream_with_redirect(host, path, max_bytes, true, &mut on_chunk)
}

fn http_get_stream_with_redirect<F>(
    host: &str,
    path: &str,
    max_bytes: usize,
    allow_redirects: bool,
    mut on_chunk: F,
) -> Result<(), String>
where
    F: FnMut(&[u8], u64) -> Result<(), String>,
{
    // Try automatic proxy first; if Windows AutoProxy / VPN triggers a transport error before
    // any bytes are delivered, fall back cleanly to direct (`NO_PROXY`).
    let mut delivered_any = false;
    let first = http_get_stream_once(
        host,
        path,
        max_bytes,
        allow_redirects,
        WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
        |chunk, total| {
            delivered_any = true;
            on_chunk(chunk, total)
        },
    );
    match first {
        Ok(()) => Ok(()),
        Err(first_err) if !delivered_any => http_get_stream_once(
            host,
            path,
            max_bytes,
            allow_redirects,
            WINHTTP_ACCESS_TYPE_NO_PROXY,
            on_chunk,
        )
        .map_err(|_| first_err),
        Err(err) => Err(err),
    }
}

fn http_get_stream_once<F>(
    host: &str,
    path: &str,
    max_bytes: usize,
    allow_redirects: bool,
    access_type: WINHTTP_ACCESS_TYPE,
    mut on_chunk: F,
) -> Result<(), String>
where
    F: FnMut(&[u8], u64) -> Result<(), String>,
{
    let ua_w = encode_wide(USER_AGENT);
    let host_w = encode_wide(host);
    let safe_path = path.replace(' ', "%20");
    let path_w = encode_wide(&safe_path);
    let verb_w = encode_wide("GET");

    // SAFETY: All wide buffers outlive the WinHTTP calls; handles are closed on `Drop`.
    unsafe {
        let h_session = WinHttpOpen(
            PCWSTR::from_raw(ua_w.as_ptr()),
            access_type,
            PCWSTR::null(),
            PCWSTR::null(),
            0,
        );
        if h_session.is_null() {
            return Err("WinHttpOpen failed".to_string());
        }
        let session = WinHttpHandle(h_session);
        let _ = WinHttpSetTimeouts(session.0, 10_000, 10_000, 15_000, 30_000);

        let h_connect = WinHttpConnect(session.0, PCWSTR::from_raw(host_w.as_ptr()), 443, 0);
        if h_connect.is_null() {
            return Err(format!("WinHttpConnect({host}) failed"));
        }
        let connect = WinHttpHandle(h_connect);

        let h_req = WinHttpOpenRequest(
            connect.0,
            PCWSTR::from_raw(verb_w.as_ptr()),
            PCWSTR::from_raw(path_w.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            std::ptr::null(),
            WINHTTP_FLAG_SECURE,
        );
        if h_req.is_null() {
            return Err(format!("WinHttpOpenRequest({host}) failed"));
        }
        let req = WinHttpHandle(h_req);

        let redirect_policy = if allow_redirects {
            WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS
        } else {
            WINHTTP_OPTION_REDIRECT_POLICY_NEVER
        }
        .to_le_bytes();
        let set_redirect = WinHttpSetOption(
            Some(req.0),
            WINHTTP_OPTION_REDIRECT_POLICY,
            Some(&redirect_policy),
        );
        if !allow_redirects && set_redirect.is_err() {
            return Err(format!("Failed to disable redirects for {host}"));
        }
        let accept_hdr = encode_wide("Accept: application/json, */*\r\n");
        let _ = WinHttpAddRequestHeaders(req.0, &accept_hdr[..accept_hdr.len() - 1], 0);

        WinHttpSendRequest(req.0, None, None, 0, 0, 0)
            .map_err(|e| format!("HTTP request to {host} failed: {e}"))?;
        WinHttpReceiveResponse(req.0, std::ptr::null_mut())
            .map_err(|e| format!("HTTP response from {host} failed: {e}"))?;

        let mut status: u32 = 0;
        let mut status_len = std::mem::size_of::<u32>() as u32;
        if WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            PCWSTR::null(),
            Some(std::ptr::from_mut(&mut status).cast()),
            &mut status_len,
            std::ptr::null_mut(),
        )
        .is_ok()
            && !(200..300).contains(&status)
        {
            if status == 429 {
                return Err(format!(
                    "{host} rate limit reached (HTTP 429). Please wait a few seconds and retry."
                ));
            }
            return Err(format!("{host} returned HTTP {status}"));
        }

        let mut content_len: u32 = 0;
        let mut content_len_size = std::mem::size_of::<u32>() as u32;
        let total_expected_bytes: u64 = if WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_CONTENT_LENGTH | WINHTTP_QUERY_FLAG_NUMBER,
            PCWSTR::null(),
            Some(std::ptr::from_mut(&mut content_len).cast()),
            &mut content_len_size,
            std::ptr::null_mut(),
        )
        .is_ok()
        {
            u64::from(content_len)
        } else {
            0
        };

        let mut total_read = 0usize;
        let mut buf = vec![0u8; 64 * 1024];
        loop {
            let mut avail: u32 = 0;
            WinHttpQueryDataAvailable(req.0, &mut avail)
                .map_err(|e| format!("WinHttpQueryDataAvailable failed: {e}"))?;
            if avail == 0 {
                break;
            }
            let want = (avail as usize).min(buf.len());
            let mut got: u32 = 0;
            WinHttpReadData(req.0, buf.as_mut_ptr().cast(), want as u32, &mut got)
                .map_err(|e| format!("WinHttpReadData failed: {e}"))?;
            if got == 0 {
                break;
            }
            total_read += got as usize;
            if total_read > max_bytes {
                return Err(format!(
                    "Download exceeded safety limit ({} MB)",
                    max_bytes / (1024 * 1024)
                ));
            }
            on_chunk(&buf[..got as usize], total_expected_bytes)?;
        }
        Ok(())
    }
}

/// Validates that a remote media/preview URL uses HTTPS on an allow-listed free provider host.
pub fn validate_allowed_download_url(url: &str) -> Result<(), String> {
    let (host, _) = split_https_url(url)?;
    let low = host.to_ascii_lowercase();
    let allowed = matches!(
        low.as_str(),
        "motionbgs.com"
            | "www.motionbgs.com"
    );
    if !allowed {
        return Err(format!("Untrusted download host `{host}` blocked"));
    }
    Ok(())
}

fn split_https_url(url: &str) -> Result<(String, String), String> {
    let rest = url
        .trim()
        .strip_prefix("https://")
        .ok_or_else(|| format!("Only HTTPS URLs are permitted (got `{url}`)"))?;
    let (host, path) = match rest.find('/') {
        Some(idx) => (&rest[..idx], &rest[idx..]),
        None => (rest, "/"),
    };
    if host.is_empty() || host.contains('@') || host.contains(' ') {
        return Err(format!("Malformed HTTPS host in `{url}`"));
    }
    Ok((host.to_string(), path.replace(' ', "%20")))
}

fn encode_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn url_encode_component(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 2);
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push_str("%20"),
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

fn sanitize_folder_slug(raw: &str) -> String {
    raw.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .take(64)
        .collect::<String>()
        .trim_matches('-')
        .to_string()
}

fn infer_media_extension(url: &str, wp_type: &str) -> &'static str {
    let base = url.split('?').next().unwrap_or(url).to_ascii_lowercase();
    for ext in ["mp4", "webm", "ogv", "jpg", "jpeg", "png", "webp", "gif"] {
        if base.ends_with(&format!(".{ext}")) {
            return if ext == "jpeg" { "jpg" } else { ext };
        }
    }
    if wp_type.eq_ignore_ascii_case("Video") {
        "mp4"
    } else {
        "jpg"
    }
}

fn infer_image_extension(url: &str) -> &'static str {
    let base = url.split('?').next().unwrap_or(url).to_ascii_lowercase();
    if base.ends_with(".png") {
        "png"
    } else if base.ends_with(".webp") {
        "webp"
    } else if base.ends_with(".gif") {
        "gif"
    } else {
        "jpg"
    }
}

fn strip_html_basic(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&nbsp;", " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_allowed_https_hosts_and_blocks_untrusted_domains() {
        assert!(validate_allowed_download_url("https://motionbgs.com/dl/4k/128").is_ok());
        assert!(validate_allowed_download_url("http://motionbgs.com/dl/4k/128").is_err());
        assert!(validate_allowed_download_url("https://evil.example.com/payload.exe").is_err());
    }

    #[test]
    fn parses_motionbgs_html_cards() {
        let html = r#"<div class=tmb>
<a title="Demo live wallpaper" href=/demo-wallpaper>
  <figure><picture>
    <source srcset=/i/c/546x308/media/42/demo.3840x2160.jpg.webp type=image/webp>
    <img height=205 src=/i/c/364x205/media/42/demo.3840x2160.jpg width=364>
  </picture></figure>
  <span class=ttl>Demo Wallpaper</span> <span class=frm> 4K </span>
</a></div>"#;
        let page = parse_motionbgs_html(html, &BTreeSet::new(), 1, 1).unwrap();
        assert_eq!(page.items.len(), 1);
        let item = &page.items[0];
        assert_eq!(item.id, "mb-42");
        assert_eq!(item.title, "Demo Wallpaper");
        assert_eq!(item.source, "motionbgs");
        assert_eq!(
            item.preview_url,
            "https://motionbgs.com/i/c/364x205/media/42/demo.3840x2160.jpg"
        );
        assert_eq!(item.download_url, "https://motionbgs.com/demo-wallpaper");
        assert_eq!(item.resolution.as_deref(), Some("4K"));
        assert_eq!(item.wallpaper_type, "Video");
        assert!(!item.installed);
        assert!(page.total_pages == 1);
    }

    #[test]
    fn derives_pagination_base_and_max_page() {
        let html = r#"<div class=pager>
<a href=/tag:naruto-art/2/>2</a>
<a href=/tag:naruto-art/7/>7</a>
</div>"#;
        assert_eq!(pagination_base(html).as_deref(), Some("/tag:naruto-art/"));
        assert_eq!(pagination_max_page(html, "/tag:naruto-art/"), 7);
    }

    #[test]
    fn html_attr_handles_quote_styles_and_rejects_partial_names() {
        assert_eq!(
            html_attr("<a href=/demo>", "href").as_deref(),
            Some("/demo")
        );
        assert_eq!(
            html_attr("<a href=\"/demo\" title='x y'>", "href").as_deref(),
            Some("/demo")
        );
        assert_eq!(html_attr("<source data-src=\"/v.mp4\">", "src"), None);
        assert_eq!(html_attr("<img srcset=/a.jpg>", "src"), None);
        assert_eq!(
            html_attr("<span class=\"ttl extra\">Hi</span>", "class").as_deref(),
            Some("ttl extra")
        );
    }

    #[test]
    fn extracts_motionbgs_download_link_from_detail_html() {
        let html = r#"<section class=dl><h2 id=download>Live Wallpaper</h2>
<div class=download><div><a href=/dl/4k/10536 rel=nofollow target=_blank>4K</a></div></div></section>"#;
        let mut cursor = 0;
        let mut found = None;
        while let Some(rel) = html[cursor..].find("<a ") {
            let start = cursor + rel;
            let Some(end_rel) = html[start..].find('>') else {
                break;
            };
            let tag = &html[start..=start + end_rel];
            if let Some(href) = html_attr(tag, "href")
                && href.starts_with("/dl/")
            {
                found = Some(format!("{MOTIONBGS_BASE}{href}"));
                break;
            }
            cursor = start + end_rel + 1;
        }
        assert_eq!(found.as_deref(), Some("https://motionbgs.com/dl/4k/10536"));
    }

}
