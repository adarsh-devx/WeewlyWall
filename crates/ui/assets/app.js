(() => {
  "use strict";

  const DEFAULT_LANGUAGE = "en";
  const SUPPORTED_LANGUAGES = new Set(["en", "zh-CN", "tr"]);
  const i18n = {
    language: DEFAULT_LANGUAGE,
    requested: DEFAULT_LANGUAGE,
    translations: null,
    catalogs: Object.create(null),
    loading: Object.create(null),
    defaults: new WeakMap(),
    captured: false,
  };

  function normalizeLanguage(language) {
    return SUPPORTED_LANGUAGES.has(language) ? language : DEFAULT_LANGUAGE;
  }

  const TYPE_KEYS = {
    Scene: "type.scene",
    Video: "type.video",
    Web: "type.web",
    Application: "type.application",
    Live2D: "type.live2d",
    Image: "type.image",
    Media: "type.media",
  };
  const SOURCE_KEYS = {
    Workshop: "source.workshop",
    "WE Preset": "source.wePreset",
    Custom: "source.custom",
  };
  const RATING_KEYS = {
    Everyone: "rating.everyone",
    Questionable: "rating.questionable",
    Mature: "rating.mature",
    All: "rating.all",
  };
  const GENRE_KEYS = {
    Abstract: "genre.abstract",
    Animal: "genre.animal",
    Anime: "genre.anime",
    Cartoon: "genre.cartoon",
    CGI: "genre.cgi",
    Cyberpunk: "genre.cyberpunk",
    Fantasy: "genre.fantasy",
    Game: "genre.game",
    Landscape: "genre.landscape",
    Medieval: "genre.medieval",
    Meme: "genre.meme",
    Music: "genre.music",
    Nature: "genre.nature",
    "Pixel art": "genre.pixelArt",
    Relaxing: "genre.relaxing",
    Retro: "genre.retro",
    "Sci-Fi": "genre.sciFi",
    Space: "genre.space",
    Technology: "genre.technology",
    Vehicle: "genre.vehicle",
  };
  const PRESET_KEYS = {
    low: "preset.low",
    medium: "preset.medium",
    high: "preset.high",
    ultra: "preset.ultra",
    custom: "preset.custom",
  };

  function t(key, fallback, vars) {
    const dict = i18n.translations;
    const raw = dict && Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (fallback != null ? fallback : key);
    let out = raw != null ? String(raw) : "";
    if (vars) {
      out = out.replace(/\{(\w+)\}/g, (match, name) => (
        vars[name] != null ? String(vars[name]) : match
      ));
    }
    return out;
  }

  window.__frameT = t;

  function typeLabel(value) {
    const key = TYPE_KEYS[value];
    return key ? t(key, value) : (value || "");
  }

  function sourceLabel(value) {
    const key = SOURCE_KEYS[value];
    return key ? t(key, value) : (value || "");
  }

  function ratingLabel(value) {
    const key = RATING_KEYS[value];
    return key ? t(key, value) : (value || "");
  }

  function genreLabel(value) {
    const key = GENRE_KEYS[value];
    return key ? t(key, value) : (value || "");
  }

  function captureI18nDefaults() {
    if (i18n.captured) return;
    i18n.captured = true;
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const saved = i18n.defaults.get(el) || {};
      saved.text = el.textContent;
      i18n.defaults.set(el, saved);
    }
    for (const el of document.querySelectorAll("[data-i18n-html]")) {
      const saved = i18n.defaults.get(el) || {};
      saved.html = el.innerHTML;
      i18n.defaults.set(el, saved);
    }
    for (const el of document.querySelectorAll("[data-i18n-placeholder]")) {
      const saved = i18n.defaults.get(el) || {};
      saved.placeholder = el.getAttribute("placeholder") || "";
      i18n.defaults.set(el, saved);
    }
    for (const el of document.querySelectorAll("[data-i18n-title]")) {
      const saved = i18n.defaults.get(el) || {};
      saved.title = el.getAttribute("title") || "";
      i18n.defaults.set(el, saved);
    }
    for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
      const saved = i18n.defaults.get(el) || {};
      saved.ariaLabel = el.getAttribute("aria-label") || "";
      i18n.defaults.set(el, saved);
    }
  }

  function applyTranslations() {
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const saved = i18n.defaults.get(el) || {};
      el.textContent = t(el.dataset.i18n, saved.text != null ? saved.text : el.textContent);
    }
    for (const el of document.querySelectorAll("[data-i18n-html]")) {
      const saved = i18n.defaults.get(el) || {};
      el.innerHTML = t(el.dataset.i18nHtml, saved.html != null ? saved.html : el.innerHTML);
    }
    for (const el of document.querySelectorAll("[data-i18n-placeholder]")) {
      const saved = i18n.defaults.get(el) || {};
      el.setAttribute(
        "placeholder",
        t(el.dataset.i18nPlaceholder, saved.placeholder != null ? saved.placeholder : (el.getAttribute("placeholder") || ""))
      );
    }
    for (const el of document.querySelectorAll("[data-i18n-title]")) {
      const saved = i18n.defaults.get(el) || {};
      el.setAttribute(
        "title",
        t(el.dataset.i18nTitle, saved.title != null ? saved.title : (el.getAttribute("title") || ""))
      );
    }
    for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
      const saved = i18n.defaults.get(el) || {};
      el.setAttribute(
        "aria-label",
        t(el.dataset.i18nAriaLabel, saved.ariaLabel != null ? saved.ariaLabel : (el.getAttribute("aria-label") || ""))
      );
    }
  }

  function loadCatalog(language) {
    if (i18n.catalogs[language]) {
      return Promise.resolve(i18n.catalogs[language]);
    }
    if (!i18n.loading[language]) {
      i18n.loading[language] = fetch(`https://weewlywallui.localhost/i18n/${language}.json`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          const catalog = data && typeof data === "object" ? data : {};
          i18n.catalogs[language] = catalog;
          return catalog;
        })
        .catch(() => ({}))
        .finally(() => {
          delete i18n.loading[language];
        });
    }
    return i18n.loading[language];
  }

  async function applyLanguage(language) {
    const target = normalizeLanguage(language);
    i18n.requested = target;
    if (target === DEFAULT_LANGUAGE) {
      i18n.language = DEFAULT_LANGUAGE;
      i18n.translations = null;
      document.documentElement.lang = DEFAULT_LANGUAGE;
      applyTranslations();
      if (state.settings) renderAll();
      return;
    }
    document.documentElement.lang = target;
    const catalog = await loadCatalog(target);
    if (i18n.requested !== target) return;
    i18n.language = target;
    i18n.translations = catalog;
    applyTranslations();
    if (state.settings) renderAll();
  }

  function syncLanguageFromSettings() {
    const desired = normalizeLanguage(state.settings && state.settings.language);
    if (desired === i18n.requested) return;
    applyLanguage(desired);
  }

  const LIB_TYPES = ["Scene", "Video", "Web", "Application", "Live2D", "Image", "GIF"];
  const WE_RATINGS = ["Everyone", "Questionable", "Mature"];
  const WE_GENRES = [
    "Abstract",
    "Animal",
    "Anime",
    "Cartoon",
    "CGI",
    "Cyberpunk",
    "Fantasy",
    "Game",
    "Landscape",
    "Medieval",
    "Meme",
    "Music",
    "Nature",
    "Pixel art",
    "Relaxing",
    "Retro",
    "Sci-Fi",
    "Space",
    "Technology",
    "Vehicle",
  ];

  const QUALITY_PRESETS = {
    low: {
      targetFps: 15,
      renderScalePercent: 75,
      particleDensityPercent: 50,
      bloomEnabled: false,
      shadowQuality: "off",
      reflectionsEnabled: false,
      ssaoEnabled: false,
    },
    medium: {
      targetFps: 24,
      renderScalePercent: 75,
      particleDensityPercent: 75,
      bloomEnabled: true,
      shadowQuality: "medium",
      reflectionsEnabled: false,
      ssaoEnabled: false,
    },
    high: {
      targetFps: 30,
      renderScalePercent: 100,
      particleDensityPercent: 100,
      bloomEnabled: true,
      shadowQuality: "high",
      reflectionsEnabled: true,
      ssaoEnabled: true,
    },
    ultra: {
      targetFps: 60,
      renderScalePercent: 100,
      particleDensityPercent: 100,
      bloomEnabled: true,
      shadowQuality: "high",
      reflectionsEnabled: true,
      ssaoEnabled: true,
    },
  };

  const EXTERNAL_SOURCE_KEYS = ["motionbgs"];

  const EXTERNAL_SOURCE_META = {
    motionbgs: {
      label: "Get Now",
      placeholderKey: "discover.motionbgs.placeholder",
      placeholder: "Search free 4K live wallpapers (e.g. anime, nature, cyberpunk)…",
      loadingKey: "discover.motionbgs.loading",
      loadingText: "Loading live wallpapers…",
      emptyTitleKey: "discover.motionbgs.emptyTitle",
      emptyTitle: "No wallpapers found",
      emptySubKey: "discover.motionbgs.emptySub",
      emptySub: "Try another keyword or clear the search to browse the latest wallpapers.",
    },
  };

  function makeExternalSourceState() {
    return {
      loaded: false,
      loading: false,
      page: 1,
      totalPages: 1,
      totalCount: 0,
      items: [],
      selectedId: null,
      error: null,
      search: "",
    };
  }

  const state = {
    view: "installed",
    library: [],
    scannedRoots: [],
    monitors: [],
    inspectorMonitorOverridden: false,
    settings: null,
    status: {
      state: "stopped",
      activePath: null,
      activeTitle: null,
      workerCount: 0,
      pid: null,
      memoryMb: null,
      paused: false,
      muted: false,
      lastError: null,
    },
    configPath: "",
    selectedKey: null,
    ctxTargetKey: null,
    sortBy: "title",
    density: "medium",
    mediaMode: "video",
    search: "",
    draftProps: {},
    extraDirsDraft: [],
    settingsTab: "quality",
    playlistsDraft: [],
    activePlaylistIdDraft: null,
    toastTimer: null,
    appVersion: "1.0.0",
    weInstalled: false,
    isPortableInstall: false,
    discoverSource: "motionbgs",
    updateInfo: null,
    updateModalOpen: false,
    updateAutoPromptedVersion: null,
    updateProgress: null,

    // Active quality draft in Settings (so segmented buttons stay crisp before Save)
    qualityDraft: {
      preset: "high",
      renderScalePercent: 100,
      particleDensityPercent: 100,
    },

    // First-run onboarding wizard state
    onboarding: {
      open: false,
      step: 1,
      autoPrompted: false,
      preset: "high",
      fps: 30,
      pauseFs: true,
      pauseMax: true,
      pauseBat: true,
      closeTray: true,
      startWindows: false,
      syncWindowsWallpaper: true,
      syncWindowsLockscreen: false,
    },

    // Keyless external free Discover sources
    external: {
      motionbgs: makeExternalSourceState(),
    },
    downloadingExternalIds: new Set(),
    externalDownloadProgress: new Map(),

    // Installed / Favorites Filter Results drawer state
    libFilters: {
      audioOnly: false,
      mediaOnly: false,
      customizableOnly: false,
      hideAnime: false,
      types: new Set(LIB_TYPES),
      ratings: new Set(WE_RATINGS),
      tags: new Set(), // empty = all tags allowed
    },
  };

  function post(payload) {
    if (window.ipc && typeof window.ipc.postMessage === "function") {
      window.ipc.postMessage(JSON.stringify(payload));
    }
  }

  function normPath(p) {
    if (!p) return "";
    return p.trim().replace(/[\\/]+$/, "").replace(/\\/g, "/").toLowerCase();
  }

  function applyWindowsAccent(accent) {
    if (!accent) return;
    const root = document.documentElement.style;
    if (accent.base) root.setProperty("--accent", accent.base);
    if (accent.hover) root.setProperty("--accent-hover", accent.hover);
    if (accent.subtle) root.setProperty("--accent-subtle", accent.subtle);
    if (accent.textOnAccent) root.setProperty("--text-on-accent", accent.textOnAccent);
  }

  function updateSliderFill(inp) {
    const min = Number(inp.min || 0);
    const max = Number(inp.max || 100);
    const val = Number(inp.value || 0);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    inp.style.setProperty("--pct", `${Math.max(0, Math.min(100, pct))}%`);
  }

  function formatBytes(bytes) {
    if (!bytes) return t("common.unknownSize", "Unknown size");
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  function formatCount(n) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n || 0);
  }

  function weColorToHex(raw) {
    if (typeof raw !== "string") return "#ffffff";
    const parts = raw.trim().split(/[\s,]+/).map(Number).filter((n) => !Number.isNaN(n));
    if (parts.length < 3) return "#ffffff";
    const scale = parts.slice(0, 3).some((v) => v > 1.01) ? 1 : 255;
    const hex = parts.slice(0, 3)
      .map((v) => Math.max(0, Math.min(255, Math.round(v * scale))).toString(16).padStart(2, "0"))
      .join("");
    return "#" + hex;
  }

  function hexToWeColor(hex) {
    const clean = (hex || "#ffffff").replace(/^#/, "");
    if (clean.length !== 6) return "1 1 1";
    const r = (parseInt(clean.slice(0, 2), 16) / 255).toFixed(5);
    const g = (parseInt(clean.slice(2, 4), 16) / 255).toFixed(5);
    const b = (parseInt(clean.slice(4, 6), 16) / 255).toFixed(5);
    return `${r} ${g} ${b}`;
  }

  function showToast(kind, message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.hidden = false;
    el.className = `toast is-${kind || "info"}`;
    el.textContent = message;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
  }

  window.__frameReceiveState = function (snapshot) {
    if (snapshot.accent) applyWindowsAccent(snapshot.accent);
    state.library = snapshot.library || [];
    state.scannedRoots = snapshot.scannedRoots || [];
    state.monitors = snapshot.monitors || [];
    state.settings = snapshot.settings || state.settings;
    state.status = snapshot.status || state.status;
    state.configPath = snapshot.configPath || state.configPath;
    state.appVersion = snapshot.appVersion || state.appVersion;
    state.weInstalled = Boolean(snapshot.weInstalled);
    state.isPortableInstall = Boolean(snapshot.isPortableInstall);
    if (snapshot.updateInfo !== undefined) {
      const prevVer = state.updateInfo && state.updateInfo.latestVersion;
      state.updateInfo = snapshot.updateInfo;
      if (
        state.updateInfo
        && state.updateInfo.updateAvailable
        && state.updateInfo.latestVersion
        && state.updateAutoPromptedVersion !== state.updateInfo.latestVersion
      ) {
        state.updateAutoPromptedVersion = state.updateInfo.latestVersion;
        state.updateModalOpen = true;
      } else if (
        prevVer
        && state.updateInfo
        && !state.updateInfo.updateAvailable
      ) {
        state.updateModalOpen = false;
      }
    }

    if (state.settings) {
      state.extraDirsDraft = [...(state.settings.extraLibraryDirs || [])];
      state.playlistsDraft = (state.settings.playlists || []).map((p) => ({
        id: p.id,
        name: p.name,
        items: [...(p.items || [])],
      }));
      state.activePlaylistIdDraft = state.settings.activePlaylistId || null;
      if (!state.settings.onboardingCompleted && !state.onboarding.autoPrompted) {
        state.onboarding.autoPrompted = true;
        openOnboardingFromSettings(state.settings);
      }
    }

    const ids = new Set(state.library.map((w) => w.id));
    for (const srcKey of EXTERNAL_SOURCE_KEYS) {
      const ext = state.external[srcKey];
      if (ext && ext.items.length > 0) {
        ext.items.forEach((it) => { it.installed = ids.has(it.id); });
      }
    }

    const exists = state.library.some((w) => w.key === state.selectedKey);
    if (!exists) {
      const activeNorm = normPath(state.status.activePath);
      const activeMatch = activeNorm
        ? state.library.find((w) => w.normKey === activeNorm)
        : null;
      state.selectedKey = activeMatch
        ? activeMatch.key
        : (state.library[0] ? state.library[0].key : null);
    }
    resetDraftFromSelected();

    if (snapshot.toast && snapshot.toast.message) {
      showToast(snapshot.toast.kind, snapshot.toast.message);
    }

    syncLanguageFromSettings();
    renderAll();
  };

  window.__frameReceiveStatus = function (status) {
    state.status = status || state.status;
    renderTopLiveStatus();
    renderStatusbar();
  };

  window.__frameDragState = function (active) {
    const el = document.getElementById("drop-overlay");
    if (el) el.hidden = !active;
  };

  window.__frameReceiveExternal = function (res) {
    const src = res && res.source;
    const ext = src && state.external[src];
    if (!ext) return;
    ext.loading = false;
    ext.loaded = !res.error;
    ext.page = res.page || 1;
    ext.totalPages = res.totalPages || 1;
    ext.totalCount = res.totalCount || 0;
    ext.items = res.items || [];
    ext.error = res.error || null;
    if (!ext.items.some((i) => i.id === ext.selectedId)) {
      ext.selectedId = ext.items[0] ? ext.items[0].id : null;
    }
    if (state.discoverSource === src) {
      renderExternalSource(src);
    }
  };

  window.__frameExternalDownloadProgress = function (prog) {
    if (!prog || !prog.id) return;
    state.downloadingExternalIds.add(prog.id);
    state.externalDownloadProgress.set(prog.id, prog);
    if (isExternalDiscoverSource(state.discoverSource)) {
      renderExternalDownloadProgress(state.discoverSource);
    }
  };

  window.__frameExternalDownloadDone = function (id, ok) {
    if (id) {
      state.downloadingExternalIds.delete(id);
      state.externalDownloadProgress.delete(id);
    }
    if (ok && id) {
      for (const srcKey of EXTERNAL_SOURCE_KEYS) {
        const it = state.external[srcKey].items.find((x) => x.id === id);
        if (it) it.installed = true;
      }
    }
    if (isExternalDiscoverSource(state.discoverSource)) {
      renderExternalSource(state.discoverSource);
    }
  };

  function isExternalDiscoverSource(src) {
    return EXTERNAL_SOURCE_KEYS.includes(src);
  }

  window.__frameUpdateProgress = function (prog) {
    state.updateProgress = prog || null;
    if (prog && prog.stage && prog.stage !== "idle") {
      state.updateModalOpen = true;
    }
    renderUpdateBanner();
  };

  function buildFilterDrawers() {
    // 1. Installed Filter Drawer checkboxes
    const libTypesEl = document.getElementById("lib-f-types");
    libTypesEl.innerHTML = "";
    for (const type of LIB_TYPES) {
      libTypesEl.appendChild(makeCheckbox(typeLabel(type), state.libFilters.types.has(type), (checked) => {
        if (checked) state.libFilters.types.add(type); else state.libFilters.types.delete(type);
        updateFilterBadges();
        renderGrid();
      }));
    }

    const libRatingsEl = document.getElementById("lib-f-ratings");
    libRatingsEl.innerHTML = "";
    for (const r of WE_RATINGS) {
      libRatingsEl.appendChild(makeCheckbox(ratingLabel(r), state.libFilters.ratings.has(r), (checked) => {
        if (checked) state.libFilters.ratings.add(r); else state.libFilters.ratings.delete(r);
        updateFilterBadges();
        renderGrid();
      }));
    }

    const libTagsEl = document.getElementById("lib-f-tags");
    libTagsEl.innerHTML = "";
    for (const g of WE_GENRES) {
      libTagsEl.appendChild(makeCheckbox(genreLabel(g), state.libFilters.tags.has(g), (checked) => {
        if (checked) state.libFilters.tags.add(g); else state.libFilters.tags.delete(g);
        updateFilterBadges();
        renderGrid();
      }));
    }
  }

  function makeCheckbox(labelText, initialChecked, onChange, rawValue) {
    const lbl = document.createElement("label");
    lbl.className = "we-check";
    const inp = document.createElement("input");
    inp.type = "checkbox";
    inp.checked = initialChecked;
    inp.dataset.val = rawValue != null ? rawValue : labelText;
    inp.addEventListener("change", () => onChange(inp.checked));
    const sp = document.createElement("span");
    sp.textContent = labelText;
    lbl.appendChild(inp);
    lbl.appendChild(sp);
    return lbl;
  }

  function isLibFiltered() {
    const f = state.libFilters;
    return (
      f.audioOnly ||
      f.mediaOnly ||
      f.customizableOnly ||
      f.hideAnime ||
      f.types.size < LIB_TYPES.length ||
      f.ratings.size < WE_RATINGS.length ||
      f.tags.size > 0
    );
  }

  function updateFilterBadges() {
    const libBtn = document.getElementById("btn-lib-filters");
    const libLbl = document.getElementById("lib-filter-label");
    const lf = isLibFiltered();
    const label = lf
      ? t("filter.resultsFiltered", "Filter Results (Filtered)")
      : t("filter.results", "Filter Results");
    libBtn.classList.toggle("is-filtered", lf);
    libBtn.title = label;
    libBtn.setAttribute("aria-label", label);
    if (libLbl) libLbl.textContent = label;
  }

  function selectedWallpaper() {
    return state.library.find((w) => w.key === state.selectedKey) || null;
  }

  function resetDraftFromSelected() {
    const wp = selectedWallpaper();
    state.draftProps = wp ? { ...(wp.overrides || {}) } : {};
  }

  function renderAll() {
    renderUpdateBanner();
    renderOnboarding();
    renderNavCounts();
    renderTopLiveStatus();
    renderGrid();
    renderInspector();
    renderDiscover();
    renderDisplays();
    renderSettings();
    renderStatusbar();
    updateFilterBadges();
  }

  function renderUpdateNotesHtml(rawNotes) {
    const lines = String(rawNotes || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith("**Full Changelog**"));
    if (lines.length === 0) {
      return `<ul><li>${t("update.defaultNotes", "Performance improvements, compatibility fixes, and visual parity updates.")}</li></ul>`;
    }
    const items = [];
    for (const raw of lines) {
      const cleaned = raw
        .replace(/^#+\s*/, "")
        .replace(/^[-*•]\s*/, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .trim();
      if (!cleaned) continue;
      items.push(cleaned);
    }
    const ul = document.createElement("ul");
    for (const item of items.slice(0, 10)) {
      const li = document.createElement("li");
      li.textContent = item;
      ul.appendChild(li);
    }
    return ul;
  }

  function updateStageText(prog) {
    switch (prog && prog.stage) {
      case "connecting":
        return t("update.stage.connecting", "Connecting to GitHub Releases…");
      case "downloading":
        return t("update.stage.downloading", "Downloading Windows installer…");
      case "verifying":
        return t("update.stage.verifying", "Verifying Windows Installer package…");
      case "launching":
        return t("update.stage.launching", "Closing weewlywall to install update…");
      default:
        return (prog && prog.message) || t("update.downloading", "Downloading…");
    }
  }

  function renderUpdateBanner() {
    const headerBtn = document.getElementById("btn-header-update");
    const headerLabel = document.getElementById("header-update-label");
    const modal = document.getElementById("update-modal");
    const upd = state.updateInfo;
    const prog = state.updateProgress;
    const hasUpdate = Boolean(upd && upd.updateAvailable);

    if (!hasUpdate) {
      headerBtn.hidden = true;
      modal.hidden = true;
      return;
    }

    const latestVer = upd.latestVersion || t("update.newVersion", "New Version");
    const isBusy = Boolean(
      prog && (prog.stage === "connecting" || prog.stage === "downloading" || prog.stage === "verifying")
    );
    const isDone = Boolean(prog && prog.stage === "launching");
    const isErr = Boolean(prog && prog.stage === "error");

    headerBtn.hidden = false;
    if (isBusy) {
      headerLabel.textContent = prog.percent > 0
        ? t("update.downloadingPct", "Downloading {pct}%", { pct: prog.percent })
        : t("update.updating", "Updating…");
    } else if (isDone) {
      headerLabel.textContent = t("update.installerReady", "Installer Ready");
    } else {
      headerLabel.textContent = t("update.updateVersion", "Update {version}", { version: latestVer });
    }

    modal.hidden = !state.updateModalOpen;
    if (!state.updateModalOpen) return;

    document.getElementById("upd-cur-ver").textContent = `v${state.appVersion}`;
    document.getElementById("upd-new-ver").textContent = latestVer;
    const sizeEl = document.getElementById("upd-size-pill");
    if (upd.msiSizeBytes && upd.msiSizeBytes > 0) {
      sizeEl.hidden = false;
      sizeEl.textContent = formatBytes(upd.msiSizeBytes);
    } else {
      sizeEl.hidden = true;
    }

    const notesBox = document.getElementById("upd-notes-box");
    notesBox.innerHTML = "";
    const rendered = renderUpdateNotesHtml(upd.releaseNotes);
    if (typeof rendered === "string") {
      notesBox.innerHTML = rendered;
    } else {
      notesBox.appendChild(rendered);
    }

    const progCard = document.getElementById("upd-progress-card");
    const errBox = document.getElementById("upd-error-box");
    const installBtn = document.getElementById("btn-update-install");
    const dismissBtn = document.getElementById("btn-update-dismiss");

    if (isErr) {
      progCard.hidden = true;
      errBox.hidden = false;
      errBox.textContent = prog.message || t("update.downloadFailed", "Failed to download the update installer.");
      installBtn.disabled = false;
      installBtn.textContent = t("update.retryDownload", "Retry Download");
      dismissBtn.textContent = t("update.later", "Later");
    } else if (isBusy || isDone) {
      errBox.hidden = true;
      progCard.hidden = false;
      const pct = Math.max(0, Math.min(100, Number(prog.percent || 0)));
      const fill = document.getElementById("upd-progress-fill");
      const isIndet = prog.stage === "connecting" || (prog.stage === "downloading" && !prog.totalBytes);
      fill.classList.toggle("is-indeterminate", isIndet);
      fill.style.width = `${pct}%`;

      document.getElementById("upd-progress-stage").textContent = updateStageText(prog);
      document.getElementById("upd-progress-pct").textContent = isIndet ? "…" : `${pct}%`;
      const downloadedSize = formatBytes(prog.downloadedBytes);
      const bytesText = prog.totalBytes > 0
        ? `${downloadedSize} / ${formatBytes(prog.totalBytes)}`
        : (prog.downloadedBytes > 0
          ? t("update.downloaded", "{size} downloaded", { size: downloadedSize })
          : t("update.connecting", "Connecting…"));
      document.getElementById("upd-progress-bytes").textContent = bytesText;
      document.getElementById("upd-progress-hint").textContent = isDone
        ? t("update.setupLaunched", "Setup Wizard launched")
        : (upd.msiName || t("update.verifiedMsi", "Verified MSI installer"));

      installBtn.disabled = true;
      installBtn.textContent = isDone
        ? t("update.installerLaunched", "Installer Launched")
        : t("update.downloadingPctEllipsis", "Downloading {pct}%…", { pct });
      dismissBtn.textContent = isDone ? t("update.close", "Close") : t("update.hide", "Hide");
    } else {
      errBox.hidden = true;
      progCard.hidden = true;
      installBtn.disabled = false;
      installBtn.textContent = (upd.msiUrl && !state.isPortableInstall)
        ? t("update.downloadInstall", "Download & Install")
        : t("update.openDownloadPage", "Open Download Page");
      dismissBtn.textContent = t("update.later", "Later");
    }
  }

  function fetchExternalSource(src, pageNum) {
    const ext = state.external[src];
    if (!ext) return;
    ext.loading = true;
    ext.error = null;
    ext.search = document.getElementById("ws-search-input").value.trim();
    if (state.discoverSource === src) {
      renderExternalSource(src);
    }
    post({
      cmd: "fetchExternalSource",
      query: {
        source: src,
        search: ext.search,
        sort: "",
        resolution: "",
        hideAnime: false,
        page: Math.max(1, pageNum || 1),
      },
    });
  }

  function setDiscoverSource(src) {
    const next = EXTERNAL_SOURCE_KEYS.includes(src) ? src : EXTERNAL_SOURCE_KEYS[0];
    const prev = state.discoverSource;
    const searchInp = document.getElementById("ws-search-input");
    const searchClear = document.getElementById("ws-search-clear");

    if (isExternalDiscoverSource(prev)) {
      state.external[prev].search = searchInp.value;
    }

    state.discoverSource = next;
    document.querySelectorAll("#discover-source-pivot .win-seg").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.discoverSrc === next);
    });

    const meta = EXTERNAL_SOURCE_META[next];
    searchInp.placeholder = t(meta.placeholderKey, meta.placeholder);
    if (prev !== next) {
      searchInp.value = state.external[next].search || "";
      searchClear.hidden = searchInp.value.length === 0;
    }

    if (!state.external[next].loaded && !state.external[next].loading) {
      fetchExternalSource(next, 1);
    }

    renderDiscover();
  }

  function renderDiscover() {
    const searchInp = document.getElementById("ws-search-input");
    if (searchInp) {
      const meta = EXTERNAL_SOURCE_META[state.discoverSource];
      if (meta) searchInp.placeholder = t(meta.placeholderKey, meta.placeholder);
    }
    if (isExternalDiscoverSource(state.discoverSource)) {
      renderExternalSource(state.discoverSource);
    }
  }

  function renderExternalSource(src) {
    const ext = state.external[src];
    const meta = EXTERNAL_SOURCE_META[src];
    if (!ext || !meta) return;

    const loading = document.getElementById("ws-loading");
    const grid = document.getElementById("ws-grid");
    const empty = document.getElementById("ws-empty");
    const emptyTitle = document.getElementById("ws-empty-title");
    const emptySub = document.getElementById("ws-empty-sub");
    const retryBtn = document.getElementById("ws-btn-retry");

    loading.textContent = t(meta.loadingKey, meta.loadingText);
    loading.hidden = !ext.loading;
    document.getElementById("ws-prev").disabled = ext.loading || ext.page <= 1;
    document.getElementById("ws-next").disabled = ext.loading || ext.page >= ext.totalPages;
    document.getElementById("ws-page-label").textContent =
      ext.totalCount > 0
        ? t("common.pageWithTotal", "Page {page} / {totalPages} ({total})", {
          page: ext.page,
          totalPages: Math.min(ext.totalPages, 999),
          total: formatCount(ext.totalCount),
        })
        : ext.totalPages > 1
          ? t("common.pageOf", "Page {page} / {totalPages}", {
            page: ext.page,
            totalPages: Math.min(ext.totalPages, 999),
          })
          : t("common.page", "Page {page}", { page: ext.page });

    grid.innerHTML = "";
    if (ext.loading) {
      empty.hidden = true;
      if (retryBtn) retryBtn.hidden = true;
      renderExternalInspector(src);
      return;
    }

    if (ext.error) {
      empty.hidden = false;
      emptyTitle.textContent = t("discover.errorLoad", "Could not load {source}", { source: meta.label });
      emptySub.textContent = ext.error;
      if (retryBtn) retryBtn.hidden = false;
      renderExternalInspector(src);
      return;
    }

    if (retryBtn) retryBtn.hidden = true;
    empty.hidden = ext.items.length > 0;
    if (ext.items.length === 0) {
      emptyTitle.textContent = t(meta.emptyTitleKey, meta.emptyTitle);
      emptySub.textContent = t(meta.emptySubKey, meta.emptySub);
    }

    const frag = document.createDocumentFragment();
    for (const item of ext.items) {
      const card = document.createElement("div");
      card.className = "wp-card";
      if (item.id === ext.selectedId) card.classList.add("is-selected");
      card.tabIndex = 0;

      if (item.previewUrl) {
        const img = document.createElement("img");
        img.className = "wp-card-img";
        img.loading = "lazy";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.src = item.previewUrl;
        img.alt = item.title;
        card.appendChild(img);
      } else {
        const ph = document.createElement("div");
        ph.className = "wp-card-placeholder";
        ph.textContent = item.wallpaperType ? typeLabel(item.wallpaperType) : t("type.media", "Media");
        card.appendChild(ph);
      }

      const footer = document.createElement("div");
      footer.className = "wp-card-footer";
      if (item.installed) {
        const dot = document.createElement("span");
        dot.className = "card-live-dot";
        dot.title = t("discover.downloadedInInstalled", "Downloaded in Installed");
        footer.appendChild(dot);
      }
      const titleEl = document.createElement("div");
      titleEl.className = "wp-card-title";
      titleEl.textContent = item.title;
      footer.appendChild(titleEl);
      card.appendChild(footer);

      card.addEventListener("click", () => {
        if (ext.selectedId !== item.id) {
          ext.selectedId = item.id;
          for (const el of grid.children) {
            el.classList.toggle("is-selected", el === card);
          }
          renderExternalInspector(src);
        }
        openDiscoverInspectorPopup();
      });

      card.addEventListener("dblclick", () => {
        ext.selectedId = item.id;
        triggerExternalPrimaryAction(item);
      });

      frag.appendChild(card);
    }
    grid.appendChild(frag);
    renderExternalInspector(src);
  }

  function renderExternalInspector(src) {
    const ext = state.external[src];
    const meta = EXTERNAL_SOURCE_META[src];
    const empty = document.getElementById("ws-insp-empty");
    const body = document.getElementById("ws-insp-body");
    const item = ext && ext.items.find((i) => i.id === ext.selectedId);

    if (!item) {
      empty.hidden = false;
      body.hidden = true;
      empty.querySelector(".inspector-empty-title").textContent = meta ? meta.label : t("discover.discover", "Get Now");
      empty.querySelector("p").textContent = t("discover.selectToDownload", "Select any wallpaper to inspect details and download with 1 click.");
      return;
    }

    empty.hidden = true;
    body.hidden = false;

    const img = document.getElementById("ws-insp-preview");
    img.referrerPolicy = "no-referrer";
    if (img.src !== item.previewUrl) img.src = item.previewUrl;
    img.alt = item.title;
    document.getElementById("ws-insp-title").textContent = item.title;
    document.getElementById("ws-insp-type").textContent = item.wallpaperType ? typeLabel(item.wallpaperType) : typeLabel("Video");

    const resEl = document.getElementById("ws-insp-res");
    if (item.resolution) {
      resEl.hidden = false;
      resEl.textContent = item.resolution;
    } else {
      resEl.hidden = true;
    }

    document.getElementById("ws-insp-size").textContent =
      item.fileSizeBytes > 0 ? formatBytes(item.fileSizeBytes) : (item.license || t("common.free", "Free"));
    document.getElementById("ws-insp-subs").textContent =
      item.installed ? t("common.downloaded", "Downloaded") : (item.license || t("common.free", "Free"));
    document.getElementById("ws-insp-desc").textContent = item.description || "";
    document.getElementById("ws-insp-id").textContent =
      `${item.author || meta.label} · ${item.license || t("common.open", "Open")} · ${t("common.idValue", "ID: {id}", { id: item.id })}`;

    const tagsEl = document.getElementById("ws-insp-tags");
    tagsEl.innerHTML = "";
    for (const tag of item.tags || []) {
      const chip = document.createElement("span");
      chip.className = "meta-chip";
      chip.textContent = tag;
      tagsEl.appendChild(chip);
    }

    const subBtn = document.getElementById("ws-btn-subscribe");
    const browserBtn = document.getElementById("ws-btn-browser");
    const hint = document.getElementById("ws-insp-hint");
    const isDownloading = state.downloadingExternalIds.has(item.id);

    browserBtn.hidden = !item.sourceUrl;
    browserBtn.textContent = t("discover.source", "Source");

    subBtn.disabled = isDownloading;
    if (isDownloading) {
      const prog = state.externalDownloadProgress.get(item.id);
      subBtn.textContent = prog && prog.percent > 0 && prog.stage === "downloading"
        ? t("common.downloadingPctEllipsis", "Downloading {pct}%…", { pct: prog.percent })
        : t("common.downloading", "Downloading…");
      hint.textContent = t("discover.hintSaving", "Saving to your local library — it will apply on your desktop automatically once ready.");
    } else if (item.installed) {
      subBtn.textContent = t("discover.applyInstalled", "Apply Installed Wallpaper");
      hint.textContent = t("discover.hintSavedLocally", "Saved locally in your Installed library — works offline with zero re-downloading.");
    } else {
      subBtn.textContent = t("discover.downloadApply", "Download & Apply");
      hint.textContent = t("discover.hintDownloadsFrom", "Downloads from {source} ({license}).", {
        source: meta.label,
        license: item.license || t("common.openLicense", "Open License"),
      });
    }
    renderExternalDownloadProgress(src);
  }

  function externalStageText(prog, item) {
    switch (prog && prog.stage) {
      case "connecting":
        return t("download.stage.connecting", "Connecting to media server…");
      case "downloading":
        return t("download.stage.downloading", "Downloading wallpaper…");
      case "saving":
        return t("download.stage.saving", "Finalizing & launching wallpaper…");
      default:
        return (prog && prog.message) || t("common.downloading", "Downloading…");
    }
  }

  function renderExternalDownloadProgress(src) {
    const box = document.getElementById("ws-dl-progress");
    if (!box) return;
    const ext = state.external[src];
    const item = ext && ext.items.find((i) => i.id === ext.selectedId);
    const active = Boolean(item && state.downloadingExternalIds.has(item.id));
    box.hidden = !active;
    if (!active) return;

    const prog = state.externalDownloadProgress.get(item.id) || {
      stage: "connecting",
      percent: 0,
      downloadedBytes: 0,
      totalBytes: item.fileSizeBytes || 0,
      message: t("common.connecting", "Connecting…"),
    };
    const isIndet = prog.stage === "connecting" || (prog.stage === "downloading" && !prog.totalBytes);
    const pct = Math.max(0, Math.min(100, Number(prog.percent || 0)));

    document.getElementById("ws-dl-stage").textContent = externalStageText(prog, item);
    document.getElementById("ws-dl-pct").textContent = isIndet ? "…" : `${pct}%`;
    const fill = document.getElementById("ws-dl-fill");
    fill.classList.toggle("is-indeterminate", isIndet);
    fill.style.width = `${pct}%`;

    const downloadedSize = formatBytes(prog.downloadedBytes);
    const bytesText = prog.stage === "saving"
      ? t("download.writing", "Writing project metadata & launching…")
      : prog.totalBytes > 0
        ? `${downloadedSize} / ${formatBytes(prog.totalBytes)}`
        : (prog.downloadedBytes > 0
          ? t("update.downloaded", "{size} downloaded", { size: downloadedSize })
          : t("download.establishing", "Establishing secure connection…"));
    document.getElementById("ws-dl-bytes").textContent = bytesText;

    const subBtn = document.getElementById("ws-btn-subscribe");
    if (subBtn && subBtn.disabled) {
      subBtn.textContent = prog.stage === "saving"
        ? t("common.applying", "Applying…")
        : (!isIndet && pct > 0
          ? t("common.downloadingPctEllipsis", "Downloading {pct}%…", { pct })
          : t("common.downloading", "Downloading…"));
    }
  }

  function triggerExternalPrimaryAction(item) {
    if (!item || state.downloadingExternalIds.has(item.id)) return;
    if (item.installed) {
      const local = state.library.find((w) => w.id === item.id);
      if (local) {
        state.selectedKey = local.key;
        post({
          cmd: "applyWallpaper",
          path: local.path,
          title: local.title,
          save_default: true,
        });
        return;
      }
    }
    state.downloadingExternalIds.add(item.id);
    state.externalDownloadProgress.set(item.id, {
      id: item.id,
      stage: "connecting",
      percent: 0,
      downloadedBytes: 0,
      totalBytes: item.fileSizeBytes || 0,
      message: t("download.stage.connecting", "Connecting to media server…"),
    });
    if (isExternalDiscoverSource(state.discoverSource)) {
      renderExternalInspector(state.discoverSource);
    }
    post({ cmd: "downloadExternalWallpaper", item, apply: true });
  }

  function isStaticWallpaper(w) {
    return String((w && w.wallpaperType) || "").toLowerCase() === "image";
  }

  function renderMediaModeCounts() {
    const scope = state.view === "favorites"
      ? state.library.filter((w) => w.isFavorite)
      : state.library;
    let staticCount = 0;
    for (const w of scope) {
      if (isStaticWallpaper(w)) staticCount += 1;
    }
    const videoCount = scope.length - staticCount;
    const videoEl = document.getElementById("count-video");
    const staticEl = document.getElementById("count-static");
    if (videoEl) videoEl.textContent = String(videoCount);
    if (staticEl) staticEl.textContent = String(staticCount);
  }

  function renderNavCounts() {
    document.getElementById("nav-count").textContent = String(state.library.length);
    const favCount = state.library.filter((w) => w.isFavorite).length;
    document.getElementById("nav-fav-count").textContent = String(favCount);
    renderMediaModeCounts();
  }

  function renderTopLiveStatus() {
    const btnPause = document.getElementById("btn-pause");
    const btnMute = document.getElementById("btn-mute");
    const btnReload = document.getElementById("btn-reload");
    const iconPause = document.getElementById("icon-pause");

    const hasActive = Boolean(state.status.activePath);

    btnPause.disabled = !hasActive;
    btnReload.disabled = !hasActive;
    btnPause.classList.toggle("is-active", Boolean(state.status.paused));
    btnMute.classList.toggle("is-active", Boolean(state.status.muted));

    if (state.status.paused) {
      iconPause.innerHTML = '<path d="M3.5 2L12 7L3.5 12V2Z"/>';
    } else {
      iconPause.innerHTML = '<rect x="3" y="2.2" width="2.8" height="9.6" rx="0.8"/><rect x="8.2" y="2.2" width="2.8" height="9.6" rx="0.8"/>';
    }
  }

  function extractSearchWorkshopId(raw) {
    const s = String(raw || "").trim();
    if (/^\d{6,15}$/.test(s)) return s;
    const m = s.match(/(?:[?&]id=|communityfilepage\/)(\d{6,15})/i);
    return m ? m[1] : null;
  }

  function getFilteredLibrary() {
    const rawQ = state.search.trim();
    const q = rawQ.toLowerCase();
    const idQ = extractSearchWorkshopId(rawQ);
    const f = state.libFilters;
    const favoritesOnly = state.view === "favorites";
    const list = state.library.filter((w) => {
      if (favoritesOnly && !w.isFavorite) return false;
      // Direct Workshop ID / Steam URL search matches by ID or folder path regardless of tag/type filters.
      if (idQ) {
        const hayId = `${w.id || ""} ${w.workshopId || ""} ${w.path || ""} ${w.title || ""}`.toLowerCase();
        return hayId.includes(idQ);
      }
      if (state.mediaMode === "static") {
        if (!isStaticWallpaper(w)) return false;
      } else if (isStaticWallpaper(w)) {
        return false;
      }
      if (f.audioOnly && !w.audioReactive) return false;
      if (f.mediaOnly && !w.mediaIntegration) return false;
      if (f.customizableOnly && (!w.properties || w.properties.length === 0)) return false;
      if (f.hideAnime && (w.tags || []).some((t) => String(t).toLowerCase() === "anime")) return false;
      if (f.types.size > 0 && f.types.size < LIB_TYPES.length && !f.types.has(w.wallpaperType)) return false;
      if (f.ratings.size < WE_RATINGS.length) {
        const rating = w.contentRating || "Everyone";
        if (!f.ratings.has(rating)) return false;
      }
      if (f.tags.size > 0) {
        const wtags = (w.tags || []).map((t) => t.toLowerCase());
        const hit = [...f.tags].some((t) => wtags.includes(t.toLowerCase()));
        if (!hit) return false;
      }
      if (q) {
        const hay = `${w.title} ${w.id} ${w.workshopId || ""} ${w.path || ""} ${w.wallpaperType} ${w.source} ${(w.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sortBy === "type") return a.wallpaperType.localeCompare(b.wallpaperType) || a.title.localeCompare(b.title);
      if (state.sortBy === "source") return a.source.localeCompare(b.source) || a.title.localeCompare(b.title);
      return a.title.localeCompare(b.title);
    });
    return list;
  }

  // Persistent DOM cache keyed by stable wallpaper key (`wp_<16-hex>`) so adding/updating
  // wallpapers while the app is open NEVER tears down, reloads, or scrambles existing thumbnails.
  const libraryCardCache = new Map();
  let hoveredAnimCard = null;
  let hoverAnimTimer = null;

  function stopHoverAnimation(card) {
    if (hoverAnimTimer) {
      clearTimeout(hoverAnimTimer);
      hoverAnimTimer = null;
    }
    const target = card || hoveredAnimCard;
    if (!target) return;
    const refs = target._refs;
    if (refs && refs.img && refs.thumbUrl && refs.img.src !== refs.thumbUrl) {
      refs.img.src = refs.thumbUrl;
    }
    if (hoveredAnimCard === target) hoveredAnimCard = null;
  }

  function updateCardSelection(prevKey, nextKey) {
    if (prevKey && prevKey !== nextKey) {
      const oldCard = libraryCardCache.get(prevKey);
      if (oldCard) oldCard.classList.remove("is-selected");
    }
    if (nextKey) {
      const newCard = libraryCardCache.get(nextKey);
      if (newCard) newCard.classList.add("is-selected");
    }
  }

  function createWallpaperCard(wp) {
    const card = document.createElement("div");
    card.className = "wp-card";
    card.dataset.wpKey = wp.key;
    card.tabIndex = 0;

    const mediaSlot = document.createElement("div");
    mediaSlot.className = "wp-card-media-slot";
    card.appendChild(mediaSlot);

    const favBtn = document.createElement("button");
    favBtn.className = "card-fav-btn";
    favBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 2.2L9.75 5.75L13.7 6.32L10.85 9.1L11.52 13.02L8 11.17L4.48 13.02L5.15 9.1L2.3 6.32L6.25 5.75L8 2.2Z" stroke-linejoin="round"/></svg>';
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const cur = card._wpData;
      if (cur) post({ cmd: "toggleFavorite", path: cur.path });
    });
    card.appendChild(favBtn);

    const footer = document.createElement("div");
    footer.className = "wp-card-footer";
    const liveDot = document.createElement("span");
    liveDot.className = "card-live-dot";
    liveDot.hidden = true;
    footer.appendChild(liveDot);
    const titleEl = document.createElement("div");
    titleEl.className = "wp-card-title";
    footer.appendChild(titleEl);
    card.appendChild(footer);

    // Animate GIF previews ONLY on the single card currently hovered (after 140ms debounce
    // so rapid scrolling across 100+ cards never triggers unnecessary GIF decodes).
    card.addEventListener("mouseenter", () => {
      const cur = card._wpData;
      const refs = card._refs;
      if (!cur || !cur.previewIsAnimated || !cur.previewUrl || !refs || !refs.img) return;
      stopHoverAnimation();
      hoverAnimTimer = setTimeout(() => {
        hoverAnimTimer = null;
        if (card.matches(":hover") && card._refs && card._refs.img && cur.previewUrl) {
          hoveredAnimCard = card;
          card._refs.img.src = cur.previewUrl;
        }
      }, 140);
    });
    card.addEventListener("mouseleave", () => {
      if (hoverAnimTimer) {
        clearTimeout(hoverAnimTimer);
        hoverAnimTimer = null;
      }
      if (hoveredAnimCard === card) {
        stopHoverAnimation(card);
      }
    });

    card.addEventListener("click", () => {
      const cur = card._wpData;
      if (!cur) return;
      if (state.selectedKey !== cur.key) {
        const prevKey = state.selectedKey;
        state.selectedKey = cur.key;
        resetDraftFromSelected();
        updateCardSelection(prevKey, cur.key);
      }
      renderInspector();
      openInspectorPopup();
    });

    card.addEventListener("dblclick", () => {
      const cur = card._wpData;
      if (cur) {
        const prevKey = state.selectedKey;
        state.selectedKey = cur.key;
        updateCardSelection(prevKey, cur.key);
        applySelectedWallpaper(true);
      }
    });

    card.addEventListener("contextmenu", (e) => {
      const cur = card._wpData;
      if (!cur) return;
      e.preventDefault();
      e.stopPropagation();
      const prevKey = state.selectedKey;
      state.selectedKey = cur.key;
      state.ctxTargetKey = cur.key;
      resetDraftFromSelected();
      updateCardSelection(prevKey, cur.key);
      renderInspector();
      openContextMenu(e.clientX, e.clientY, cur);
    });

    card._refs = {
      mediaSlot,
      favBtn,
      liveDot,
      titleEl,
      img: null,
      thumbUrl: null,
      previewUrl: null,
      placeholderType: null,
    };
    return card;
  }

  function syncWallpaperCard(card, wp, activeNorm) {
    card._wpData = wp;
    const { mediaSlot, favBtn, liveDot, titleEl } = card._refs;
    card.classList.toggle("is-selected", wp.key === state.selectedKey);

    const staticUrl = wp.previewThumbUrl || wp.previewUrl || null;
    if (staticUrl) {
      if (card._refs.thumbUrl !== staticUrl) {
        if (hoveredAnimCard === card) stopHoverAnimation(card);
        mediaSlot.innerHTML = "";
        const img = document.createElement("img");
        img.className = "wp-card-img";
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = wp.title;
        img.addEventListener("error", () => {
          if (!img.dataset.retried) {
            img.dataset.retried = "1";
            setTimeout(() => {
              if (card._refs.thumbUrl === staticUrl) {
                const sep = staticUrl.includes("?") ? "&" : "?";
                img.src = `${staticUrl}${sep}r=${Date.now()}`;
              }
            }, 1200);
          }
        });
        img.src = staticUrl;
        mediaSlot.appendChild(img);
        card._refs.img = img;
        card._refs.thumbUrl = staticUrl;
        card._refs.previewUrl = wp.previewUrl || null;
        card._refs.placeholderType = null;
      } else {
        card._refs.previewUrl = wp.previewUrl || null;
      }
    } else if (card._refs.placeholderType !== wp.wallpaperType || card._refs.thumbUrl !== null) {
      if (hoveredAnimCard === card) stopHoverAnimation(card);
      mediaSlot.innerHTML = "";
      const ph = document.createElement("div");
      ph.className = "wp-card-placeholder";
      ph.textContent = typeLabel(wp.wallpaperType);
      mediaSlot.appendChild(ph);
      card._refs.img = null;
      card._refs.thumbUrl = null;
      card._refs.previewUrl = null;
      card._refs.placeholderType = wp.wallpaperType;
    }

    favBtn.classList.toggle("is-fav", Boolean(wp.isFavorite));
    favBtn.title = wp.isFavorite
      ? t("inspector.removeFavorite", "Remove from Favorites")
      : t("inspector.addFavorite", "Add to Favorites");

    const isLive = Boolean(activeNorm && wp.normKey === activeNorm && state.status.state !== "stopped");
    liveDot.hidden = !isLive;
    liveDot.className = "card-live-dot" + (state.status.paused ? " is-paused" : "");
    if (titleEl.textContent !== wp.title) {
      titleEl.textContent = wp.title;
    }
  }

  function renderGrid() {
    renderMediaModeCounts();
    const grid = document.getElementById("wallpaper-grid");
    const empty = document.getElementById("empty-state");
    const emptyTitle = document.getElementById("empty-title");
    const emptySub = document.getElementById("empty-sub");
    const items = getFilteredLibrary();
    const activeNorm = normPath(state.status.activePath);

    grid.className = `wallpaper-grid is-${state.density}`;
    empty.hidden = items.length > 0;
    if (items.length === 0) {
      if (state.view === "favorites") {
        emptyTitle.textContent = t("library.noFavoritesTitle", "No favorite wallpapers yet");
        emptySub.textContent = t("library.noFavoritesSub", "Hover any wallpaper tile and click the star icon to pin favorites.");
      } else {
        emptyTitle.textContent = t("library.noMatchTitle", "No wallpapers match this filter");
        emptySub.textContent = t("library.noMatchSub", "Adjust your search or Filter Results settings.");
      }
    }

    // Prune cache entries for wallpapers removed from the library entirely.
    const allLibraryKeys = new Set(state.library.map((w) => w.key));
    for (const cachedKey of [...libraryCardCache.keys()]) {
      if (!allLibraryKeys.has(cachedKey)) {
        const el = libraryCardCache.get(cachedKey);
        if (el && el.parentNode === grid) grid.removeChild(el);
        libraryCardCache.delete(cachedKey);
      }
    }

    // Reconcile visible cards in exact sorted order without recreating existing <img> nodes.
    const visibleKeys = new Set(items.map((w) => w.key));
    for (let child = grid.firstElementChild; child; ) {
      const next = child.nextElementSibling;
      if (!visibleKeys.has(child.dataset.wpKey)) {
        grid.removeChild(child);
      }
      child = next;
    }

    let cursor = grid.firstElementChild;
    for (const wp of items) {
      let card = libraryCardCache.get(wp.key);
      if (!card) {
        card = createWallpaperCard(wp);
        libraryCardCache.set(wp.key, card);
      }
      syncWallpaperCard(card, wp, activeNorm);
      if (card === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        grid.insertBefore(card, cursor);
      }
    }
  }

  function wallpaperDeleteActionMeta(wp) {
    if (wp.isDeletable) {
      return {
        action: "deleteFromDisk",
        label: t("ctx.deleteFromDisk", "Delete"),
      };
    }
    if (wp.isImported) {
      return {
        action: "removeImported",
        label: t("ctx.removeFromLibrary", "Remove from Library"),
      };
    }
    return {
      action: "hideFromLibrary",
      label: t("ctx.hideFromLibrary", "Hide from Library"),
    };
  }

  function triggerWallpaperDeleteOrRemove(wp) {
    if (!wp) return;
    const meta = wallpaperDeleteActionMeta(wp);
    if (meta.action === "deleteFromDisk") {
      if (window.confirm(t("ctx.confirmDelete", "Permanently delete \"{title}\" from disk?", { title: wp.title }))) {
        post({ cmd: "deleteDownloadedWallpaper", path: wp.path });
      }
    } else if (meta.action === "removeImported") {
      post({ cmd: "removeImported", path: wp.path });
    } else {
      post({ cmd: "hideWallpaper", path: wp.path });
    }
  }

  function openContextMenu(x, y, wp) {
    closeImportMenu();
    const menu = document.getElementById("ctx-menu");
    document.getElementById("ctx-fav-label").textContent = wp.isFavorite
      ? t("inspector.removeFavorite", "Remove from Favorites")
      : t("inspector.addFavorite", "Add to Favorites");
    document.getElementById("ctx-remove-btn").hidden = !wp.isImported;
    const delBtn = document.getElementById("ctx-delete-btn");
    if (delBtn) delBtn.hidden = !wp.isDeletable;
    const hideBtn = document.getElementById("ctx-hide-btn");
    if (hideBtn) hideBtn.hidden = Boolean(wp.isDeletable || wp.isImported);

    const plWrap = document.getElementById("ctx-playlists-wrap");
    if (plWrap) {
      plWrap.innerHTML = "";
      if (state.playlistsDraft.length > 0) {
        plWrap.hidden = false;
        const hdr = document.createElement("div");
        hdr.className = "ctx-playlists-label";
        hdr.textContent = t("ctx.playlists", "Playlists");
        plWrap.appendChild(hdr);
        for (const pl of state.playlistsDraft) {
          const inPl = (pl.items || []).includes(wp.normKey);
          const itemBtn = document.createElement("button");
          itemBtn.className = "ctx-item";
          itemBtn.dataset.action = "togglePlaylist";
          itemBtn.dataset.playlistId = pl.id;
          itemBtn.textContent = `${inPl ? "✓ " : "+ "}${pl.name}`;
          plWrap.appendChild(itemBtn);
        }
      } else {
        plWrap.hidden = true;
      }
    }

    menu.hidden = false;
    const mw = menu.offsetWidth || 210;
    const mh = menu.offsetHeight || 220;
    menu.style.left = `${Math.max(6, Math.min(x, window.innerWidth - mw - 8))}px`;
    menu.style.top = `${Math.max(6, Math.min(y, window.innerHeight - mh - 8))}px`;
  }

  function closeContextMenu() {
    document.getElementById("ctx-menu").hidden = true;
    state.ctxTargetKey = null;
  }

  function openInspectorPopup() {
    const panel = document.getElementById("inspector");
    const backdrop = document.getElementById("inspector-backdrop");
    if (panel) panel.classList.add("is-open");
    if (backdrop) backdrop.hidden = false;
  }

  function closeInspectorPopup() {
    const panel = document.getElementById("inspector");
    const backdrop = document.getElementById("inspector-backdrop");
    if (panel) panel.classList.remove("is-open");
    if (backdrop) backdrop.hidden = true;
  }

  function openDiscoverInspectorPopup() {
    const panel = document.getElementById("ws-inspector");
    const backdrop = document.getElementById("ws-inspector-backdrop");
    if (panel) panel.classList.add("is-open");
    if (backdrop) backdrop.hidden = false;
  }

  function closeDiscoverInspectorPopup() {
    const panel = document.getElementById("ws-inspector");
    const backdrop = document.getElementById("ws-inspector-backdrop");
    if (panel) panel.classList.remove("is-open");
    if (backdrop) backdrop.hidden = true;
  }

  function closeImportMenu() {
    document.getElementById("import-menu").hidden = true;
    const btn = document.getElementById("btn-import");
    if (btn) {
      btn.classList.remove("is-open", "is-active");
      btn.setAttribute("aria-expanded", "false");
    }
  }

  function populateMonitorScopeSelect(sel, desiredValue, globalDefault, markDefault) {
    if (!sel) return;
    sel.innerHTML = "";
    const defKey = globalDefault || "default";
    const allOpt = document.createElement("option");
    allOpt.value = "default";
    allOpt.textContent = markDefault && defKey === "default"
      ? t("displays.allDisplaysDefault", "All Displays (Default)")
      : t("displays.allDisplays", "All Displays");
    sel.appendChild(allOpt);
    for (const m of state.monitors) {
      const opt = document.createElement("option");
      opt.value = m.deviceName;
      const isDef = markDefault && defKey === m.deviceName;
      opt.textContent = `${m.label}${m.isPrimary ? ` (${t("displays.primary", "Primary")})` : ""}${isDef ? ` (${t("displays.default", "Default")})` : ""} · ${m.width}×${m.height}`;
      sel.appendChild(opt);
    }
    const hasDesired = [...sel.options].some((o) => o.value === desiredValue);
    const hasDef = [...sel.options].some((o) => o.value === defKey);
    sel.value = hasDesired ? desiredValue : (hasDef ? defKey : "default");
  }

  function renderInspector() {
    const empty = document.getElementById("inspector-empty");
    const body = document.getElementById("inspector-body");
    const wp = selectedWallpaper();

    if (!wp) {
      empty.hidden = false;
      body.hidden = true;
      return;
    }

    empty.hidden = true;
    body.hidden = false;

    const img = document.getElementById("insp-preview");
    const fb = document.getElementById("insp-preview-fallback");
    const staticSrc = wp.previewThumbUrl || wp.previewUrl || null;
    if (staticSrc) {
      img.hidden = false;
      fb.hidden = true;
      img.dataset.staticSrc = staticSrc;
      img.dataset.animSrc = wp.previewIsAnimated && wp.previewUrl ? wp.previewUrl : "";
      const wantSrc = img.matches(":hover") && img.dataset.animSrc ? img.dataset.animSrc : staticSrc;
      if (img.src !== wantSrc) img.src = wantSrc;
      img.alt = wp.title;
      if (!img.dataset.hoverBound) {
        img.dataset.hoverBound = "1";
        img.addEventListener("mouseenter", () => {
          if (img.dataset.animSrc && img.src !== img.dataset.animSrc) img.src = img.dataset.animSrc;
        });
        img.addEventListener("mouseleave", () => {
          if (img.dataset.staticSrc && img.src !== img.dataset.staticSrc) img.src = img.dataset.staticSrc;
        });
      }
    } else {
      img.hidden = true;
      fb.hidden = false;
    }

    document.getElementById("btn-insp-fav").classList.toggle("is-fav", Boolean(wp.isFavorite));
    document.getElementById("insp-title").textContent = wp.title;
    document.getElementById("insp-type").textContent = typeLabel(wp.wallpaperType);
    document.getElementById("insp-source").textContent = sourceLabel(wp.source);
    const weWarn = document.getElementById("wp-we-assets-warn");
    if (weWarn) {
      weWarn.hidden = !(wp.wallpaperType === "Scene" && !state.weInstalled);
    }
    document.getElementById("insp-audio-badge").hidden = !wp.audioReactive;
    document.getElementById("insp-media-badge").hidden = !wp.mediaIntegration;

    const monSel = document.getElementById("insp-monitor");
    const globalDef = (state.settings && state.settings.defaultMonitor) || "default";
    const desiredMon = state.inspectorMonitorOverridden && monSel.value ? monSel.value : globalDef;
    populateMonitorScopeSelect(monSel, desiredMon, globalDef, true);

    const activeNorm = normPath(state.status.activePath);
    const isRunningThis = activeNorm && activeNorm === wp.normKey && state.status.state !== "stopped";
    document.getElementById("btn-apply").textContent = isRunningThis
      ? t("inspector.reapplyWallpaper", "Re-apply")
      : t("inspector.applyWallpaper", "Apply");
    document.getElementById("btn-stop").disabled = state.status.state === "stopped";
    const inspDelBtn = document.getElementById("btn-insp-delete");
    if (inspDelBtn) {
      const delMeta = wallpaperDeleteActionMeta(wp);
      inspDelBtn.title = delMeta.label;
      inspDelBtn.setAttribute("aria-label", delMeta.label);
    }

    renderWallpaperAudioControl(wp);
    renderWallpaperDisplayControl(wp);
    renderWallpaperPlaylistControl(wp);
    renderPropertiesEditor(wp);
  }

  function renderWallpaperDisplayControl(wp) {
    const card = document.getElementById("wp-display-card");
    if (card) {
      const supportsDisplay =
        wp.wallpaperType === "Scene" ||
        wp.wallpaperType === "Video" ||
        wp.wallpaperType === "Web" ||
        wp.wallpaperType === "Live2D" ||
        wp.wallpaperType === "Preset";
      card.hidden = !supportsDisplay;
      if (supportsDisplay) {
        const alignSel = document.getElementById("wp-alignment");
        const align = wp.alignment || (wp.wallpaperType === "Live2D" ? "contain" : "cover");

        alignSel.value = align;
      }
    }

    const colorCard = document.getElementById("wp-color-card");
    if (!colorCard) return;
    const supportsColor =
      wp.wallpaperType === "Scene" ||
      wp.wallpaperType === "Video" ||
      wp.wallpaperType === "Web" ||
      wp.wallpaperType === "Preset";
    colorCard.hidden = !supportsColor;
    if (!supportsColor) return;

    const sat = Number(wp.saturation != null ? wp.saturation : 1.0);
    const hue = Number(wp.hue != null ? wp.hue : 0.0);
    const bri = Number(wp.brightness != null ? wp.brightness : 1.0);
    const con = Number(wp.contrast != null ? wp.contrast : 1.0);
    const gam = Number(wp.gamma != null ? wp.gamma : 1.0);

    const setRange = (id, valId, value, fmt) => {
      const el = document.getElementById(id);
      const out = document.getElementById(valId);
      if (!el || !out) return;
      el.value = String(value);
      out.textContent = fmt(value);
      updateSliderFill(el);
    };
    setRange("wp-saturation", "wp-saturation-val", sat, (v) => `${Math.round(v * 100)}%`);
    setRange("wp-hue", "wp-hue-val", hue, (v) => `${Math.round(v)}°`);
    setRange("wp-brightness", "wp-brightness-val", bri, (v) => `${Math.round(v * 100)}%`);
    setRange("wp-contrast", "wp-contrast-val", con, (v) => `${Math.round(v * 100)}%`);
    setRange("wp-gamma", "wp-gamma-val", gam, (v) => v.toFixed(2));

    const modified =
      Math.abs(sat - 1.0) > 0.005 ||
      Math.abs(hue) > 0.5 ||
      Math.abs(bri - 1.0) > 0.005 ||
      Math.abs(con - 1.0) > 0.005 ||
      Math.abs(gam - 1.0) > 0.005;
    if (modified) colorCard.open = true;
    const resetBtn = document.getElementById("btn-wp-color-reset");
    if (resetBtn) resetBtn.disabled = !modified;
  }

  function renderWallpaperPlaylistControl(wp) {
    const card = document.getElementById("wp-playlist-card");
    if (!card) return;
    if (!state.playlistsDraft || state.playlistsDraft.length === 0) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const sel = document.getElementById("wp-playlist-select");
    const btn = document.getElementById("btn-wp-playlist-toggle");
    const prevId = sel.value;
    sel.innerHTML = "";
    for (const pl of state.playlistsDraft) {
      const opt = document.createElement("option");
      opt.value = pl.id;
      opt.textContent = pl.name;
      sel.appendChild(opt);
    }
    if (state.playlistsDraft.some((p) => p.id === prevId)) {
      sel.value = prevId;
    } else if (state.activePlaylistIdDraft && state.playlistsDraft.some((p) => p.id === state.activePlaylistIdDraft)) {
      sel.value = state.activePlaylistIdDraft;
    }
    syncInspectorPlaylistButton(wp);
  }

  function syncInspectorPlaylistButton(wp) {
    const sel = document.getElementById("wp-playlist-select");
    const btn = document.getElementById("btn-wp-playlist-toggle");
    if (!sel || !btn || !wp) return;
    const pl = state.playlistsDraft.find((p) => p.id === sel.value);
    const inPl = pl ? (pl.items || []).includes(wp.normKey) : false;
    btn.textContent = inPl ? t("common.remove", "Remove") : t("common.add", "Add");
  }

  function toggleWallpaperInPlaylist(playlistId, wp) {
    const pl = state.playlistsDraft.find((p) => p.id === playlistId);
    if (!pl || !wp) return;
    const idx = pl.items.indexOf(wp.normKey);
    if (idx >= 0) {
      pl.items.splice(idx, 1);
    } else {
      pl.items.push(wp.normKey);
    }
    post({
      cmd: "savePlaylists",
      playlists: state.playlistsDraft,
      active_playlist_id: state.activePlaylistIdDraft,
    });
  }

  function renderWallpaperAudioControl(wp) {
    const card = document.getElementById("wp-audio-card");
    const supportsAudio = wp.wallpaperType === "Scene" || wp.wallpaperType === "Video" || wp.wallpaperType === "Web";
    card.hidden = !supportsAudio;
    if (!supportsAudio) return;

    const enabledInp = document.getElementById("wp-audio-enabled");
    const subEl = document.getElementById("wp-audio-sub");
    const volRow = document.getElementById("wp-audio-vol-row");
    const volInp = document.getElementById("wp-audio-vol");

    const globalMuted = Boolean(state.settings && state.settings.muted);
    const isEnabled = !wp.audioMuted;
    const effectiveVol = wp.audioVolume != null
      ? Number(wp.audioVolume)
      : Number((state.settings && state.settings.masterVolume != null) ? state.settings.masterVolume : 100);

    enabledInp.checked = isEnabled;
    volInp.value = String(effectiveVol);
    updateSliderFill(volInp);
    volRow.classList.toggle("is-muted-row", !isEnabled);

    if (wp.audioMuted) {
      subEl.textContent = t("inspector.audioMuted", "Muted for this wallpaper");
    } else if (globalMuted) {
      subEl.textContent = t("inspector.audioGlobalMuted", "Global audio is muted in toolbar");
    } else if (wp.audioVolume != null) {
      subEl.textContent = t("inspector.audioCustomVolume", "Custom wallpaper volume ({volume}%)", {
        volume: effectiveVol,
      });
    } else {
      subEl.textContent = t("inspector.audioSub", "Enable music & sound effects");
    }
  }

  // Apply property edits as soon as a control is committed, like Wallpaper Engine does. Waiting for
  // "Apply Changes" lost them: any state push in between resets the draft.
  function commitProps(wp) {
    const overrides = { ...state.draftProps };
    clearTimeout(state.propsCommitTimer);
    state.propsCommitTimer = setTimeout(() => {
      post({ cmd: "saveWallpaperProperties", path: wp.path, overrides, apply_now: true });
    }, 120);
  }

  function renderPropertiesEditor(wp) {
    const list = document.getElementById("props-list");
    const countEl = document.getElementById("props-count");
    const footer = document.getElementById("props-footer");
    list.innerHTML = "";

    const editableProps = wp.properties.filter((p) => p.propType !== "text");
    countEl.textContent = editableProps.length > 0
      ? t("inspector.itemsCount", "{count} items", { count: editableProps.length })
      : "";


    footer.hidden = editableProps.length === 0;

    for (const prop of wp.properties) {
      if (prop.propType === "text") {
        const h = document.createElement("div");
        h.className = "prop-heading";
        h.textContent = prop.label;
        list.appendChild(h);
        continue;
      }

      const currentVal = Object.prototype.hasOwnProperty.call(state.draftProps, prop.key)
        ? state.draftProps[prop.key]
        : prop.defaultValue;

      const row = document.createElement("div");
      row.className = "prop-row";

      const lbl = document.createElement("div");
      lbl.className = "prop-label";
      lbl.textContent = prop.label;
      lbl.title = prop.key;
      row.appendChild(lbl);

      if (prop.propType === "bool") {
        const sw = document.createElement("label");
        sw.className = "win-toggle";
        const inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = Boolean(currentVal);
        inp.addEventListener("change", () => {
          state.draftProps[prop.key] = inp.checked;
          commitProps(wp);
        });
        const sl = document.createElement("span");
        sl.className = "win-toggle-track";
        sw.appendChild(inp);
        sw.appendChild(sl);
        row.appendChild(sw);
      } else if (prop.propType === "slider") {
        row.classList.add("is-stacked");
        const wrap = document.createElement("div");
        wrap.className = "prop-slider-wrap";
        const inp = document.createElement("input");
        inp.type = "range";
        inp.className = "win-slider";
        inp.min = prop.min != null ? String(prop.min) : "0";
        inp.max = prop.max != null ? String(prop.max) : "100";
        inp.step = prop.step != null ? String(prop.step) : "1";
        const num = Number(currentVal != null ? currentVal : (prop.min || 0));
        inp.value = String(Number.isNaN(num) ? 0 : num);
        updateSliderFill(inp);

        const readout = document.createElement("span");
        readout.className = "mono-val";
        readout.textContent = formatNum(Number(inp.value));

        inp.addEventListener("input", () => {
          const v = Number(inp.value);
          state.draftProps[prop.key] = v;
          readout.textContent = formatNum(v);
          updateSliderFill(inp);
        });
        inp.addEventListener("change", () => commitProps(wp));
        wrap.appendChild(inp);
        wrap.appendChild(readout);
        row.appendChild(wrap);
      } else if (prop.propType === "color") {
        const wrap = document.createElement("div");
        wrap.className = "color-ctrl";
        const hex = weColorToHex(String(currentVal || "1 1 1"));
        const inp = document.createElement("input");
        inp.type = "color";
        inp.value = hex;
        const code = document.createElement("span");
        code.className = "mono-val";
        code.textContent = hex.toUpperCase();
        inp.addEventListener("input", () => {
          code.textContent = inp.value.toUpperCase();
          state.draftProps[prop.key] = hexToWeColor(inp.value);
        });
        inp.addEventListener("change", () => commitProps(wp));
        wrap.appendChild(inp);
        wrap.appendChild(code);
        row.appendChild(wrap);
      } else if (prop.propType === "combo") {
        row.classList.add("is-stacked");
        const sel = document.createElement("select");
        sel.className = "win-select";
        for (const opt of prop.options) {
          const el = document.createElement("option");
          el.value = JSON.stringify(opt.value);
          el.textContent = opt.label;
          if (String(opt.value) === String(currentVal)) el.selected = true;
          sel.appendChild(el);
        }
        sel.addEventListener("change", () => {
          try { state.draftProps[prop.key] = JSON.parse(sel.value); }
          catch { state.draftProps[prop.key] = sel.value; }
          commitProps(wp);
        });
        row.appendChild(sel);
      } else {
        row.classList.add("is-stacked");
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "win-input";
        inp.value = currentVal != null ? String(currentVal) : "";
        inp.addEventListener("input", () => { state.draftProps[prop.key] = inp.value; });
        inp.addEventListener("change", () => commitProps(wp));
        row.appendChild(inp);
      }

      list.appendChild(row);
    }
  }

  function formatNum(v) { return Number.isInteger(v) ? String(v) : v.toFixed(2); }

  function renderDisplays() {
    const curMode = (state.settings && state.settings.displayMode) || "per_monitor";
    document.querySelectorAll("#display-mode-pivot .win-seg").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.displayMode === curMode);
    });
    const globalDef = (state.settings && state.settings.defaultMonitor) || "default";
    populateMonitorScopeSelect(
      document.getElementById("displays-default-monitor"),
      globalDef,
      globalDef,
      false
    );
    const canvas = document.getElementById("monitor-canvas");
    const list = document.getElementById("displays-list");
    canvas.innerHTML = "";
    list.innerHTML = "";
    if (state.monitors.length === 0) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const m of state.monitors) {
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.width);
      maxY = Math.max(maxY, m.y + m.height);
    }
    const spanW = Math.max(1, maxX - minX);
    const spanH = Math.max(1, maxY - minY);
    const pad = 28;
    const cw = Math.max(300, canvas.clientWidth || 720) - pad * 2;
    const ch = Math.max(180, canvas.clientHeight || 290) - pad * 2;
    const scale = Math.min(cw / spanW, ch / spanH);
    const offsetX = pad + (cw - spanW * scale) * 0.5;
    const offsetY = pad + (ch - spanH * scale) * 0.5;

    for (const m of state.monitors) {
      const assignedNorm = normPath(m.assignedPath);
      const wp = assignedNorm ? state.library.find((w) => w.normKey === assignedNorm) : null;

      const rect = document.createElement("div");
      rect.className = "monitor-rect" + (m.isPrimary ? " is-primary" : "");
      rect.style.left = `${Math.round(offsetX + (m.x - minX) * scale)}px`;
      rect.style.top = `${Math.round(offsetY + (m.y - minY) * scale)}px`;
      rect.style.width = `${Math.max(100, Math.round(m.width * scale))}px`;
      rect.style.height = `${Math.max(66, Math.round(m.height * scale))}px`;

      if (wp && (wp.previewThumbUrl || wp.previewUrl)) {
        const img = document.createElement("img");
        img.src = wp.previewThumbUrl || wp.previewUrl;
        img.alt = "";
        rect.appendChild(img);
      }

      const info = document.createElement("div");
      info.className = "monitor-rect-info";
      info.innerHTML = `<div class="monitor-rect-label">${m.label}${m.isPrimary ? ` · ${t("displays.primary", "Primary")}` : ""}</div>
        <div class="monitor-rect-res">${m.width}×${m.height} · ${m.dpiPercent}%</div>`;
      rect.appendChild(info);

      rect.addEventListener("click", () => {
        state.inspectorMonitorOverridden = true;
        switchView("installed");
        const sel = document.getElementById("insp-monitor");
        if (sel) sel.value = m.deviceName;
      });
      canvas.appendChild(rect);

      const card = document.createElement("div");
      card.className = "display-info-card";
      const head = document.createElement("div");
      head.className = "display-info-head";
      const titleEl = document.createElement("strong");
      titleEl.textContent = `${m.label}${m.isPrimary ? ` · ${t("displays.primary", "Primary")}` : ""}`;
      const devEl = document.createElement("span");
      devEl.className = "meta-mono";
      devEl.textContent = m.deviceName || "";
      head.append(titleEl, devEl);
      card.appendChild(head);
      const rows = [
        [t("displays.resolution", "Resolution"), `${m.width} × ${m.height}`],
        [t("displays.origin", "Origin"), `(${m.x}, ${m.y})`],
        [t("displays.dpiScale", "DPI Scale"), `${m.dpiPercent}%`],
        [
          t("displays.wallpaper", "Wallpaper"),
          wp ? wp.title : (m.assignedPath || t("common.none", "None")),
        ],
      ];
      for (const [k, v] of rows) {
        const kv = document.createElement("div");
        kv.className = "display-kv";
        const sp = document.createElement("span");
        sp.textContent = k;
        const code = document.createElement("code");
        code.textContent = v;
        kv.append(sp, code);
        card.appendChild(kv);
      }

      const plBar = document.createElement("div");
      plBar.className = "display-playlist-bar";
      const plLbl = document.createElement("div");
      plLbl.className = "display-playlist-label";
      plLbl.textContent = t("displays.playlist", "Display Playlist");
      plBar.appendChild(plLbl);
      plBar.appendChild(buildPerDisplayPlaylistControls(m, "display-playlist-controls"));
      card.appendChild(plBar);

      list.appendChild(card);
    }
  }

  function buildPerDisplayPlaylistControls(m, className) {
    const wrap = document.createElement("div");
    wrap.className = className;

    const monMap = (state.settings && state.settings.monitorPlaylists) || {};
    const cfg = monMap[m.deviceName] || {};
    const curPlaylist = cfg.playlistId || "";
    const curInterval = cfg.intervalMinutes != null ? String(cfg.intervalMinutes) : "";

    const plSel = document.createElement("select");
    plSel.className = "win-select win-select-sm";
    plSel.setAttribute("aria-label", t("displays.playlist", "Display Playlist"));

    const optInherit = document.createElement("option");
    optInherit.value = "";
    optInherit.textContent = t("displays.playlistInherit", "Global Playlist");
    plSel.appendChild(optInherit);

    const optOff = document.createElement("option");
    optOff.value = "__off__";
    optOff.textContent = t("displays.playlistOff", "Off (Manual)");
    plSel.appendChild(optOff);

    const optAll = document.createElement("option");
    optAll.value = "__all__";
    optAll.textContent = t("settings.playlists.allWallpapers", "All Wallpapers (or Favorites fallback)");
    plSel.appendChild(optAll);

    for (const pl of state.playlistsDraft) {
      const opt = document.createElement("option");
      opt.value = pl.id;
      opt.textContent = `${pl.name} (${(pl.items || []).length})`;
      plSel.appendChild(opt);
    }
    plSel.value = curPlaylist;

    const intSel = document.createElement("select");
    intSel.className = "win-select win-select-sm";
    intSel.setAttribute("aria-label", t("displays.playlistInterval", "Rotation interval"));
    const intOpts = [
      ["", t("displays.intervalInherit", "Global Timer")],
      ["0", t("settings.rotate.off", "Off")],
      ["5", t("settings.rotate.5", "Every 5 minutes")],
      ["15", t("settings.rotate.15", "Every 15 minutes")],
      ["30", t("settings.rotate.30", "Every 30 minutes")],
      ["60", t("settings.rotate.60", "Every 1 hour")],
    ];
    for (const [val, lbl] of intOpts) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = lbl;
      intSel.appendChild(opt);
    }
    intSel.value = curInterval;
    intSel.disabled = curPlaylist === "__off__";

    const commit = () => {
      const pid = plSel.value || null;
      const mins = intSel.value === "" ? null : Number(intSel.value);
      intSel.disabled = pid === "__off__";
      post({
        cmd: "setMonitorPlaylist",
        monitorKey: m.deviceName,
        playlistId: pid,
        intervalMinutes: mins,
      });
    };
    plSel.addEventListener("change", commit);
    intSel.addEventListener("change", commit);

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "win-btn btn-sm";
    nextBtn.textContent = t("displays.nextWallpaper", "Next");
    nextBtn.title = t("displays.nextWallpaperTitle", "Switch this display to the next wallpaper");
    nextBtn.disabled = curPlaylist === "__off__";
    nextBtn.addEventListener("click", () => {
      post({ cmd: "nextWallpaperForMonitor", monitorKey: m.deviceName });
    });

    wrap.append(plSel, intSel, nextBtn);
    return wrap;
  }

  function renderSettings() {
    if (!state.settings) return;
    state.qualityDraft.preset = state.settings.qualityPreset || "high";
    state.qualityDraft.renderScalePercent = Number(state.settings.renderScalePercent || 100);
    state.qualityDraft.particleDensityPercent = Number(state.settings.particleDensityPercent || 100);

    document.getElementById("set-fps").value = String(state.settings.targetFps);
    syncFpsPresetButtons(state.settings.targetFps);
    syncQualityPresetButtons();
    document.getElementById("set-gpu").value = state.settings.highPerfGpu ? "high" : "low";
    const defMonVal = state.settings.defaultMonitor || "default";
    populateMonitorScopeSelect(
      document.getElementById("set-default-monitor"),
      defMonVal,
      defMonVal,
      false
    );
    document.getElementById("set-pause-fs").checked = Boolean(state.settings.pauseOnFullscreen);
    document.getElementById("set-pause-max").checked = Boolean(state.settings.pauseOnMaximized);
    document.getElementById("set-pause-bat").checked = Boolean(state.settings.pauseOnBatterySaver);
    const pauseBatteryEl = document.getElementById("set-pause-battery");
    if (pauseBatteryEl) pauseBatteryEl.checked = Boolean(state.settings.pauseOnBattery);
    const pauseFreeMemEl = document.getElementById("set-pause-free-mem");
    if (pauseFreeMemEl) pauseFreeMemEl.checked = Boolean(state.settings.pauseFreeMemory);
    const muteOtherEl = document.getElementById("set-mute-other-audio");
    if (muteOtherEl) muteOtherEl.checked = Boolean(state.settings.muteOnOtherAudio);
    const hotkeysEl = document.getElementById("set-global-hotkeys");
    if (hotkeysEl) hotkeysEl.checked = state.settings.globalHotkeysEnabled !== false;
    document.getElementById("set-playlist-interval").value = String(state.settings.playlistIntervalMinutes || 0);
    document.getElementById("set-playlist-fav").checked = Boolean(state.settings.playlistFavoritesOnly);
    document.getElementById("set-playlist-shuffle").checked = Boolean(state.settings.playlistShuffle);
    const volInp = document.getElementById("set-volume");
    volInp.value = String(state.settings.masterVolume);
    updateSliderFill(volInp);
    document.getElementById("set-volume-val").textContent = `${state.settings.masterVolume}%`;
    document.getElementById("set-muted").checked = Boolean(state.settings.muted);
    document.getElementById("set-close-tray").checked = Boolean(state.settings.closeToTray);
    document.getElementById("set-start-windows").checked = Boolean(state.settings.startWithWindows);
    const syncDesktopEl = document.getElementById("set-sync-win-wallpaper");
    if (syncDesktopEl) syncDesktopEl.checked = Boolean(state.settings.syncWindowsWallpaper);
    const syncLockEl = document.getElementById("set-sync-win-lockscreen");
    if (syncLockEl) syncLockEl.checked = Boolean(state.settings.syncWindowsLockscreen);
    document.getElementById("set-check-updates").checked = state.settings.checkForUpdates !== false;
    const langSel = document.getElementById("set-language");
    if (langSel) {
      langSel.value = normalizeLanguage(state.settings.language);
    }
    const updDesc = document.getElementById("update-status-desc");
    if (state.updateInfo && !state.updateInfo.error) {
      if (state.updateInfo.updateAvailable) {
        updDesc.textContent = t("settings.update.currentAvailable", "Current v{current} · Update {latest} available", {
          current: state.appVersion,
          latest: state.updateInfo.latestVersion,
        });
      } else {
        updDesc.textContent = t("settings.update.upToDate", "weewlywall · Up to date", {
          version: state.appVersion,
        });
      }
    } else if (state.updateInfo && state.updateInfo.error) {
      updDesc.textContent = t("settings.update.checkFailed", "weewlywall · Check failed (offline or rate-limited)", {
        version: state.appVersion,
      });
    } else {
      updDesc.textContent = "weewlywall";
    }
    renderSettingsTab();
  }

  function renderSettingsTab() {
    const activeTab = state.settingsTab || "quality";
    document.querySelectorAll("#settings-subnav .settings-subtab").forEach((btn) => {
      const active = btn.dataset.settingsTab === activeTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll("[data-settings-pane]").forEach((pane) => {
      pane.hidden = pane.dataset.settingsPane !== activeTab;
    });
  }

  function syncFpsPresetButtons(fps) {
    document.querySelectorAll("#fps-presets .win-seg").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.fps) === Number(fps));
    });
  }

  function syncQualityPresetButtons() {
    document.querySelectorAll("#quality-presets .win-seg").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.preset === state.qualityDraft.preset);
    });
    document.querySelectorAll("#set-render-scale .win-seg").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.scale) === Number(state.qualityDraft.renderScalePercent));
    });
  }

  function applyQualityPresetToSettingsForm(presetName) {
    const p = QUALITY_PRESETS[presetName];
    if (!p) return;
    state.qualityDraft.preset = presetName;
    state.qualityDraft.renderScalePercent = p.renderScalePercent;
    state.qualityDraft.particleDensityPercent = p.particleDensityPercent;
    document.getElementById("set-fps").value = String(p.targetFps);
    syncFpsPresetButtons(p.targetFps);
    syncQualityPresetButtons();
  }

  function detectMatchingQualityPreset() {
    const fps = Number(document.getElementById("set-fps").value) || 30;
    const scale = Number(state.qualityDraft.renderScalePercent);
    for (const [name, p] of Object.entries(QUALITY_PRESETS)) {
      if (p.targetFps === fps && p.renderScalePercent === scale) {
        return name;
      }
    }
    return "custom";
  }

  function openOnboardingFromSettings(s) {
    const ob = state.onboarding;
    ob.open = true;
    ob.step = 1;
    ob.preset = (s && QUALITY_PRESETS[s.qualityPreset]) ? s.qualityPreset : "high";
    ob.fps = (s && s.targetFps) ? Number(s.targetFps) : QUALITY_PRESETS[ob.preset].targetFps;
    ob.pauseFs = s ? Boolean(s.pauseOnFullscreen) : true;
    ob.pauseMax = s ? Boolean(s.pauseOnMaximized) : true;
    ob.pauseBat = s ? Boolean(s.pauseOnBatterySaver) : true;
    ob.closeTray = s ? Boolean(s.closeToTray) : true;
    ob.startWindows = s ? Boolean(s.startWithWindows) : false;
    ob.syncWindowsWallpaper = s ? Boolean(s.syncWindowsWallpaper) : true;
    ob.syncWindowsLockscreen = s ? Boolean(s.syncWindowsLockscreen) : false;
    renderOnboarding();
  }

  function renderOnboarding() {
    const modal = document.getElementById("onboarding-modal");
    if (!modal) return;
    const ob = state.onboarding;
    modal.hidden = !ob.open;
    if (!ob.open) return;

    const fill = document.getElementById("ob-progress-fill");
    if (fill) {
      fill.style.width = `${Math.round((ob.step / 3) * 1000) / 10}%`;
    }

    for (const stepNum of [1, 2, 3]) {
      const pane = document.getElementById(`ob-step-${stepNum}`);
      if (pane) pane.hidden = ob.step !== stepNum;
      const dot = document.querySelector(`[data-ob-dot="${stepNum}"]`);
      if (dot) {
        dot.classList.toggle("is-active", ob.step === stepNum);
        dot.classList.toggle("is-done", ob.step > stepNum);
        const numEl = dot.querySelector(".ob-step-num");
        if (numEl) numEl.textContent = ob.step > stepNum ? "✓" : String(stepNum);
      }
    }

    document.querySelectorAll("#ob-preset-grid .ob-preset-card").forEach((c) => {
      c.classList.toggle("is-selected", c.dataset.obPreset === ob.preset);
    });
    document.querySelectorAll("#ob-fps-pivot .win-seg").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.obFps) === Number(ob.fps));
    });

    document.getElementById("ob-pause-fs").checked = ob.pauseFs;
    document.getElementById("ob-pause-max").checked = ob.pauseMax;
    document.getElementById("ob-pause-bat").checked = ob.pauseBat;
    document.getElementById("ob-close-tray").checked = ob.closeTray;
    document.getElementById("ob-start-windows").checked = ob.startWindows;
    const obSyncWinWp = document.getElementById("ob-sync-win-wallpaper");
    if (obSyncWinWp) obSyncWinWp.checked = ob.syncWindowsWallpaper;
    const obSyncWinLock = document.getElementById("ob-sync-win-lockscreen");
    if (obSyncWinLock) obSyncWinLock.checked = ob.syncWindowsLockscreen;

    const p = QUALITY_PRESETS[ob.preset] || QUALITY_PRESETS.high;
    const rawPresetLabel = ob.preset.charAt(0).toUpperCase() + ob.preset.slice(1);
    const presetLabel = t(PRESET_KEYS[ob.preset] || "preset.custom", rawPresetLabel);
    const libCount = state.library.length;
    document.getElementById("ob-lib-count").textContent = libCount === 1
      ? t("ob.libCountOne", "{count} wallpaper", { count: libCount })
      : t("ob.libCountMany", "{count} wallpapers", { count: libCount });
    document.getElementById("ob-we-status").textContent = state.weInstalled
      ? t("ob.weDetected", "Detected on Steam")
      : t("ob.weNotDetected", "Not detected (Free sources ready)");
    document.getElementById("ob-profile-summary").textContent =
      t("ob.profileSummary", "{preset} · {fps} FPS · {scale}% scale", {
        preset: presetLabel,
        fps: ob.fps,
        scale: p.renderScalePercent,
      });

    document.getElementById("ob-btn-back").hidden = ob.step <= 1;
    document.getElementById("ob-btn-discover").hidden = ob.step !== 3;
    document.getElementById("ob-btn-next").textContent = ob.step === 3
      ? t("ob.finish", "Finish")
      : t("ob.next", "Next");
  }

  function finishOnboarding(openDiscoverAfter) {
    const ob = state.onboarding;
    const p = QUALITY_PRESETS[ob.preset] || QUALITY_PRESETS.high;
    const effectivePreset = Number(ob.fps) === p.targetFps ? ob.preset : "custom";
    ob.open = false;
    renderOnboarding();

    post({
      cmd: "completeOnboarding",
      quality_preset: effectivePreset,
      target_fps: ob.fps,
      render_scale_percent: p.renderScalePercent,
      particle_density_percent: p.particleDensityPercent,
      bloom_enabled: p.bloomEnabled,
      shadow_quality: p.shadowQuality,
      reflections_enabled: p.reflectionsEnabled,
      ssao_enabled: p.ssaoEnabled,
      pause_on_fullscreen: ob.pauseFs,
      pause_on_maximized: ob.pauseMax,
      pause_on_battery_saver: ob.pauseBat,
      close_to_tray: ob.closeTray,
      start_with_windows: ob.startWindows,
      sync_windows_wallpaper: ob.syncWindowsWallpaper,
      sync_windows_lockscreen: ob.syncWindowsLockscreen,
    });

    if (openDiscoverAfter) {
      switchView("discover");
      setDiscoverSource("motionbgs");
    }
  }

  function renderStatusbar() {
    const el = document.getElementById("footer-summary");
    const ram = state.status.memoryMb != null
      ? t("statusbar.workerMemory", " · Worker {mb} MB", { mb: state.status.memoryMb.toFixed(1) })
      : "";
    const workers = state.status.workerCount > 1
      ? t("statusbar.workers", " ({count} workers)", { count: state.status.workerCount })
      : "";
    const installed = t("statusbar.installed", "{count} installed", { count: state.library.length });
    const displays = t("statusbar.displays", "{count} display(s)", { count: state.monitors.length });
    el.textContent = `${installed} · ${displays}${ram}${workers}`;
  }

  function switchView(viewName) {
    state.view = viewName;
    closeInspectorPopup();
    closeDiscoverInspectorPopup();
    document.querySelectorAll("[data-view]").forEach((t) => {
      const active = t.dataset.view === viewName;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });

    const isLib = viewName === "installed" || viewName === "favorites";
    document.getElementById("view-library").classList.toggle("is-active", isLib);
    document.getElementById("view-discover").classList.toggle("is-active", viewName === "discover");
    document.getElementById("view-displays").classList.toggle("is-active", viewName === "displays");
    document.getElementById("view-settings").classList.toggle("is-active", viewName === "settings");

    if (isLib) {
      renderGrid();
    } else if (viewName === "discover") {
      setDiscoverSource(state.discoverSource);
    } else if (viewName === "displays") {
      requestAnimationFrame(renderDisplays);
    }
  }

  function applySelectedWallpaper(saveDefault) {
    const wp = selectedWallpaper();
    if (!wp) return;
    const monitorKey = document.getElementById("insp-monitor").value || "default";
    post({
      cmd: "applyWallpaper",
      path: wp.path,
      title: wp.title,
      monitor_key: monitorKey,
      save_default: Boolean(saveDefault),
    });
  }

  function wireEvents() {
    buildFilterDrawers();

    window.addEventListener("contextmenu", (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag !== "input" && tag !== "textarea") e.preventDefault();
      if (!e.target.closest(".wp-card")) closeContextMenu();
    });

    window.addEventListener("click", (e) => {
      if (!e.target.closest("#ctx-menu")) closeContextMenu();
      if (!e.target.closest(".import-wrap")) closeImportMenu();
    });

    for (const id of ["btn-insp-close", "inspector-backdrop"]) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", closeInspectorPopup);
    }
    for (const id of ["btn-ws-insp-close", "ws-inspector-backdrop"]) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", closeDiscoverInspectorPopup);
    }

    // Installed Filter Results drawer toggle + checkboxes
    document.getElementById("btn-lib-filters").addEventListener("click", () => {
      const drawer = document.getElementById("lib-filter-drawer");
      const btn = document.getElementById("btn-lib-filters");
      drawer.hidden = !drawer.hidden;
      btn.classList.toggle("is-open", !drawer.hidden);
    });
    document.getElementById("lib-filter-reset").addEventListener("click", () => {
      state.libFilters = {
        audioOnly: false,
        mediaOnly: false,
        customizableOnly: false,
        hideAnime: false,
        types: new Set(LIB_TYPES),
        ratings: new Set(WE_RATINGS),
        tags: new Set(),
      };
      document.getElementById("lib-f-audio").checked = false;
      document.getElementById("lib-f-media").checked = false;
      document.getElementById("lib-f-custom").checked = false;
      document.getElementById("lib-f-hide-anime").checked = false;
      buildFilterDrawers();
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-f-audio").addEventListener("change", (e) => {
      state.libFilters.audioOnly = e.target.checked;
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-f-media").addEventListener("change", (e) => {
      state.libFilters.mediaOnly = e.target.checked;
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-f-custom").addEventListener("change", (e) => {
      state.libFilters.customizableOnly = e.target.checked;
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-f-hide-anime").addEventListener("change", (e) => {
      state.libFilters.hideAnime = e.target.checked;
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-tags-all").addEventListener("click", () => {
      state.libFilters.tags = new Set(WE_GENRES);
      buildFilterDrawers();
      updateFilterBadges();
      renderGrid();
    });
    document.getElementById("lib-tags-none").addEventListener("click", () => {
      state.libFilters.tags.clear();
      buildFilterDrawers();
      updateFilterBadges();
      renderGrid();
    });

    document.getElementById("btn-import").addEventListener("click", (e) => {
      e.stopPropagation();
      closeContextMenu();
      const menu = document.getElementById("import-menu");
      const btn = document.getElementById("btn-import");
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      btn.classList.toggle("is-open", willOpen);
      btn.classList.toggle("is-active", willOpen);
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
    document.getElementById("btn-import-file").addEventListener("click", () => {
      closeImportMenu();
      post({ cmd: "importWallpaperFile" });
    });
    document.getElementById("btn-import-folder").addEventListener("click", () => {
      closeImportMenu();
      post({ cmd: "importWallpaperFolder" });
    });
    document.getElementById("btn-import-library-dir").addEventListener("click", () => {
      closeImportMenu();
      post({ cmd: "browseFolder", target: "extraDir" });
    });

    document.getElementById("ctx-menu").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const wp = state.library.find((w) => w.key === state.ctxTargetKey) || selectedWallpaper();
      const action = btn.dataset.action;
      closeContextMenu();
      if (!wp) return;

      if (action === "apply") {
        state.selectedKey = wp.key;
        applySelectedWallpaper(true);
      } else if (action === "favorite") {
        post({ cmd: "toggleFavorite", path: wp.path });
      } else if (action === "openFolder") {
        post({ cmd: "openFolder", path: wp.path });
      } else if (action === "resetProps") {
        state.draftProps = {};
        post({ cmd: "resetWallpaperProperties", path: wp.path, apply_now: true });
      } else if (action === "removeImported") {
        post({ cmd: "removeImported", path: wp.path });
      } else if (action === "hideFromLibrary") {
        post({ cmd: "hideWallpaper", path: wp.path });
      } else if (action === "deleteFromDisk") {
        if (window.confirm(t("ctx.confirmDelete", "Permanently delete \"{title}\" from disk?", { title: wp.title }))) {
          post({ cmd: "deleteDownloadedWallpaper", path: wp.path });
        }
      } else if (action === "togglePlaylist") {
        const pid = btn.dataset.playlistId;
        if (pid) toggleWallpaperInPlaylist(pid, wp);
      }
    });

    document.querySelectorAll("[data-view]").forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });

    const wsSearchInp = document.getElementById("ws-search-input");
    const wsSearchClear = document.getElementById("ws-search-clear");
    function runDiscoverSearch(pageNum) {
      fetchExternalSource(state.discoverSource, pageNum || 1);
    }

    wsSearchInp.addEventListener("input", () => {
      wsSearchClear.hidden = wsSearchInp.value.length === 0;
    });
    wsSearchClear.addEventListener("click", () => {
      wsSearchInp.value = "";
      wsSearchClear.hidden = true;
      runDiscoverSearch(1);
    });
    document.getElementById("ws-btn-search").addEventListener("click", () => runDiscoverSearch(1));
    const wsRetryBtn = document.getElementById("ws-btn-retry");
    if (wsRetryBtn) {
      wsRetryBtn.addEventListener("click", () => runDiscoverSearch(1));
    }
    wsSearchInp.addEventListener("keydown", (e) => { if (e.key === "Enter") runDiscoverSearch(1); });

    document.getElementById("ws-prev").addEventListener("click", () => {
      const ext = state.external[state.discoverSource];
      if (ext && ext.page > 1) fetchExternalSource(state.discoverSource, ext.page - 1);
    });
    document.getElementById("ws-next").addEventListener("click", () => {
      const ext = state.external[state.discoverSource];
      if (ext && ext.page < ext.totalPages) fetchExternalSource(state.discoverSource, ext.page + 1);
    });
    document.getElementById("ws-btn-subscribe").addEventListener("click", () => {
      const ext = state.external[state.discoverSource];
      const item = ext && ext.items.find((i) => i.id === ext.selectedId);
      triggerExternalPrimaryAction(item);
    });

    document.getElementById("ws-btn-browser").addEventListener("click", () => {
      const ext = state.external[state.discoverSource];
      const item = ext && ext.items.find((i) => i.id === ext.selectedId);
      if (item && item.sourceUrl) post({ cmd: "openExternalUrl", url: item.sourceUrl });
    });

    document.querySelectorAll("#discover-source-pivot .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => setDiscoverSource(btn.dataset.discoverSrc));
    });

    document.getElementById("btn-header-update").addEventListener("click", () => {
      state.updateModalOpen = true;
      renderUpdateBanner();
    });
    document.getElementById("btn-upd-close").addEventListener("click", () => {
      state.updateModalOpen = false;
      renderUpdateBanner();
    });
    document.getElementById("update-modal").addEventListener("click", (e) => {
      if (e.target && e.target.id === "update-modal") {
        state.updateModalOpen = false;
        renderUpdateBanner();
      }
    });
    document.getElementById("btn-update-install").addEventListener("click", () => {
      if (!state.updateInfo) return;
      if (state.isPortableInstall || !state.updateInfo.msiUrl) {
        if (state.updateInfo.releaseUrl) {
          post({ cmd: "openExternalUrl", url: state.updateInfo.releaseUrl });
        }
        state.updateModalOpen = false;
        renderUpdateBanner();
        return;
      }
      state.updateProgress = {
        stage: "connecting",
        percent: 0,
        downloadedBytes: 0,
        totalBytes: state.updateInfo.msiSizeBytes || 0,
        message: t("update.stage.connecting", "Connecting to GitHub Releases…"),
      };
      renderUpdateBanner();
      post({
        cmd: "installUpdate",
        msi_url: state.updateInfo.msiUrl || null,
        msi_name: state.updateInfo.msiName || null,
        release_url: state.updateInfo.releaseUrl || null,
      });
    });
    document.getElementById("btn-update-notes").addEventListener("click", () => {
      if (state.updateInfo && state.updateInfo.releaseUrl) {
        post({ cmd: "openExternalUrl", url: state.updateInfo.releaseUrl });
      }
    });
    document.getElementById("btn-update-dismiss").addEventListener("click", () => {
      state.updateModalOpen = false;
      renderUpdateBanner();
    });
    document.getElementById("btn-check-updates").addEventListener("click", () => {
      state.updateAutoPromptedVersion = null;
      state.updateProgress = null;
      post({ cmd: "checkForUpdates" });
    });
    document.getElementById("btn-open-logs").addEventListener("click", () => {
      post({ cmd: "openLogsFolder" });
    });

    document.querySelectorAll("#media-mode-group .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mediaMode === "static" ? "static" : "video";
        if (state.mediaMode === nextMode) return;
        state.mediaMode = nextMode;
        document.querySelectorAll("#media-mode-group .win-seg").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderGrid();
      });
    });

    document.querySelectorAll("#density-group .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.density = btn.dataset.density;
        document.querySelectorAll("#density-group .win-seg").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderGrid();
      });
    });

    const searchInp = document.getElementById("search-input");
    const searchClear = document.getElementById("search-clear");
    searchInp.addEventListener("input", () => {
      state.search = searchInp.value;
      searchClear.hidden = state.search.length === 0;
      renderGrid();
    });
    searchClear.addEventListener("click", () => {
      state.search = "";
      searchInp.value = "";
      searchClear.hidden = true;
      renderGrid();
    });

    const sortSel = document.getElementById("sort-select");
    if (sortSel) {
      sortSel.addEventListener("change", (e) => {
        state.sortBy = e.target.value;
        renderGrid();
      });
    }

    document.getElementById("btn-refresh").addEventListener("click", () => post({ cmd: "refreshLibrary" }));
    document.getElementById("btn-refresh-displays").addEventListener("click", () => post({ cmd: "refreshLibrary" }));
    document.getElementById("btn-pause").addEventListener("click", () => post({ cmd: "togglePause" }));
    document.getElementById("btn-mute").addEventListener("click", () => post({ cmd: "toggleMute" }));
    document.getElementById("btn-reload").addEventListener("click", () => post({ cmd: "reloadWallpaper" }));
    document.getElementById("btn-next-wp").addEventListener("click", () => post({ cmd: "nextWallpaper" }));

    document.querySelectorAll("#display-mode-pivot .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.displayMode;
        if (mode) post({ cmd: "setDisplayMode", mode });
      });
    });

    const displaysDefMonSel = document.getElementById("displays-default-monitor");
    if (displaysDefMonSel) {
      displaysDefMonSel.addEventListener("change", () => {
        state.inspectorMonitorOverridden = false;
        post({ cmd: "setDefaultMonitor", monitor_key: displaysDefMonSel.value || "default" });
      });
    }

    const inspMonSel = document.getElementById("insp-monitor");
    if (inspMonSel) {
      inspMonSel.addEventListener("change", () => {
        state.inspectorMonitorOverridden = true;
      });
    }

    const languageSelect = document.getElementById("set-language");
    if (languageSelect) {
      languageSelect.addEventListener("change", () => {
        post({ cmd: "setLanguage", language: normalizeLanguage(languageSelect.value) });
      });
    }

    document.querySelectorAll("#settings-subnav .settings-subtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.settingsTab = btn.dataset.settingsTab || "quality";
        renderSettingsTab();
      });
    });

    const wpAlignSel = document.getElementById("wp-alignment");
    const wpSatInp = document.getElementById("wp-saturation");
    const wpHueInp = document.getElementById("wp-hue");
    const wpBriInp = document.getElementById("wp-brightness");
    const wpConInp = document.getElementById("wp-contrast");
    const wpGamInp = document.getElementById("wp-gamma");
    function pushWallpaperDisplay() {
      const wp = selectedWallpaper();
      if (!wp) return;
      const sat = wpSatInp ? Number(wpSatInp.value) : 1.0;
      const hue = wpHueInp ? Number(wpHueInp.value) : 0.0;
      const bri = wpBriInp ? Number(wpBriInp.value) : 1.0;
      const con = wpConInp ? Number(wpConInp.value) : 1.0;
      const gam = wpGamInp ? Number(wpGamInp.value) : 1.0;
      post({
        cmd: "saveWallpaperDisplay",
        path: wp.path,
        alignment: wpAlignSel ? wpAlignSel.value || "cover" : "cover",
        saturation: Number.isFinite(sat) ? sat : 1.0,
        hue: Number.isFinite(hue) ? hue : 0.0,
        brightness: Number.isFinite(bri) ? bri : 1.0,
        contrast: Number.isFinite(con) ? con : 1.0,
        gamma: Number.isFinite(gam) ? gam : 1.0,
        apply_now: true,
      });
    }
    if (wpAlignSel) wpAlignSel.addEventListener("change", pushWallpaperDisplay);

    [
      [wpSatInp, "wp-saturation-val", (v) => `${Math.round(v * 100)}%`],
      [wpHueInp, "wp-hue-val", (v) => `${Math.round(v)}°`],
      [wpBriInp, "wp-brightness-val", (v) => `${Math.round(v * 100)}%`],
      [wpConInp, "wp-contrast-val", (v) => `${Math.round(v * 100)}%`],
      [wpGamInp, "wp-gamma-val", (v) => v.toFixed(2)],
    ].forEach(([inp, valId, fmt]) => {
      if (!inp) return;
      const out = document.getElementById(valId);
      inp.addEventListener("input", () => {
        if (out) out.textContent = fmt(Number(inp.value));
        updateSliderFill(inp);
      });
      inp.addEventListener("change", pushWallpaperDisplay);
    });

    const wpColorResetBtn = document.getElementById("btn-wp-color-reset");
    if (wpColorResetBtn) {
      wpColorResetBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (wpSatInp) wpSatInp.value = "1";
        if (wpHueInp) wpHueInp.value = "0";
        if (wpBriInp) wpBriInp.value = "1";
        if (wpConInp) wpConInp.value = "1";
        if (wpGamInp) wpGamInp.value = "1";
        [
          [wpSatInp, "wp-saturation-val", "100%"],
          [wpHueInp, "wp-hue-val", "0°"],
          [wpBriInp, "wp-brightness-val", "100%"],
          [wpConInp, "wp-contrast-val", "100%"],
          [wpGamInp, "wp-gamma-val", "1.00"],
        ].forEach(([inp, valId, txt]) => {
          if (!inp) return;
          const out = document.getElementById(valId);
          if (out) out.textContent = txt;
          updateSliderFill(inp);
        });
        pushWallpaperDisplay();
      });
    }

    const wpPlSel = document.getElementById("wp-playlist-select");
    wpPlSel.addEventListener("change", () => syncInspectorPlaylistButton(selectedWallpaper()));
    document.getElementById("btn-wp-playlist-toggle").addEventListener("click", () => {
      const wp = selectedWallpaper();
      if (wp && wpPlSel.value) toggleWallpaperInPlaylist(wpPlSel.value, wp);
    });

    document.getElementById("btn-insp-fav").addEventListener("click", () => {
      const wp = selectedWallpaper();
      if (wp) post({ cmd: "toggleFavorite", path: wp.path });
    });

    document.getElementById("btn-apply").addEventListener("click", () => applySelectedWallpaper(true));
    document.getElementById("btn-stop").addEventListener("click", () => post({ cmd: "stopWallpaper" }));
    document.getElementById("btn-open-folder").addEventListener("click", () => {
      const wp = selectedWallpaper();
      if (wp) post({ cmd: "openFolder", path: wp.path });
    });
    const inspDelBtn = document.getElementById("btn-insp-delete");
    if (inspDelBtn) {
      inspDelBtn.addEventListener("click", () => {
        triggerWallpaperDeleteOrRemove(selectedWallpaper());
      });
    }

    document.getElementById("btn-save-props").addEventListener("click", () => {
      const wp = selectedWallpaper();
      if (!wp) return;
      post({ cmd: "saveWallpaperProperties", path: wp.path, overrides: state.draftProps, apply_now: true });
    });

    const wpAudioEnabled = document.getElementById("wp-audio-enabled");
    const wpAudioVol = document.getElementById("wp-audio-vol");
    const wpAudioVolRow = document.getElementById("wp-audio-vol-row");

    wpAudioEnabled.addEventListener("change", () => {
      const wp = selectedWallpaper();
      if (!wp) return;
      const muted = !wpAudioEnabled.checked;
      wpAudioVolRow.classList.toggle("is-muted-row", muted);
      post({
        cmd: "saveWallpaperAudio",
        path: wp.path,
        muted,
        volume: wp.audioVolume != null ? wp.audioVolume : null,
        apply_now: true,
      });
    });

    wpAudioVol.addEventListener("input", () => {
      updateSliderFill(wpAudioVol);
    });

    wpAudioVol.addEventListener("change", () => {
      const wp = selectedWallpaper();
      if (!wp) return;
      const vol = Math.max(0, Math.min(100, Number(wpAudioVol.value) || 0));
      const muted = !wpAudioEnabled.checked || vol === 0;
      if (vol === 0) {
        wpAudioEnabled.checked = false;
        wpAudioVolRow.classList.add("is-muted-row");
      }
      post({
        cmd: "saveWallpaperAudio",
        path: wp.path,
        muted,
        volume: vol,
        apply_now: true,
      });
    });

    document.getElementById("btn-reset-props").addEventListener("click", () => {
      const wp = selectedWallpaper();
      if (!wp) return;
      state.draftProps = {};
      post({ cmd: "resetWallpaperProperties", path: wp.path, apply_now: true });
    });

    // Settings quality presets + granular controls (auto-save immediately on change)
    let settingsSaveTimer = null;
    function saveSettingsNow() {
      if (settingsSaveTimer) {
        clearTimeout(settingsSaveTimer);
        settingsSaveTimer = null;
      }
      const fps = Math.max(1, Math.min(240, Number(document.getElementById("set-fps").value) || 60));
      const vol = Math.max(0, Math.min(100, Number(volInp.value) || 0));
      const matchedPreset = detectMatchingQualityPreset();
      state.inspectorMonitorOverridden = false;
      post({
        cmd: "saveSettings",
        quality_preset: matchedPreset,
        target_fps: fps,
        render_scale_percent: Number(state.qualityDraft.renderScalePercent) || 100,
        master_volume: vol,
        muted: document.getElementById("set-muted").checked,
        pause_on_fullscreen: document.getElementById("set-pause-fs").checked,
        pause_on_maximized: document.getElementById("set-pause-max").checked,
        pause_on_battery_saver: document.getElementById("set-pause-bat").checked,
        pause_on_battery: document.getElementById("set-pause-battery").checked,
        pause_free_memory: Boolean(document.getElementById("set-pause-free-mem") && document.getElementById("set-pause-free-mem").checked),
        mute_on_other_audio: document.getElementById("set-mute-other-audio").checked,
        default_monitor: (document.getElementById("set-default-monitor") && document.getElementById("set-default-monitor").value) || "default",
        global_hotkeys_enabled: document.getElementById("set-global-hotkeys").checked,
        high_perf_gpu: document.getElementById("set-gpu").value === "high",
        close_to_tray: document.getElementById("set-close-tray").checked,
        start_with_windows: document.getElementById("set-start-windows").checked,
        sync_windows_wallpaper: Boolean(document.getElementById("set-sync-win-wallpaper") && document.getElementById("set-sync-win-wallpaper").checked),
        sync_windows_lockscreen: Boolean(document.getElementById("set-sync-win-lockscreen") && document.getElementById("set-sync-win-lockscreen").checked),
        check_for_updates: document.getElementById("set-check-updates").checked,
        playlist_interval_minutes: Number(document.getElementById("set-playlist-interval").value) || 0,
        playlist_favorites_only: document.getElementById("set-playlist-fav").checked,
        playlist_shuffle: document.getElementById("set-playlist-shuffle").checked,
        language: (document.getElementById("set-language") && document.getElementById("set-language").value) || (state.settings && state.settings.language) || "en",
        we_assets_override: (state.settings && state.settings.weAssetsOverride) || null,
        extra_library_dirs: state.extraDirsDraft,
      });
    }

    function scheduleSettingsSave(delayMs = 220) {
      if (settingsSaveTimer) clearTimeout(settingsSaveTimer);
      settingsSaveTimer = setTimeout(saveSettingsNow, delayMs);
    }

    document.querySelectorAll("#quality-presets .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        applyQualityPresetToSettingsForm(btn.dataset.preset);
        saveSettingsNow();
      });
    });

    document.querySelectorAll("#set-render-scale .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.qualityDraft.renderScalePercent = Number(btn.dataset.scale) || 100;
        state.qualityDraft.preset = detectMatchingQualityPreset();
        syncQualityPresetButtons();
        saveSettingsNow();
      });
    });

    document.querySelectorAll("#fps-presets .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fps = Number(btn.dataset.fps);
        document.getElementById("set-fps").value = String(fps);
        syncFpsPresetButtons(fps);
        state.qualityDraft.preset = detectMatchingQualityPreset();
        syncQualityPresetButtons();
        saveSettingsNow();
      });
    });
    document.getElementById("set-fps").addEventListener("input", (e) => {
      syncFpsPresetButtons(Number(e.target.value));
      state.qualityDraft.preset = detectMatchingQualityPreset();
      syncQualityPresetButtons();
      scheduleSettingsSave();
    });
    const volInp = document.getElementById("set-volume");
    volInp.addEventListener("input", () => {
      document.getElementById("set-volume-val").textContent = `${volInp.value}%`;
      updateSliderFill(volInp);
      scheduleSettingsSave();
    });

    const AUTO_SAVE_SETTINGS_IDS = [
      "set-gpu",
      "set-default-monitor",
      "set-pause-fs",
      "set-pause-max",
      "set-pause-bat",
      "set-pause-battery",
      "set-pause-free-mem",
      "set-muted",
      "set-mute-other-audio",
      "set-playlist-interval",
      "set-playlist-fav",
      "set-playlist-shuffle",
      "set-global-hotkeys",
      "set-language",
      "set-close-tray",
      "set-sync-win-wallpaper",
      "set-sync-win-lockscreen",
      "set-check-updates",
    ];
    for (const id of AUTO_SAVE_SETTINGS_IDS) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", saveSettingsNow);
    }

    // First-run onboarding wizard wiring
    document.querySelectorAll("#ob-preset-grid .ob-preset-card").forEach((card) => {
      card.addEventListener("click", () => {
        const preset = card.dataset.obPreset;
        if (!QUALITY_PRESETS[preset]) return;
        state.onboarding.preset = preset;
        state.onboarding.fps = QUALITY_PRESETS[preset].targetFps;
        renderOnboarding();
      });
    });
    document.querySelectorAll("#ob-fps-pivot .win-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.onboarding.fps = Number(btn.dataset.obFps) || 30;
        renderOnboarding();
      });
    });
    document.getElementById("ob-pause-fs").addEventListener("change", (e) => { state.onboarding.pauseFs = e.target.checked; });
    document.getElementById("ob-pause-max").addEventListener("change", (e) => { state.onboarding.pauseMax = e.target.checked; });
    document.getElementById("ob-pause-bat").addEventListener("change", (e) => { state.onboarding.pauseBat = e.target.checked; });
    document.getElementById("ob-close-tray").addEventListener("change", (e) => { state.onboarding.closeTray = e.target.checked; });
    document.getElementById("ob-start-windows").addEventListener("change", (e) => { state.onboarding.startWindows = e.target.checked; });
    const obSyncWinWpInp = document.getElementById("ob-sync-win-wallpaper");
    if (obSyncWinWpInp) {
      obSyncWinWpInp.addEventListener("change", (e) => { state.onboarding.syncWindowsWallpaper = e.target.checked; });
    }
    const obSyncWinLockInp = document.getElementById("ob-sync-win-lockscreen");
    if (obSyncWinLockInp) {
      obSyncWinLockInp.addEventListener("change", (e) => { state.onboarding.syncWindowsLockscreen = e.target.checked; });
    }

    document.getElementById("ob-btn-back").addEventListener("click", () => {
      if (state.onboarding.step > 1) {
        state.onboarding.step -= 1;
        renderOnboarding();
      }
    });
    document.getElementById("ob-btn-next").addEventListener("click", () => {
      if (state.onboarding.step < 3) {
        state.onboarding.step += 1;
        renderOnboarding();
      } else {
        finishOnboarding(false);
      }
    });
    document.getElementById("ob-btn-discover").addEventListener("click", () => finishOnboarding(true));
    document.getElementById("ob-btn-skip").addEventListener("click", () => finishOnboarding(false));

    const locateAssetsBtn = document.getElementById("btn-locate-we-assets");
    if (locateAssetsBtn) {
      locateAssetsBtn.addEventListener("click", () => {
        closeInspectorPopup();
        switchView("settings");
        switchSettingsTab("system");
      });
    }
    const startWinToggle = document.getElementById("set-start-windows");
    if (startWinToggle) {
      startWinToggle.addEventListener("change", () => {
        post({ cmd: "setAutostart", enabled: Boolean(startWinToggle.checked) });
      });
    }

    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      const typing = tag === "input" || tag === "textarea" || tag === "select";
      if (e.key === "Escape") {
        closeContextMenu();
        closeImportMenu();
        closeInspectorPopup();
        closeDiscoverInspectorPopup();
        toggleNetworkMonitor(false);
        if (document.activeElement === searchInp) {
          state.search = "";
          searchInp.value = "";
          searchClear.hidden = true;
          searchInp.blur();
          renderGrid();
        }
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        if (state.view === "discover") wsSearchInp.focus();
        else {
          if (state.view !== "installed" && state.view !== "favorites") switchView("installed");
          searchInp.focus();
        }
      } else if (e.key === " " && !typing && state.status.activePath) {
        e.preventDefault();
        post({ cmd: "togglePause" });
      }
    });

    window.addEventListener("blur", () => stopHoverAnimation());
    document.querySelectorAll(".grid-scroll").forEach((el) => {
      el.addEventListener("scroll", () => stopHoverAnimation(), { passive: true });
    });

    window.addEventListener("resize", () => {
      closeContextMenu();
      closeImportMenu();
      if (state.view === "displays") renderDisplays();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    captureI18nDefaults();
    wireEvents();
    post({ cmd: "bootstrap" });
  });
})();
