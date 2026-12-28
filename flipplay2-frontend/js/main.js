import { apiFetch } from "./api.js";
import { isLoggedIn, renderNavigation, updateCollectionBadge, verifySession } from "./auth.js";
import { initCommandPalette } from "./commandPalette.js";
import { openMediaModal } from "./mediaModal.js";
import {
  animateCountUp,
  attachCardPointerGlow,
  attachMagneticTilt,
  attachSlidingIndicator,
  initScrollChoreography,
  prefersReducedMotion,
  staggerReveal,
  syncHeaderScrollState,
  triggerPop,
} from "./motion.js";
import { getPosterPalette, renderPosterHTML } from "./poster.js";
import { initTheme } from "./theme.js";
import { showToast } from "./toast.js";
import {
  WATCH_STATUSES,
  computeCollectionStats,
  ensureTrackerEntry,
  exportTrackerJSON,
  getTrackerEntry,
  importTrackerJSON,
  incrementProgress,
  watchStatusClasses,
  watchStatusLabel,
} from "./tracker.js";
import {
  consumeFlash,
  debounce,
  escapeHTML,
  formatStatus,
  formatType,
  formatUnit,
  hideBanner,
  parseGenres,
  showBanner,
  statusBadgeClasses,
  unitLabel,
} from "./utils.js";

// DOM Refs
const statusBanner = document.querySelector("#status-banner");
const heroBillboard = document.querySelector("#hero-billboard");
const swimlanesView = document.querySelector("#swimlanes-view");
const swimlanesRoot = document.querySelector("#swimlanes-root");
const explorerView = document.querySelector("#explorer-view");
const ctaOpenExplore = document.querySelector("#cta-open-explore");

const collectionInsights = document.querySelector("#collection-insights");
const continueRail = document.querySelector("#continue-rail");
const sectionKicker = document.querySelector("#section-kicker");
const sectionHeading = document.querySelector("#section-heading");
const filterBar = document.querySelector("#filter-bar");
const tabModeTrack = document.querySelector("#tab-mode-track");
const typePillsEl = document.querySelector("#type-pills");
const searchInput = document.querySelector("#search-input");
const searchClearBtn = document.querySelector("#search-clear-btn");
const statusFilter = document.querySelector("#status-filter");
const sortSelect = document.querySelector("#sort-select");
const viewGridBtn = document.querySelector("#view-grid-btn");
const viewListBtn = document.querySelector("#view-list-btn");
const genreChipsEl = document.querySelector("#genre-chips");
const resultCountEl = document.querySelector("#result-count");
const resetFiltersBtn = document.querySelector("#reset-filters-btn");
const loadingEl = document.querySelector("#loading-state");
const guestCollectionState = document.querySelector("#collection-guest-state");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyMessage = document.querySelector("#empty-message");
const emptyActionBtn = document.querySelector("#empty-action-btn");
const mediaGrid = document.querySelector("#media-grid");
const paginationEl = document.querySelector("#pagination");

const navBrandBtn = document.querySelector("#nav-brand-btn");
const navTabHome = document.querySelector("#nav-tab-home");
const navTabExplore = document.querySelector("#nav-tab-explore");
const navTabCollection = document.querySelector("#nav-tab-collection");
const tabExplore = document.querySelector("#tab-explore");
const tabCollection = document.querySelector("#tab-collection");
const mobileTabHome = document.querySelector("#mobile-tab-home");
const mobileTabExplore = document.querySelector("#mobile-tab-explore");
const mobileTabCollection = document.querySelector("#mobile-tab-collection");
const mobileDrawer = document.querySelector("#mobile-drawer");
const mobileMenuBtn = document.querySelector("#mobile-menu-btn");

const navSearchWrap = document.querySelector("#nav-search-wrap");
const navSearchBtn = document.querySelector("#nav-search-btn");
const navSearchInput = document.querySelector("#nav-search-input");
const navSearchClear = document.querySelector("#nav-search-clear");

const VIEW_STORAGE_KEY = "flipplay2_view_mode";
const BILLBOARD_DURATION_MS = 8000;
let hadSession = isLoggedIn();

const state = {
  mode: "home", // 'home' | 'explore' | 'collection'
  allMedia: [],
  collectionMedia: [],
  collectionIds: new Set(),
  search: "",
  type: "all",
  status: "all",
  personalStatus: "all",
  genre: "all",
  sort: "latest",
  view: localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid",
  page: 1,
  perPage: 10,
  spotlightIndex: 0,
  isLoaded: false,
};

let billboardItems = [];
let billboardTimer = null;
let billboardPaused = false;
let lastRenderSignature = "";
let insightsAnimatedForMode = false;
const pendingCollectionToggles = new Set();

// =========================================================================
// URL State Sync (Shareable Filters & Browser Back/Forward)
// =========================================================================
const VALID_MODES = new Set(["home", "explore", "collection"]);
const VALID_TYPES = new Set(["all", "anime", "film", "manga", "drama", "light_novel"]);

const hydrateStateFromURL = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    state.mode = mode && VALID_MODES.has(mode) ? mode : "home";

    const type = params.get("type");
    state.type = type && VALID_TYPES.has(type) ? type : "all";

    state.genre = params.get("genre") || "all";
    state.search = params.get("search") || "";
    state.sort = params.get("sort") || "latest";

    const statusParam = params.get("status") || "all";
    if (state.mode === "collection") {
      state.personalStatus = statusParam;
      state.status = "all";
    } else {
      state.status = statusParam;
      state.personalStatus = "all";
    }

    const pageParam = Number(params.get("page") || 1);
    state.page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

    if (searchInput) searchInput.value = state.search;
    if (navSearchInput) navSearchInput.value = state.search;
    if (navSearchClear) navSearchClear.classList.toggle("hidden", !state.search);
    if (navSearchWrap && state.search) {
      navSearchWrap.classList.add("is-open");
      if (navSearchInput) navSearchInput.tabIndex = 0;
    }
  } catch {
    // Abaikan jika URL tidak dapat diparsing
  }
};

const syncStateToURL = ({ push = false } = {}) => {
  try {
    const url = new URL(window.location.href);
    const params = url.searchParams;
    const mediaParam = params.get("media");

    ["mode", "type", "genre", "status", "sort", "search", "page"].forEach((k) =>
      params.delete(k)
    );

    if (state.mode !== "home") params.set("mode", state.mode);
    if (state.mode !== "home") {
      if (state.type !== "all") params.set("type", state.type);
      if (state.genre !== "all") params.set("genre", state.genre);
      const activeStatus = state.mode === "collection" ? state.personalStatus : state.status;
      if (activeStatus !== "all") params.set("status", activeStatus);
      if (state.sort !== "latest") params.set("sort", state.sort);
      if (state.search.trim() !== "") params.set("search", state.search.trim());
      if (state.page > 1) params.set("page", String(state.page));
    }
    if (mediaParam) params.set("media", mediaParam);

    const nextUrl = `${url.pathname}${params.toString() ? `?${params.toString()}` : ""}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;

    if (push) window.history.pushState({}, "", nextUrl);
    else window.history.replaceState({}, "", nextUrl);
  } catch {
    // Abaikan jika history API dibatasi
  }
};

const modeIndicator = attachSlidingIndicator(
  tabModeTrack,
  '[data-mode-active="true"]',
  "rounded-lg bg-fp-accent"
);
const typeIndicator = attachSlidingIndicator(
  typePillsEl,
  '[data-type-active="true"]',
  "rounded-full bg-fp-text"
);

const getModalContext = () => ({
  allMedia: state.allMedia,
  collectionIds: state.collectionIds,
  onCollectionToggle: (item) => toggleCollection(item),
  onTrackerChange: () => {
    if (state.mode === "home") {
      renderSwimlanes();
    } else if (state.mode === "collection") {
      renderCollectionInsights(false);
      renderContinueRail();
      renderView({ animate: false });
    } else {
      renderView({ animate: false });
    }
  },
  onGenreClick: (genre) => {
    state.genre = genre;
    state.type = "all";
    state.page = 1;
    switchMode("explore");
    window.scrollTo({ top: 0, behavior: "smooth" });
  },
});

// =========================================================================
// Billboard Auto-Advance
// =========================================================================
const clearBillboardTimer = () => {
  if (billboardTimer) {
    clearTimeout(billboardTimer);
    billboardTimer = null;
  }
};

const scheduleBillboardAdvance = () => {
  clearBillboardTimer();
  if (
    prefersReducedMotion() ||
    billboardPaused ||
    state.mode !== "home" ||
    billboardItems.length <= 1
  ) {
    return;
  }
  billboardTimer = window.setTimeout(() => {
    if (document.querySelector('[role="dialog"]') || document.hidden) {
      scheduleBillboardAdvance();
      return;
    }
    state.spotlightIndex = (state.spotlightIndex + 1) % billboardItems.length;
    renderBillboard();
  }, BILLBOARD_DURATION_MS);
};

// =========================================================================
// Diverse Billboard Selection (Mix of Film, Anime, Manga, Drama, LN)
// =========================================================================
const selectBillboardItems = (catalog) => {
  const sorted = [...catalog].sort((a, b) => {
    const rd = Number(b.rating ?? 0) - Number(a.rating ?? 0);
    if (Math.abs(rd) > 0.01) return rd;
    return Number(b.collectors_count ?? 0) - Number(a.collectors_count ?? 0);
  });

  const picked = [];
  const usedTypes = new Set();
  for (const item of sorted) {
    if (!usedTypes.has(item.type) && picked.length < 5) {
      picked.push(item);
      usedTypes.add(item.type);
    }
  }
  for (const item of sorted) {
    if (picked.length >= 5) break;
    if (!picked.some((p) => p.id === item.id)) picked.push(item);
  }
  return picked;
};

// =========================================================================
// Data Loading
// =========================================================================
const fetchAllCatalogMedia = async () => {
  const first = await apiFetch("/media?per_page=50&page=1", {
    skipAuthRedirect: true,
  });
  let items = Array.isArray(first?.data) ? [...first.data] : [];
  const lastPage = Math.min(Number(first?.meta?.last_page || 1), 10);

  if (lastPage > 1) {
    const restPromises = [];
    for (let p = 2; p <= lastPage; p++) {
      restPromises.push(
        apiFetch(`/media?per_page=50&page=${p}`, { skipAuthRedirect: true })
      );
    }
    const restResults = await Promise.all(restPromises);
    restResults.forEach((res) => {
      if (Array.isArray(res?.data)) items = items.concat(res.data);
    });
  }

  const seen = new Set();
  return items.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
};

const syncCollection = async () => {
  if (!isLoggedIn()) {
    state.collectionMedia = [];
    state.collectionIds = new Set();
    updateCollectionBadge(0);
    return;
  }

  try {
    const result = await apiFetch("/collection", { skipAuthRedirect: true });
    const list = result?.data?.media || [];
    state.collectionMedia = list;
    state.collectionIds = new Set(list.map((m) => m.id));
    list.forEach((m) => ensureTrackerEntry(m.id));
    updateCollectionBadge(state.collectionIds.size);
  } catch {
    state.collectionMedia = [];
    state.collectionIds = new Set();
    updateCollectionBadge(0);
  }
};

const loadInitialData = async () => {
  hideBanner(statusBanner);
  hydrateStateFromURL();

  try {
    await verifySession();
    hadSession = isLoggedIn();
    const [catalog] = await Promise.all([
      fetchAllCatalogMedia(),
      syncCollection(),
    ]);
    state.allMedia = catalog;
    state.isLoaded = true;
    billboardItems = selectBillboardItems(catalog);
    renderAll({ instantIndicators: true });
    if (state.mode !== "home") {
      window.requestAnimationFrame(() => {
        modeIndicator.update(true);
        typeIndicator.update(true);
      });
    }

    const params = new URLSearchParams(window.location.search);
    const deepId = params.get("media");
    if (deepId) {
      const target = state.allMedia.find((m) => String(m.id) === deepId);
      openMediaModal(target || Number(deepId), getModalContext());
    }
  } catch (error) {
    heroBillboard.classList.add("hidden");
    swimlanesView.classList.add("hidden");
    explorerView.classList.remove("hidden");
    document.body.dataset.heroMode = "false";
    syncHeaderScrollState();
    showBanner(
      statusBanner,
      "error",
      `Gagal memuat katalog FlipPlay2: ${error.message}. Pastikan server API aktif.`
    );
    emptyTitle.textContent = "Katalog Belum Tersedia";
    emptyMessage.textContent =
      "Tidak dapat terhubung ke server API saat ini. Periksa koneksi server lalu coba muat ulang.";
    emptyActionBtn.textContent = "Muat Ulang";
    emptyState.classList.remove("hidden");
  }
};

// =========================================================================
// Collection Toggle (Optimistic + Tactile Pop)
// =========================================================================
const toggleCollection = async (item, sourceBtn = null) => {
  // Jika benar-benar tamu (tidak pernah login di tab/storage ini), tampilkan ajakan login.
  // Jika token dihapus/rusak lewat DevTools, tetap teruskan ke apiFetch agar server membalas 401
  // dan handler global mengarahkan ulang ke login.html dengan pesan sesi berakhir.
  if (!isLoggedIn() && !hadSession && !localStorage.getItem("userRole")) {
    showToast("warning", "Silakan masuk terlebih dahulu untuk menyimpan ke Daftar Saya.");
    return;
  }

  const mediaId = Number(item.id);
  if (pendingCollectionToggles.has(mediaId)) return;
  pendingCollectionToggles.add(mediaId);
  const wasInCollection = state.collectionIds.has(mediaId);

  try {
    if (wasInCollection) {
      await apiFetch(`/collection/${mediaId}`, { method: "DELETE" });
      state.collectionIds.delete(mediaId);
      state.collectionMedia = state.collectionMedia.filter((m) => m.id !== mediaId);
      const target = state.allMedia.find((m) => m.id === mediaId);
      if (target && typeof target.collectors_count === "number" && target.collectors_count > 0) {
        target.collectors_count -= 1;
      }
      showToast("info", `"${item.title}" dihapus dari Daftar Saya.`);
    } else {
      await apiFetch("/collection", {
        method: "POST",
        body: JSON.stringify({ media_id: mediaId }),
      });
      state.collectionIds.add(mediaId);
      if (!state.collectionMedia.some((m) => m.id === mediaId)) {
        state.collectionMedia.unshift({ ...item });
      }
      ensureTrackerEntry(mediaId);
      const target = state.allMedia.find((m) => m.id === mediaId);
      if (target && typeof target.collectors_count === "number") {
        target.collectors_count += 1;
      }
      showToast("success", `"${item.title}" ditambahkan ke Daftar Saya.`);
    }

    updateCollectionBadge(state.collectionIds.size);
    if (sourceBtn) triggerPop(sourceBtn);
    document.querySelectorAll("[data-collection-badge]").forEach((b) => triggerPop(b));

    if (state.mode === "home") {
      renderBillboard({ keepTimer: true });
      renderSwimlanes();
    } else {
      if (state.mode === "collection") {
        renderCollectionInsights(false);
        renderContinueRail();
      }
      renderView({ animate: false });
    }
  } catch (error) {
    if (error.status !== 401) {
      showToast("error", error.message || "Gagal memperbarui Daftar Saya.");
    }
  } finally {
    pendingCollectionToggles.delete(mediaId);
  }
};

// =========================================================================
// Full-Bleed Netflix-Class Cinema Billboard (Beranda)
// =========================================================================
const renderBillboard = ({ keepTimer = false } = {}) => {
  if (state.mode !== "home" || billboardItems.length === 0) {
    clearBillboardTimer();
    heroBillboard.classList.add("hidden");
    return;
  }

  heroBillboard.classList.remove("hidden");
  const idx =
    ((state.spotlightIndex % billboardItems.length) + billboardItems.length) %
    billboardItems.length;
  state.spotlightIndex = idx;
  const item = billboardItems[idx];
  const palette = getPosterPalette(item);
  const inCollection = state.collectionIds.has(item.id);
  const genres = parseGenres(item.genre).slice(0, 3);

  const backdropHTML = item.cover_url
    ? `<img src="${escapeHTML(item.cover_url)}" alt="" aria-hidden="true" class="fp-ken-burns absolute inset-0 h-full w-full object-cover object-center opacity-60 blur-[2px]" />`
    : `<div class="absolute inset-0" style="background: radial-gradient(circle at 74% 38%, ${palette.accent}35 0%, ${palette.bg2} 55%, #0a0a0c 90%);" aria-hidden="true"></div>`;

  const filmstripHTML = billboardItems
    .map((s, i) => {
      const active = i === idx;
      return `
        <button
          type="button"
          data-billboard-dot="${i}"
          aria-label="Sorotan ${i + 1}: ${escapeHTML(s.title)}"
          class="relative flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg border px-2 py-2 text-left transition duration-200 backdrop-blur-md ${
            active
              ? "border-white/40 bg-black/65"
              : "border-white/10 bg-black/35 opacity-65 hover:opacity-100 hover:border-white/25"
          }"
        >
          <div class="w-7 shrink-0 overflow-hidden rounded border border-white/15">
            ${renderPosterHTML(s, { size: "thumb" })}
          </div>
          <div class="hidden min-w-0 flex-1 sm:block">
            <p class="truncate text-[11px] font-semibold text-white">${escapeHTML(s.title)}</p>
            <p class="font-mono text-[9px] tabular-nums text-white/65">${escapeHTML(formatType(s.type))} &bull; &#9733; ${Number(s.rating ?? 0).toFixed(1)}</p>
          </div>
          ${
            active
              ? `<span class="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/20"><span class="fp-hero-progress-bar block h-full w-full bg-fp-accent"></span></span>`
              : ""
          }
        </button>
      `;
    })
    .join("");

  heroBillboard.innerHTML = `
    <div
      data-billboard-stage
      class="${billboardPaused ? "fp-hero-paused" : ""} relative flex min-h-[590px] w-full flex-col justify-end overflow-hidden bg-[#0a0a0c] pt-24 pb-20 sm:min-h-[650px] sm:pt-28 lg:min-h-[700px] lg:pb-24"
    >
      ${backdropHTML}
      <!-- Multi-stop cinema scrim blending seamlessly into page background -->
      <div class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0a0c] via-[#0a0a0c]/75 to-[#0a0a0c]/20" aria-hidden="true"></div>
      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-fp-bg via-[#0a0a0c]/30 to-[#0a0a0c]/55" aria-hidden="true"></div>

      <div class="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div class="fp-spotlight-enter grid grid-cols-1 items-end gap-8 md:grid-cols-12 lg:gap-12">
          <!-- Left: Netflix Billboard Title & CTAs -->
          <div class="md:col-span-8 lg:col-span-7">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="inline-flex items-center gap-1.5 rounded bg-fp-accent px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] text-white uppercase">
                Sorotan #${idx + 1} &bull; ${escapeHTML(formatType(item.type))}
              </span>
              <span class="rounded border border-white/25 bg-black/45 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/90 uppercase backdrop-blur-sm">
                ${escapeHTML(formatStatus(item.status))}
              </span>
            </div>

            <h1 class="mt-4 font-display text-4xl font-semibold tracking-tight text-white drop-shadow-lg sm:text-5xl lg:text-6xl leading-[1.04]">
              ${escapeHTML(item.title)}
            </h1>

            <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs tabular-nums text-white/85">
              <span class="inline-flex items-center gap-1 font-bold text-amber-300">
                &#9733; ${Number(item.rating ?? 0).toFixed(1)}
              </span>
              <span>${escapeHTML(item.release_year || "—")}</span>
              <span>${escapeHTML(formatUnit(item.type, item.episodes_or_chapters))}</span>
              <span class="text-white/65">${genres.map((g) => escapeHTML(g)).join(" &bull; ")}</span>
            </div>

            <p class="mt-4 max-w-xl text-sm leading-relaxed text-white/80 line-clamp-3 sm:text-[15px]">
              ${escapeHTML((item.synopsis || "Belum ada sinopsis untuk judul unggulan ini.").trim())}
            </p>

            <div class="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-billboard-detail="${item.id}"
                class="fp-btn-press inline-flex cursor-pointer items-center gap-2.5 rounded-lg bg-[#f4f1ea] px-6 py-3 text-sm font-bold text-[#111114] shadow-xl hover:bg-white"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/></svg>
                <span>Lihat Detail</span>
              </button>

              <button
                type="button"
                data-collection-toggle="${item.id}"
                class="fp-btn-press inline-flex cursor-pointer items-center gap-2 rounded-lg border px-5 py-3 text-sm font-semibold backdrop-blur-md ${
                  inCollection
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/30 bg-white/10 text-white hover:bg-white/20"
                }"
              >
                ${
                  inCollection
                    ? `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><span>Di Daftar Saya</span>`
                    : `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Daftar Saya</span>`
                }
              </button>

              <button
                type="button"
                data-random-pick
                class="fp-btn-press inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-black/40 px-4 py-3 text-xs font-semibold text-white/85 backdrop-blur-md hover:border-white/40 hover:text-white"
                title="Pilihan acak (R)"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/></svg>
                <span>Acak</span>
              </button>
            </div>
          </div>

          <!-- Right: Crisp Floating 2:3 Poster Showcase (Desktop) -->
          <div class="hidden md:col-span-4 md:flex md:justify-end lg:col-span-5">
            <button
              type="button"
              data-billboard-detail="${item.id}"
              data-billboard-poster
              class="group w-[220px] cursor-pointer overflow-hidden rounded-xl border border-white/20 bg-black/40 shadow-2xl shadow-black/70 hover:border-fp-accent lg:w-[250px]"
            >
              ${renderPosterHTML(item, { size: "hero", eager: true })}
            </button>
          </div>
        </div>

        <!-- Filmstrip Selector -->
        ${
          billboardItems.length > 1
            ? `<div class="mt-8 flex items-stretch gap-2">${filmstripHTML}</div>`
            : ""
        }
      </div>
    </div>
  `;

  const posterBtn = heroBillboard.querySelector("[data-billboard-poster]");
  if (posterBtn) attachMagneticTilt(posterBtn, { maxTilt: 5 });

  const stage = heroBillboard.querySelector("[data-billboard-stage]");
  if (stage) {
    stage.addEventListener("pointerenter", () => {
      billboardPaused = true;
      stage.classList.add("fp-hero-paused");
      clearBillboardTimer();
    });
    stage.addEventListener("pointerleave", () => {
      billboardPaused = false;
      stage.classList.remove("fp-hero-paused");
      scheduleBillboardAdvance();
    });
  }

  if (!keepTimer) scheduleBillboardAdvance();
};

// =========================================================================
// Netflix-Style Horizontal Swimlanes (Beranda)
// =========================================================================
const renderSwimlaneCard = (item, { showProgress = false } = {}) => {
  const inCollection = state.collectionIds.has(item.id);
  const loggedIn = isLoggedIn();
  const entry = inCollection ? getTrackerEntry(item.id) : null;
  const maxCount = Number(item.episodes_or_chapters) || 0;
  const pct =
    entry && maxCount > 0 ? Math.min(100, Math.round((entry.progress / maxCount) * 100)) : 0;
  const unit = unitLabel(item.type);

  const bookmarkCircle = loggedIn
    ? `<button
        type="button"
        data-collection-toggle="${item.id}"
        aria-label="${inCollection ? "Hapus dari Daftar Saya" : "Tambah ke Daftar Saya"}"
        title="${inCollection ? "Di Daftar Saya" : "Tambah ke Daftar Saya"}"
        class="fp-btn-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md ${
          inCollection
            ? "border-fp-emerald bg-fp-emerald text-white"
            : "border-white/35 bg-black/60 text-white hover:border-white hover:bg-black/85"
        }"
      >
        ${
          inCollection
            ? `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`
            : `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`
        }
      </button>`
    : "";

  const quickStepPill =
    showProgress && inCollection
      ? `<button
          type="button"
          data-swimlane-step="${item.id}"
          class="fp-btn-press cursor-pointer rounded-full bg-fp-accent px-2.5 py-1 font-mono text-[10px] font-bold text-white hover:bg-fp-accent-hover"
        >
          +${item.type === "film" ? 15 : 1} ${escapeHTML(unit)}
        </button>`
      : "";

  return `
    <article
      data-open-detail="${item.id}"
      tabindex="0"
      role="button"
      aria-label="Lihat detail ${escapeHTML(item.title)}"
      class="group w-[162px] shrink-0 snap-start cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-fp-accent focus-visible:ring-offset-2 focus-visible:ring-offset-fp-bg sm:w-[186px] lg:w-[200px]"
    >
      <div class="fp-cinema-card relative overflow-hidden rounded-xl border border-fp-border bg-fp-surface group-hover:border-fp-border-strong">
        ${renderPosterHTML(item, { size: "card" })}

        <div class="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1.5 bg-gradient-to-b from-black/75 via-black/25 to-transparent p-2.5">
          <span class="rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-white uppercase backdrop-blur-sm">
            ${escapeHTML(formatType(item.type))}
          </span>
          <span class="rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-amber-300 backdrop-blur-sm">
            &#9733; ${Number(item.rating ?? 0).toFixed(1)}
          </span>
        </div>

        <!-- Netflix Glass Quick Dock on Hover -->
        <div class="fp-cinema-dock absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-1.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2.5 pt-10">
          ${
            quickStepPill ||
            `<span class="inline-flex items-center gap-1 rounded-full bg-[#f4f1ea] px-2.5 py-1 text-[10px] font-bold text-[#111114]">
              <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/></svg>
              Detail
            </span>`
          }
          ${bookmarkCircle}
        </div>

        ${
          entry && entry.progress > 0
            ? `<div class="absolute inset-x-0 bottom-0 z-10 h-1 bg-black/50"><div class="h-full bg-fp-accent" style="width:${pct}%"></div></div>`
            : ""
        }
      </div>

      <div class="mt-2.5 px-0.5">
        <h3 class="line-clamp-1 text-xs font-bold text-fp-text transition-colors group-hover:text-fp-accent sm:text-[13px]">
          ${escapeHTML(item.title)}
        </h3>
        <p class="mt-0.5 font-mono text-[10px] tabular-nums text-fp-muted">
          ${escapeHTML(item.release_year || "—")} &bull; ${escapeHTML(formatUnit(item.type, item.episodes_or_chapters))}
        </p>
      </div>
    </article>
  `;
};

const renderTop10Card = (item, rank) => {
  return `
    <article
      data-open-detail="${item.id}"
      tabindex="0"
      role="button"
      aria-label="Lihat detail ${escapeHTML(item.title)}"
      class="group flex shrink-0 snap-start cursor-pointer items-end pr-1 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-fp-accent focus-visible:ring-offset-2 focus-visible:ring-offset-fp-bg"
    >
      <span class="fp-top10-num -mr-4 z-0 pb-1 sm:-mr-5" aria-hidden="true">${rank}</span>
      <div class="relative z-10 w-[142px] sm:w-[162px]">
        <div class="fp-cinema-card relative overflow-hidden rounded-xl border border-fp-border bg-fp-surface shadow-xl shadow-black/40 group-hover:border-fp-accent">
          ${renderPosterHTML(item, { size: "card" })}
          <div class="pointer-events-none absolute right-2 top-2 z-10 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-amber-300 backdrop-blur-sm">
            &#9733; ${Number(item.rating ?? 0).toFixed(1)}
          </div>
          <div class="fp-cinema-dock absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-gradient-to-t from-black/90 via-black/55 to-transparent p-2.5 pt-8">
            <span class="truncate text-[10px] font-bold text-white">${escapeHTML(formatType(item.type))}</span>
            <span class="font-mono text-[10px] text-white/80">${escapeHTML(item.release_year || "")}</span>
          </div>
        </div>
        <p class="mt-2 truncate pl-1 text-xs font-bold text-fp-text transition-colors group-hover:text-fp-accent">
          ${escapeHTML(item.title)}
        </p>
      </div>
    </article>
  `;
};

const buildSwimlaneSection = ({ key, title, kicker, items, type = null, isTop10 = false, showProgress = false }) => {
  if (!items || items.length === 0) return "";
  const laneKey = key || type || title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const cardsHTML = isTop10
    ? items.map((item, i) => renderTop10Card(item, i + 1)).join("")
    : items.map((item) => renderSwimlaneCard(item, { showProgress })).join("");

  return `
    <section class="group/row relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
      <div class="mb-4 flex items-end justify-between gap-4">
        <div>
          ${kicker ? `<p class="font-mono text-[10px] font-semibold tracking-[0.16em] text-fp-accent uppercase">${escapeHTML(kicker)}</p>` : ""}
          <h2 class="mt-0.5 font-display text-2xl font-semibold tracking-tight text-fp-text sm:text-[26px]">
            ${escapeHTML(title)}
          </h2>
        </div>
        ${
          type
            ? `<button
                type="button"
                data-see-all-type="${type}"
                class="fp-btn-press inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-fp-text-secondary hover:text-fp-accent"
              >
                <span>Lihat Semua</span>
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>`
            : ""
        }
      </div>

      <div class="relative">
        <button
          type="button"
          data-lane-scroll="-1"
          aria-label="Geser ke kiri"
          class="hidden md:flex absolute left-2 top-1/2 z-30 h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-white opacity-0 backdrop-blur-md transition duration-200 hover:scale-105 hover:bg-black group-hover/row:opacity-100"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>

        <div data-lane-scroller data-lane-key="${escapeHTML(laneKey)}" class="flex snap-x snap-mandatory gap-4 overflow-x-auto no-scrollbar pb-3 pt-1">
          ${cardsHTML}
        </div>

        <button
          type="button"
          data-lane-scroll="1"
          aria-label="Geser ke kanan"
          class="hidden md:flex absolute right-2 top-1/2 z-30 h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-white opacity-0 backdrop-blur-md transition duration-200 hover:scale-105 hover:bg-black group-hover/row:opacity-100"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
    </section>
  `;
};

const renderSwimlanes = () => {
  if (state.mode !== "home" || !state.isLoaded) return;

  const lanes = [];

  // 1. Lanjutkan Progresmu (logged in + has collection items)
  if (isLoggedIn() && state.collectionMedia.length > 0) {
    const resumeItems = state.collectionMedia
      .filter((item) => {
        const ws = getTrackerEntry(item.id)?.watchStatus || "plan";
        return ws === "watching" || ws === "plan";
      })
      .sort((a, b) => {
        const ea = getTrackerEntry(a.id)?.watchStatus === "watching" ? 1 : 0;
        const eb = getTrackerEntry(b.id)?.watchStatus === "watching" ? 1 : 0;
        return eb - ea;
      });
    if (resumeItems.length > 0) {
      lanes.push(
        buildSwimlaneSection({
          key: "resume",
          kicker: "Daftar Saya",
          title: "Lanjutkan Progresmu",
          items: resumeItems,
          showProgress: true,
        })
      );
    }
  }

  // 2. Baru Ditambahkan (memastikan konten baru dari Creator Studio langsung tampil di halaman utama)
  const newestItems = [...state.allMedia]
    .sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return Number(b.id || 0) - Number(a.id || 0);
    })
    .slice(0, 10);
  if (newestItems.length > 0) {
    lanes.push(
      buildSwimlaneSection({
        key: "newest",
        kicker: "Rilis Terbaru",
        title: "Baru Ditambahkan",
        items: newestItems,
      })
    );
  }

  // 3. Top 10 di FlipPlay2 Hari Ini (Netflix giant stroked numerals)
  const top10 = [...state.allMedia]
    .sort(
      (a, b) =>
        Number(b.rating ?? 0) - Number(a.rating ?? 0) ||
        Number(b.collectors_count ?? 0) - Number(a.collectors_count ?? 0)
    )
    .slice(0, 10);
  lanes.push(
    buildSwimlaneSection({
      key: "top10",
      kicker: "Peringkat Kurator",
      title: "Top 10 di FlipPlay2 Hari Ini",
      items: top10,
      isTop10: true,
    })
  );

  // 4. Per-Category Swimlanes
  const categoryDefs = [
    { type: "film", kicker: "Layar Lebar", title: "Film & Sinema" },
    { type: "anime", kicker: "Animasi Jepang", title: "Anime Pilihan" },
    { type: "manga", kicker: "Komik & Panel", title: "Manga Terpopuler" },
    { type: "drama", kicker: "Serial Live-Action", title: "Drama & Series" },
    { type: "light_novel", kicker: "Fiksi Ringan", title: "Light Novel Kurasi" },
  ];

  categoryDefs.forEach((cat) => {
    const items = state.allMedia
      .filter((m) => m.type === cat.type)
      .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
    if (items.length > 0) {
      lanes.push(
        buildSwimlaneSection({
          key: `cat-${cat.type}`,
          kicker: cat.kicker,
          title: cat.title,
          items,
          type: cat.type,
        })
      );
    }
  });

  // Preserve horizontal scroll positions per swimlane across re-renders
  const savedScrolls = new Map();
  swimlanesRoot.querySelectorAll("[data-lane-scroller][data-lane-key]").forEach((el) => {
    if (el.scrollLeft > 0) savedScrolls.set(el.dataset.laneKey, el.scrollLeft);
  });

  swimlanesRoot.innerHTML = lanes.join("");

  if (savedScrolls.size > 0) {
    swimlanesRoot.querySelectorAll("[data-lane-scroller][data-lane-key]").forEach((el) => {
      const prev = savedScrolls.get(el.dataset.laneKey);
      if (typeof prev === "number") el.scrollLeft = prev;
    });
  }
};

// =========================================================================
// Continue Rail (Daftar Saya Mode)
// =========================================================================
const renderContinueRail = () => {
  if (state.mode !== "collection" || !isLoggedIn() || state.collectionMedia.length === 0) {
    continueRail.classList.add("hidden");
    return;
  }

  const activeItems = state.collectionMedia
    .filter((item) => {
      const ws = getTrackerEntry(item.id)?.watchStatus || "plan";
      return ws === "watching" || ws === "plan";
    })
    .sort((a, b) => {
      const ea = getTrackerEntry(a.id)?.watchStatus === "watching" ? 1 : 0;
      const eb = getTrackerEntry(b.id)?.watchStatus === "watching" ? 1 : 0;
      return eb - ea;
    })
    .slice(0, 6);

  if (activeItems.length === 0) {
    continueRail.classList.add("hidden");
    return;
  }

  continueRail.classList.remove("hidden");
  continueRail.innerHTML = `
    <div class="mb-4">
      <p class="fp-rule-label font-mono text-[10px] font-semibold tracking-[0.16em] text-fp-accent uppercase">Akses Cepat</p>
      <h2 class="mt-1 font-display text-2xl font-semibold text-fp-text">Lanjutkan Progresmu</h2>
    </div>
    <div class="flex snap-x snap-mandatory gap-4 overflow-x-auto no-scrollbar pb-2">
      ${activeItems
        .map((item) => {
          const entry = getTrackerEntry(item.id) || { watchStatus: "plan", progress: 0 };
          const maxCount = Number(item.episodes_or_chapters) || 0;
          const pct = maxCount > 0 ? Math.min(100, Math.round((entry.progress / maxCount) * 100)) : 0;
          const unit = unitLabel(item.type);
          const step = item.type === "film" ? 15 : 1;
          return `
            <div class="flex w-[275px] shrink-0 snap-start items-center gap-3 rounded-xl border border-fp-border bg-fp-surface p-3 transition hover:border-fp-border-strong">
              <button type="button" data-rail-open="${item.id}" class="w-12 shrink-0 cursor-pointer overflow-hidden rounded-md border border-fp-border">
                ${renderPosterHTML(item, { size: "thumb" })}
              </button>
              <div class="min-w-0 flex-1">
                <button type="button" data-rail-open="${item.id}" class="block w-full cursor-pointer truncate text-left text-xs font-bold text-fp-text hover:text-fp-accent">
                  ${escapeHTML(item.title)}
                </button>
                <p class="mt-0.5 font-mono text-[10px] tabular-nums text-fp-muted">
                  ${entry.progress}${maxCount > 0 ? ` / ${maxCount}` : ""} ${escapeHTML(unit)}
                </p>
                <div class="mt-2 flex items-center gap-2">
                  <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-fp-surface-raised">
                    <div class="h-full rounded-full bg-fp-accent transition-all duration-300" style="width:${pct}%"></div>
                  </div>
                  <button type="button" data-rail-step="${item.id}" data-rail-delta="${step}" class="fp-btn-press cursor-pointer rounded-md bg-fp-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-white hover:bg-fp-accent-hover">
                    +${step}
                  </button>
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
};

// =========================================================================
// Collection Insights Dashboard (5 Types including Film + Count-Up)
// =========================================================================
const renderCollectionInsights = (shouldCountUp = false) => {
  if (state.mode !== "collection" || !isLoggedIn()) {
    collectionInsights.classList.add("hidden");
    return;
  }

  collectionInsights.classList.remove("hidden");
  const stats = computeCollectionStats(state.collectionMedia);
  const total = stats.total || 0;
  const typeRows = [
    { key: "anime", label: "Anime", color: "bg-fp-accent" },
    { key: "film", label: "Film", color: "bg-rose-400" },
    { key: "manga", label: "Manga", color: "bg-fp-gold" },
    { key: "drama", label: "Drama", color: "bg-fp-sky" },
    { key: "light_novel", label: "Light Novel", color: "bg-fp-emerald" },
  ];

  const segmentedBar =
    total > 0
      ? typeRows
          .map((t) => {
            const count = stats.byType[t.key] || 0;
            const pct = (count / total) * 100;
            return pct > 0
              ? `<div class="${t.color} h-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style="width:${pct}%" title="${t.label}: ${count}"></div>`
              : "";
          })
          .join("")
      : `<div class="h-full w-full bg-fp-surface-raised"></div>`;

  const legend = typeRows
    .map(
      (t) => `
      <span class="inline-flex items-center gap-1.5 text-xs text-fp-text-secondary">
        <span class="h-2 w-2 rounded-full ${t.color}"></span>
        <span>${t.label}</span>
        <span class="font-mono font-semibold tabular-nums text-fp-text">${stats.byType[t.key] || 0}</span>
      </span>
    `
    )
    .join("");

  collectionInsights.innerHTML = `
    <div class="fp-content-fade rounded-2xl border border-fp-border bg-fp-surface p-5 sm:p-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="fp-rule-label font-mono text-[10px] font-semibold tracking-[0.16em] text-fp-accent uppercase">Ringkasan Daftar Saya</p>
          <h2 class="mt-1.5 font-display text-2xl font-semibold text-fp-text">Pelacak &amp; Statistik Pribadi</h2>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-export-tracker class="fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-fp-border bg-fp-bg px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Ekspor JSON
          </button>
          <label class="fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-fp-border bg-fp-bg px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Impor JSON
            <input type="file" accept="application/json,.json" data-import-tracker class="hidden" />
          </label>
        </div>
      </div>

      <div class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="rounded-xl border border-fp-border bg-fp-bg/60 p-4">
          <p class="font-mono text-[10px] tracking-[0.12em] text-fp-muted uppercase">Total Judul</p>
          <p data-kpi="total" class="mt-1 font-mono text-2xl font-semibold tabular-nums text-fp-text">${stats.total}</p>
          <p class="mt-0.5 text-[11px] text-fp-text-secondary">${stats.watchingCount} sedang diikuti</p>
        </div>
        <div class="rounded-xl border border-fp-border bg-fp-bg/60 p-4">
          <p class="font-mono text-[10px] tracking-[0.12em] text-fp-muted uppercase">Selesai</p>
          <p data-kpi="completed" class="mt-1 font-mono text-2xl font-semibold tabular-nums text-fp-emerald">${stats.completedCount}</p>
          <p class="mt-0.5 text-[11px] text-fp-text-secondary">${stats.planCount} dalam rencana</p>
        </div>
        <div class="rounded-xl border border-fp-border bg-fp-bg/60 p-4">
          <p class="font-mono text-[10px] tracking-[0.12em] text-fp-muted uppercase">Progres Tercatat</p>
          <p data-kpi="units" class="mt-1 font-mono text-2xl font-semibold tabular-nums text-fp-accent">${stats.totalProgressUnits}</p>
          <p class="mt-0.5 text-[11px] text-fp-text-secondary">eps / ch / vol / mnt</p>
        </div>
        <div class="rounded-xl border border-fp-border bg-fp-bg/60 p-4">
          <p class="font-mono text-[10px] tracking-[0.12em] text-fp-muted uppercase">Rata-rata Skor</p>
          <p data-kpi="avg" class="mt-1 font-mono text-2xl font-semibold tabular-nums text-fp-gold">${stats.avgRating.toFixed(1)}</p>
          <p class="mt-0.5 text-[11px] text-fp-text-secondary">${stats.avgPersonalRating !== null ? `Skor pribadi: ${stats.avgPersonalRating.toFixed(1)}` : "Belum ada skor pribadi"}</p>
        </div>
      </div>

      <div class="mt-5">
        <div class="flex h-2 w-full overflow-hidden rounded-full bg-fp-surface-raised">${segmentedBar}</div>
        <div class="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5">${legend}</div>
      </div>
    </div>
  `;

  if (shouldCountUp) {
    animateCountUp(collectionInsights.querySelector('[data-kpi="total"]'), stats.total);
    animateCountUp(collectionInsights.querySelector('[data-kpi="completed"]'), stats.completedCount);
    animateCountUp(collectionInsights.querySelector('[data-kpi="units"]'), stats.totalProgressUnits);
    animateCountUp(collectionInsights.querySelector('[data-kpi="avg"]'), stats.avgRating, { decimals: 1 });
  }
};

// =========================================================================
// Explorer Filter Pipeline & View Renderers
// =========================================================================
const getActiveDataset = () =>
  state.mode === "collection" ? state.collectionMedia : state.allMedia;

const syncFilterSelectOptions = () => {
  if (state.mode === "collection") {
    statusFilter.innerHTML = `
      <option value="all">Semua Status Pribadi</option>
      ${WATCH_STATUSES.map((s) => `<option value="${s.id}">${escapeHTML(s.label)}</option>`).join("")}
    `;
    statusFilter.value = state.personalStatus;

    sortSelect.innerHTML = `
      <option value="latest">Terbaru</option>
      <option value="progress_desc">Progres Tertinggi</option>
      <option value="personal_desc">Skor Pribadi</option>
      <option value="rating_desc">Rating Katalog</option>
      <option value="title_asc">Judul A–Z</option>
    `;
    const valid = ["latest", "progress_desc", "personal_desc", "rating_desc", "title_asc"];
    if (!valid.includes(state.sort)) state.sort = "latest";
    sortSelect.value = state.sort;
  } else {
    statusFilter.innerHTML = `
      <option value="all">Semua Status</option>
      <option value="ongoing">Ongoing</option>
      <option value="completed">Completed</option>
      <option value="upcoming">Upcoming</option>
    `;
    statusFilter.value = state.status;

    sortSelect.innerHTML = `
      <option value="latest">Terbaru</option>
      <option value="rating_desc">Rating Tertinggi</option>
      <option value="popular">Terpopuler</option>
      <option value="year_desc">Tahun Terbaru</option>
      <option value="title_asc">Judul A–Z</option>
    `;
    const valid = ["latest", "rating_desc", "popular", "year_desc", "title_asc"];
    if (!valid.includes(state.sort)) state.sort = "latest";
    sortSelect.value = state.sort;
  }
};

const renderTypePills = (instant = false) => {
  typePillsEl.querySelectorAll("[data-type-pill]").forEach((btn) => {
    const active = btn.dataset.typePill === state.type;
    btn.dataset.typeActive = active ? "true" : "false";
    btn.className = active
      ? "relative z-10 shrink-0 fp-btn-press cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-fp-bg transition-colors"
      : "relative z-10 shrink-0 fp-btn-press cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-fp-text-secondary transition-colors hover:text-fp-text";
  });
  typeIndicator.update(instant);
};

const renderGenreChips = () => {
  const counts = new Map();
  getActiveDataset().forEach((item) => {
    parseGenres(item.genre).forEach((g) => counts.set(g, (counts.get(g) || 0) + 1));
  });

  const sortedGenres = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 14)
    .map(([name]) => name);

  if (sortedGenres.length === 0) {
    genreChipsEl.innerHTML = "";
    return;
  }

  const allActive = state.genre === "all";
  let html = `
    <button
      type="button"
      data-genre-chip="all"
      class="shrink-0 fp-btn-press cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${
        allActive
          ? "border-fp-accent bg-fp-accent/15 text-fp-accent"
          : "border-fp-border bg-transparent text-fp-muted hover:border-fp-border-strong hover:text-fp-text"
      }"
    >
      Semua Genre
    </button>
  `;

  html += sortedGenres
    .map((g) => {
      const active = state.genre.toLowerCase() === g.toLowerCase();
      return `
        <button
          type="button"
          data-genre-chip="${escapeHTML(g)}"
          class="shrink-0 fp-btn-press cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-medium ${
            active
              ? "border-fp-accent bg-fp-accent/15 text-fp-accent font-semibold"
              : "border-fp-border bg-transparent text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text"
          }"
        >
          ${escapeHTML(g)}
        </button>
      `;
    })
    .join("");

  genreChipsEl.innerHTML = html;
};

const hasActiveFilters = () =>
  state.search.trim() !== "" ||
  state.type !== "all" ||
  state.genre !== "all" ||
  (state.mode === "collection" ? state.personalStatus !== "all" : state.status !== "all");

const getFilteredMedia = () => {
  const q = state.search.trim().toLowerCase();
  const list = getActiveDataset().filter((item) => {
    if (state.type !== "all" && item.type !== state.type) return false;
    if (state.genre !== "all") {
      const hasGenre = parseGenres(item.genre).some(
        (g) => g.toLowerCase() === state.genre.toLowerCase()
      );
      if (!hasGenre) return false;
    }

    if (state.mode === "collection") {
      if (state.personalStatus !== "all") {
        const ws = getTrackerEntry(item.id)?.watchStatus || "plan";
        if (ws !== state.personalStatus) return false;
      }
    } else if (state.status !== "all" && item.status !== state.status) {
      return false;
    }

    if (q) {
      const haystack = `${item.title} ${item.genre} ${item.synopsis || ""} ${item.release_year || ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...list];
  switch (state.sort) {
    case "rating_desc":
      sorted.sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
      break;
    case "popular":
      sorted.sort(
        (a, b) =>
          Number(b.collectors_count ?? 0) - Number(a.collectors_count ?? 0) ||
          Number(b.rating ?? 0) - Number(a.rating ?? 0)
      );
      break;
    case "year_desc":
      sorted.sort((a, b) => Number(b.release_year ?? 0) - Number(a.release_year ?? 0));
      break;
    case "title_asc":
      sorted.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
      break;
    case "progress_desc":
      sorted.sort((a, b) => {
        const ea = getTrackerEntry(a.id)?.progress || 0;
        const eb = getTrackerEntry(b.id)?.progress || 0;
        const pa = a.episodes_or_chapters ? ea / a.episodes_or_chapters : ea;
        const pb = b.episodes_or_chapters ? eb / b.episodes_or_chapters : eb;
        return pb - pa;
      });
      break;
    case "personal_desc":
      sorted.sort((a, b) => {
        const ra = getTrackerEntry(a.id)?.personalRating ?? -1;
        const rb = getTrackerEntry(b.id)?.personalRating ?? -1;
        return rb - ra;
      });
      break;
    default:
      sorted.sort((a, b) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : Number(a.id || 0);
        const tb = b.created_at ? new Date(b.created_at).getTime() : Number(b.id || 0);
        return tb - ta;
      });
      break;
  }

  return sorted;
};

const renderTrackerBar = (item) => {
  if (!isLoggedIn() || !state.collectionIds.has(item.id) || state.mode !== "collection") {
    return "";
  }
  const entry = getTrackerEntry(item.id) || { watchStatus: "plan", progress: 0 };
  const maxCount = Number(item.episodes_or_chapters) || 0;
  const pct = maxCount > 0 ? Math.min(100, Math.round((entry.progress / maxCount) * 100)) : 0;
  const unit = unitLabel(item.type);
  const step = item.type === "film" ? 15 : 1;

  return `
    <div class="mt-3 rounded-lg border border-fp-border bg-fp-surface-subtle p-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${watchStatusClasses(entry.watchStatus)}">
          ${escapeHTML(watchStatusLabel(entry.watchStatus))}
        </span>
        <span class="font-mono text-[10px] font-semibold tabular-nums text-fp-text-secondary">
          ${entry.progress}${maxCount > 0 ? `/${maxCount}` : ""} ${escapeHTML(unit)}
        </span>
      </div>
      <div class="mt-2 flex items-center gap-2">
        <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-fp-surface-raised">
          <div class="h-full rounded-full bg-fp-accent transition-all duration-300" style="width:${pct}%"></div>
        </div>
        <button type="button" data-quick-step="${item.id}" data-step-delta="${step}" class="fp-btn-press shrink-0 cursor-pointer rounded-md bg-fp-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-white hover:bg-fp-accent-hover">
          +${step}
        </button>
      </div>
    </div>
  `;
};

const renderGridCard = (item) => {
  const inCollection = state.collectionIds.has(item.id);
  const loggedIn = isLoggedIn();
  const bookmarkBtn = loggedIn
    ? `<button
        type="button"
        data-collection-toggle="${item.id}"
        aria-label="${inCollection ? "Hapus dari Daftar Saya" : "Tambah ke Daftar Saya"}"
        title="${inCollection ? "Di Daftar Saya" : "Tambah ke Daftar Saya"}"
        class="fp-btn-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md ${
          inCollection
            ? "border-fp-emerald bg-fp-emerald text-white"
            : "border-white/30 bg-black/60 text-white hover:border-white hover:bg-black/85"
        }"
      >
        ${
          inCollection
            ? `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`
            : `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`
        }
      </button>`
    : "";

  return `
    <article data-open-detail="${item.id}" tabindex="0" role="button" aria-label="Lihat detail ${escapeHTML(item.title)}" class="group flex cursor-pointer flex-col rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-fp-accent focus-visible:ring-offset-2 focus-visible:ring-offset-fp-bg">
      <div class="fp-card-interactive fp-cinema-card relative overflow-hidden rounded-xl border border-fp-border bg-fp-surface group-hover:border-fp-border-strong">
        ${renderPosterHTML(item, { size: "card" })}

        <div class="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/25 to-transparent p-2.5">
          <span class="rounded bg-black/65 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase backdrop-blur-sm">
            ${escapeHTML(formatType(item.type))}
          </span>
          <span class="rounded bg-black/65 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-amber-300 backdrop-blur-sm">
            &#9733; ${Number(item.rating ?? 0).toFixed(1)}
          </span>
        </div>

        <div class="fp-cinema-dock absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2.5 pt-10">
          <span class="inline-flex items-center gap-1 rounded-full bg-[#f4f1ea] px-2.5 py-1 text-[10px] font-bold text-[#111114]">
            <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/></svg>
            Detail
          </span>
          ${bookmarkBtn}
        </div>
      </div>

      <div class="mt-3 flex flex-1 flex-col">
        <h3 class="line-clamp-2 text-sm font-bold leading-snug text-fp-text transition-colors group-hover:text-fp-accent">
          ${escapeHTML(item.title)}
        </h3>
        <p class="mt-1 line-clamp-1 text-xs text-fp-text-secondary">${escapeHTML(item.genre)}</p>
        <div class="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-fp-muted">
          <span>${escapeHTML(item.release_year || "—")} &bull; ${escapeHTML(formatUnit(item.type, item.episodes_or_chapters))}</span>
          <span class="capitalize">${escapeHTML(formatStatus(item.status))}</span>
        </div>
        ${renderTrackerBar(item)}
      </div>
    </article>
  `;
};

const renderListCard = (item) => {
  const inCollection = state.collectionIds.has(item.id);
  const loggedIn = isLoggedIn();
  const genres = parseGenres(item.genre).slice(0, 3);

  return `
    <article
      data-open-detail="${item.id}"
      tabindex="0"
      role="button"
      aria-label="Lihat detail ${escapeHTML(item.title)}"
      class="fp-card-interactive group flex cursor-pointer items-start gap-4 rounded-xl border border-fp-border bg-fp-surface p-3.5 transition duration-300 hover:-translate-y-0.5 hover:border-fp-border-strong hover:shadow-xl hover:shadow-black/20 outline-none focus-visible:ring-2 focus-visible:ring-fp-accent focus-visible:ring-offset-2 focus-visible:ring-offset-fp-bg sm:gap-5 sm:p-4"
    >
      <div class="w-16 shrink-0 overflow-hidden rounded-lg border border-fp-border sm:w-20">
        ${renderPosterHTML(item, { size: "card" })}
      </div>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded border border-fp-accent/35 bg-fp-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-fp-accent">
            ${escapeHTML(formatType(item.type))}
          </span>
          <span class="rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadgeClasses(item.status)}">
            ${escapeHTML(formatStatus(item.status))}
          </span>
          <span class="font-mono text-[11px] font-semibold tabular-nums text-fp-gold">
            &#9733; ${Number(item.rating ?? 0).toFixed(1)}
          </span>
          <span class="font-mono text-[11px] tabular-nums text-fp-muted">
            ${escapeHTML(item.release_year || "—")} &bull; ${escapeHTML(formatUnit(item.type, item.episodes_or_chapters))}
          </span>
        </div>

        <h3 class="mt-1.5 font-display text-lg font-semibold leading-tight text-fp-text transition-colors group-hover:text-fp-accent sm:text-xl">
          ${escapeHTML(item.title)}
        </h3>
        <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-fp-text-secondary">
          ${escapeHTML((item.synopsis || "Belum ada sinopsis.").trim())}
        </p>

        <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
          ${genres.map((g) => `<span class="rounded-full border border-fp-border bg-fp-surface-subtle px-2 py-0.5 text-[10px] text-fp-text-secondary">${escapeHTML(g)}</span>`).join("")}
        </div>
        ${renderTrackerBar(item)}
      </div>

      <div class="hidden shrink-0 flex-col items-end gap-2 sm:flex">
        ${
          loggedIn
            ? `<button
                type="button"
                data-collection-toggle="${item.id}"
                class="fp-btn-press cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  inCollection
                    ? "border-fp-emerald/40 bg-fp-emerald/10 text-fp-emerald hover:border-fp-danger/40 hover:bg-fp-danger/10 hover:text-fp-danger"
                    : "border-fp-border-strong bg-fp-surface-raised text-fp-text hover:border-fp-accent hover:text-fp-accent"
                }"
              >
                ${inCollection ? "&#10003; Di Daftar" : "+ Daftar Saya"}
              </button>`
            : ""
        }
        <span class="font-mono text-[10px] tabular-nums text-fp-muted">${Number(item.collectors_count ?? 0)} kolektor</span>
      </div>
    </article>
  `;
};

const renderPagination = (totalItems) => {
  paginationEl.innerHTML = "";
  const totalPages = Math.max(1, Math.ceil(totalItems / state.perPage));
  if (totalPages <= 1) {
    paginationEl.classList.add("hidden");
    return;
  }
  paginationEl.classList.remove("hidden");
  if (state.page > totalPages) state.page = totalPages;

  const startItem = (state.page - 1) * state.perPage + 1;
  const endItem = Math.min(totalItems, state.page * state.perPage);

  const pageButtons = [];
  for (let p = 1; p <= totalPages; p++) {
    const active = p === state.page;
    pageButtons.push(`
      <button type="button" data-page="${p}" class="fp-btn-press h-8 min-w-[32px] cursor-pointer rounded-lg border px-2 font-mono text-xs font-semibold tabular-nums ${
        active
          ? "border-fp-accent bg-fp-accent text-white"
          : "border-fp-border bg-fp-surface text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text"
      }">${p}</button>
    `);
  }

  paginationEl.innerHTML = `
    <p class="font-mono text-xs tabular-nums text-fp-muted">
      Menampilkan <span class="text-fp-text">${startItem}&ndash;${endItem}</span> dari <span class="text-fp-text">${totalItems}</span> judul
    </p>
    <div class="flex items-center gap-1.5">
      <button type="button" data-page="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""} class="fp-btn-press cursor-pointer rounded-lg border border-fp-border bg-fp-surface px-3 py-1.5 text-xs font-semibold text-fp-text hover:border-fp-border-strong disabled:cursor-not-allowed disabled:opacity-40">&larr; Prev</button>
      ${pageButtons.join("")}
      <button type="button" data-page="${state.page + 1}" ${state.page >= totalPages ? "disabled" : ""} class="fp-btn-press cursor-pointer rounded-lg border border-fp-border bg-fp-surface px-3 py-1.5 text-xs font-semibold text-fp-text hover:border-fp-border-strong disabled:cursor-not-allowed disabled:opacity-40">Next &rarr;</button>
    </div>
  `;
};

const syncViewToggleUI = () => {
  if (state.view === "grid") {
    viewGridBtn.className = "fp-btn-press cursor-pointer rounded-md bg-fp-surface-raised p-1.5 text-fp-text";
    viewListBtn.className = "fp-btn-press cursor-pointer rounded-md p-1.5 text-fp-muted hover:text-fp-text";
  } else {
    viewListBtn.className = "fp-btn-press cursor-pointer rounded-md bg-fp-surface-raised p-1.5 text-fp-text";
    viewGridBtn.className = "fp-btn-press cursor-pointer rounded-md p-1.5 text-fp-muted hover:text-fp-text";
  }
};

const renderView = ({ animate = true, instantPill = false } = {}) => {
  if (!state.isLoaded || state.mode === "home") return;

  if (state.mode === "collection" && !isLoggedIn()) {
    filterBar.classList.add("hidden");
    mediaGrid.classList.add("hidden");
    emptyState.classList.add("hidden");
    paginationEl.classList.add("hidden");
    guestCollectionState.classList.remove("hidden");
    return;
  }

  guestCollectionState.classList.add("hidden");
  filterBar.classList.remove("hidden");

  renderTypePills(instantPill);
  renderGenreChips();
  syncViewToggleUI();

  searchClearBtn.classList.toggle("hidden", state.search.trim() === "");
  resetFiltersBtn.classList.toggle("hidden", !hasActiveFilters());

  const filtered = getFilteredMedia();
  resultCountEl.textContent = `${filtered.length} judul`;

  if (filtered.length === 0) {
    mediaGrid.innerHTML = "";
    mediaGrid.classList.add("hidden");
    paginationEl.classList.add("hidden");

    if (state.mode === "collection" && state.collectionMedia.length === 0) {
      emptyTitle.textContent = "Daftar Sayamu Masih Kosong";
      emptyMessage.textContent =
        "Simpan film, anime, manga, drama, atau light novel favoritmu dari katalog untuk mulai melacak progres.";
      emptyActionBtn.textContent = "Jelajahi Katalog";
    } else {
      emptyTitle.textContent = "Tidak Ada Judul Ditemukan";
      emptyMessage.textContent =
        "Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.";
      emptyActionBtn.textContent = "Reset Filter";
    }
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  mediaGrid.classList.remove("hidden");

  const totalPages = Math.max(1, Math.ceil(filtered.length / state.perPage));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * state.perPage;
  const pageItems = filtered.slice(start, start + state.perPage);

  if (state.view === "list") {
    mediaGrid.className = "space-y-3";
    mediaGrid.innerHTML = pageItems.map(renderListCard).join("");
  } else {
    mediaGrid.className = "grid grid-cols-2 gap-5 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 xl:grid-cols-5";
    mediaGrid.innerHTML = pageItems.map(renderGridCard).join("");
  }

  const sig = `${state.mode}|${state.type}|${state.genre}|${state.status}|${state.personalStatus}|${state.sort}|${state.view}|${state.page}|${state.search}`;
  if (animate || sig !== lastRenderSignature) {
    staggerReveal(mediaGrid, "[data-open-detail]", { stepMs: 28, maxDelayMs: 240 });
    lastRenderSignature = sig;
  }

  renderPagination(filtered.length);
};

// =========================================================================
// Mode Switching (Beranda / Jelajahi / Daftar Saya)
// =========================================================================
const syncModeUI = (instant = false) => {
  const isHome = state.mode === "home";
  const isExplore = state.mode === "explore";
  const isCol = state.mode === "collection";

  document.body.dataset.heroMode = isHome ? "true" : "false";
  syncHeaderScrollState();

  heroBillboard.classList.toggle("hidden", !isHome);
  swimlanesView.classList.toggle("hidden", !isHome);
  explorerView.classList.toggle("hidden", isHome);

  if (navTabHome) {
    navTabHome.className = isHome
      ? "fp-nav-link-active fp-btn-press cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-fp-text"
      : "fp-nav-link fp-btn-press cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:bg-fp-surface-raised hover:text-fp-text";
  }
  if (navTabExplore) {
    navTabExplore.className = isExplore
      ? "fp-nav-link-active fp-btn-press cursor-pointer rounded-lg bg-fp-surface-raised px-3 py-1.5 text-xs font-semibold text-fp-text"
      : "fp-nav-link fp-btn-press cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:bg-fp-surface-raised hover:text-fp-text";
  }
  if (navTabCollection) {
    navTabCollection.className = isCol
      ? "fp-nav-link-active fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-fp-surface-raised px-3 py-1.5 text-xs font-semibold text-fp-text"
      : "fp-nav-link fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:bg-fp-surface-raised hover:text-fp-text";
  }

  tabExplore.dataset.modeActive = isExplore ? "true" : "false";
  tabCollection.dataset.modeActive = isCol ? "true" : "false";
  tabExplore.className = isExplore
    ? "relative z-10 fp-btn-press cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
    : "relative z-10 fp-btn-press cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold text-fp-text-secondary transition-colors hover:text-fp-text";
  tabCollection.className = isCol
    ? "relative z-10 fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
    : "relative z-10 fp-btn-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-fp-text-secondary transition-colors hover:text-fp-text";
  modeIndicator.update(instant);

  if (isCol) {
    sectionKicker.textContent = "Daftar Pribadi";
    sectionHeading.textContent = "Koleksi & Pelacak Progres";
  } else {
    sectionKicker.textContent = "Indeks Katalog";
    sectionHeading.textContent = "Jelajahi Semua Judul";
  }
};

const renderAll = ({ instantIndicators = false } = {}) => {
  syncModeUI(instantIndicators);
  if (state.mode === "home") {
    renderBillboard();
    renderSwimlanes();
    insightsAnimatedForMode = false;
  } else {
    clearBillboardTimer();
    syncFilterSelectOptions();
    const shouldCount = state.mode === "collection" && !insightsAnimatedForMode;
    renderCollectionInsights(shouldCount);
    renderContinueRail();
    if (state.mode === "collection") insightsAnimatedForMode = true;
    else insightsAnimatedForMode = false;
    renderView({ animate: true, instantPill: instantIndicators });
  }
};

const switchMode = async (mode, { scrollTop = true, syncUrl = true } = {}) => {
  // Jika token dihapus lewat DevTools lalu pengguna mengakses Daftar Saya (protected),
  // panggil endpoint /collection agar 401 memicu redirect otomatis ke login.html.
  if (mode === "collection" && !isLoggedIn() && (hadSession || Boolean(localStorage.getItem("userRole")))) {
    try {
      await apiFetch("/collection");
    } catch {
      return;
    }
  }

  const prevMode = state.mode;
  state.mode = mode;
  state.page = 1;
  if (prevMode !== mode && mode !== "explore") {
    state.genre = "all";
  }
  lastRenderSignature = "";
  mobileDrawer?.classList.add("hidden");
  mobileMenuBtn?.setAttribute("aria-expanded", "false");
  if (syncUrl) syncStateToURL({ push: prevMode !== mode });
  renderAll({ instantIndicators: false });
  if (mode !== "home") {
    window.requestAnimationFrame(() => {
      modeIndicator.update(true);
      typeIndicator.update(true);
    });
  }
  if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
};

const resetFilters = () => {
  state.search = "";
  state.type = "all";
  state.status = "all";
  state.personalStatus = "all";
  state.genre = "all";
  state.page = 1;
  searchInput.value = "";
  navSearchInput.value = "";
  navSearchClear.classList.add("hidden");
  syncStateToURL();
  renderAll();
};

const pickRandomMedia = () => {
  if (state.allMedia.length === 0) {
    showToast("warning", "Katalog belum memiliki judul untuk dipilih secara acak.");
    return;
  }
  const picked = state.allMedia[Math.floor(Math.random() * state.allMedia.length)];
  openMediaModal(picked, getModalContext());
};

// =========================================================================
// Expanding Navbar Inline Search
// =========================================================================
const setNavSearchOpen = (open) => {
  navSearchWrap.classList.toggle("is-open", open);
  navSearchInput.tabIndex = open ? 0 : -1;
  if (open) {
    window.setTimeout(() => navSearchInput.focus(), 60);
  }
};

navSearchBtn.addEventListener("click", () => {
  const isOpen = navSearchWrap.classList.contains("is-open");
  if (!isOpen) setNavSearchOpen(true);
  else if (!navSearchInput.value.trim()) setNavSearchOpen(false);
  else navSearchInput.focus();
});

const handleNavSearchInput = debounce(() => {
  const val = navSearchInput.value;
  navSearchClear.classList.toggle("hidden", !val);
  state.search = val;
  searchInput.value = val;
  state.page = 1;
  if (val.trim() && state.mode === "home") {
    switchMode("explore", { scrollTop: true });
  } else if (state.mode !== "home") {
    syncStateToURL();
    renderView({ animate: true });
  }
}, 180);

navSearchInput.addEventListener("input", handleNavSearchInput);
navSearchInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (navSearchInput.value) {
      navSearchInput.value = "";
      state.search = "";
      searchInput.value = "";
      navSearchClear.classList.add("hidden");
      if (state.mode !== "home") {
        syncStateToURL();
        renderView({ animate: true });
      }
    }
    setNavSearchOpen(false);
    navSearchInput.blur();
  }
});
navSearchClear.addEventListener("click", () => {
  navSearchInput.value = "";
  state.search = "";
  searchInput.value = "";
  navSearchClear.classList.add("hidden");
  if (state.mode !== "home") {
    syncStateToURL();
    renderView({ animate: true });
  }
  navSearchInput.focus();
});

// =========================================================================
// Event Bindings
// =========================================================================
[navBrandBtn, navTabHome, mobileTabHome].forEach((el) =>
  el?.addEventListener("click", () => switchMode("home"))
);
[navTabExplore, mobileTabExplore, tabExplore, ctaOpenExplore].forEach((el) =>
  el?.addEventListener("click", () => switchMode("explore"))
);
[navTabCollection, mobileTabCollection, tabCollection].forEach((el) =>
  el?.addEventListener("click", () => switchMode("collection"))
);

document.querySelectorAll("[data-footer-mode]").forEach((btn) => {
  btn.addEventListener("click", () => switchMode(btn.dataset.footerMode));
});

// Billboard events + swipe
heroBillboard.addEventListener("click", async (e) => {
  const dot = e.target.closest("[data-billboard-dot]");
  if (dot) {
    state.spotlightIndex = Number(dot.dataset.billboardDot);
    renderBillboard();
    return;
  }
  if (e.target.closest("[data-random-pick]")) {
    pickRandomMedia();
    return;
  }
  const colBtn = e.target.closest("[data-collection-toggle]");
  if (colBtn) {
    const item = state.allMedia.find((m) => m.id === Number(colBtn.dataset.collectionToggle));
    if (!item) return;
    colBtn.disabled = true;
    try {
      await toggleCollection(item, colBtn);
    } finally {
      colBtn.disabled = false;
    }
    return;
  }
  const detailBtn = e.target.closest("[data-billboard-detail]");
  if (detailBtn) {
    const item = state.allMedia.find((m) => m.id === Number(detailBtn.dataset.billboardDetail));
    if (item) openMediaModal(item, getModalContext());
  }
});

let swipeStartX = null;
heroBillboard.addEventListener(
  "touchstart",
  (e) => {
    swipeStartX = e.changedTouches?.[0]?.clientX ?? null;
  },
  { passive: true }
);
heroBillboard.addEventListener(
  "touchend",
  (e) => {
    if (swipeStartX === null || billboardItems.length <= 1) return;
    const dx = (e.changedTouches?.[0]?.clientX ?? swipeStartX) - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 48) {
      state.spotlightIndex += dx < 0 ? 1 : -1;
      renderBillboard();
    }
  },
  { passive: true }
);

// Swimlanes delegation
swimlanesRoot.addEventListener("click", async (e) => {
  const scrollBtn = e.target.closest("[data-lane-scroll]");
  if (scrollBtn) {
    const scroller = scrollBtn.parentElement?.querySelector("[data-lane-scroller]");
    const dir = Number(scrollBtn.dataset.laneScroll);
    scroller?.scrollBy({
      left: dir * Math.max(360, (scroller.clientWidth || 600) * 0.78),
      behavior: "smooth",
    });
    return;
  }

  const seeAllBtn = e.target.closest("[data-see-all-type]");
  if (seeAllBtn) {
    state.type = seeAllBtn.dataset.seeAllType;
    state.genre = "all";
    state.search = "";
    searchInput.value = "";
    navSearchInput.value = "";
    navSearchClear.classList.add("hidden");
    switchMode("explore");
    return;
  }

  const stepBtn = e.target.closest("[data-swimlane-step]");
  if (stepBtn) {
    e.stopPropagation();
    const id = Number(stepBtn.dataset.swimlaneStep);
    const item = state.collectionMedia.find((m) => m.id === id) || state.allMedia.find((m) => m.id === id);
    if (!item) return;
    const delta = item.type === "film" ? 15 : 1;
    const { justCompleted } = incrementProgress(id, item.episodes_or_chapters, delta);
    triggerPop(stepBtn);
    renderSwimlanes();
    if (justCompleted) showToast("success", `"${item.title}" selesai!`);
    return;
  }

  const colBtn = e.target.closest("[data-collection-toggle]");
  if (colBtn) {
    e.stopPropagation();
    const id = Number(colBtn.dataset.collectionToggle);
    const item = state.allMedia.find((m) => m.id === id) || state.collectionMedia.find((m) => m.id === id);
    if (!item) return;
    colBtn.disabled = true;
    try {
      await toggleCollection(item, colBtn);
    } finally {
      colBtn.disabled = false;
    }
    return;
  }

  const card = e.target.closest("[data-open-detail]");
  if (card) {
    const id = Number(card.dataset.openDetail);
    const item = state.allMedia.find((m) => m.id === id) || state.collectionMedia.find((m) => m.id === id);
    if (item) openMediaModal(item, getModalContext());
  }
});

// Continue Rail delegation (Daftar Saya)
continueRail.addEventListener("click", (e) => {
  const stepBtn = e.target.closest("[data-rail-step]");
  if (stepBtn) {
    const id = Number(stepBtn.dataset.railStep);
    const delta = Number(stepBtn.dataset.railDelta || 1);
    const item = state.collectionMedia.find((m) => m.id === id) || state.allMedia.find((m) => m.id === id);
    if (!item) return;
    const { justCompleted } = incrementProgress(id, item.episodes_or_chapters, delta);
    triggerPop(stepBtn);
    renderCollectionInsights(false);
    renderContinueRail();
    renderView({ animate: false });
    if (justCompleted) showToast("success", `"${item.title}" selesai!`);
    return;
  }

  const openBtn = e.target.closest("[data-rail-open]");
  if (openBtn) {
    const id = Number(openBtn.dataset.railOpen);
    const item = state.allMedia.find((m) => m.id === id) || state.collectionMedia.find((m) => m.id === id);
    if (item) openMediaModal(item, getModalContext());
  }
});

// Explorer filter controls
typePillsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-type-pill]");
  if (!btn) return;
  state.type = btn.dataset.typePill;
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
});

genreChipsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-genre-chip]");
  if (!btn) return;
  const g = btn.dataset.genreChip;
  state.genre = state.genre === g && g !== "all" ? "all" : g;
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
});

const handleSearchInput = debounce(() => {
  state.search = searchInput.value;
  navSearchInput.value = searchInput.value;
  navSearchClear.classList.toggle("hidden", !searchInput.value);
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
}, 180);

searchInput.addEventListener("input", handleSearchInput);
searchInput.addEventListener("search", () => {
  state.search = searchInput.value;
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
});

searchClearBtn.addEventListener("click", () => {
  searchInput.value = "";
  navSearchInput.value = "";
  navSearchClear.classList.add("hidden");
  state.search = "";
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
  searchInput.focus();
});

statusFilter.addEventListener("change", () => {
  if (state.mode === "collection") state.personalStatus = statusFilter.value;
  else state.status = statusFilter.value;
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
});

sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  state.page = 1;
  syncStateToURL();
  renderView({ animate: true });
});

viewGridBtn.addEventListener("click", () => {
  state.view = "grid";
  localStorage.setItem(VIEW_STORAGE_KEY, "grid");
  renderView({ animate: true });
});

viewListBtn.addEventListener("click", () => {
  state.view = "list";
  localStorage.setItem(VIEW_STORAGE_KEY, "list");
  renderView({ animate: true });
});

resetFiltersBtn.addEventListener("click", resetFilters);

emptyActionBtn.addEventListener("click", () => {
  if (!state.isLoaded) {
    loadInitialData();
    return;
  }
  if (state.mode === "collection" && state.collectionMedia.length === 0) {
    switchMode("explore");
  } else {
    resetFilters();
  }
});

// Collection Insights Export / Import
collectionInsights.addEventListener("click", (e) => {
  if (e.target.closest("[data-export-tracker]")) {
    exportTrackerJSON();
    showToast("success", "Backup pelacak pribadi berhasil diunduh.");
  }
});

collectionInsights.addEventListener("change", async (e) => {
  const input = e.target.closest("[data-import-tracker]");
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const { count } = importTrackerJSON(text);
    renderCollectionInsights(true);
    renderContinueRail();
    renderView({ animate: false });
    showToast("success", `${count} entri pelacak pribadi berhasil diimpor.`);
  } catch (err) {
    showToast("error", err.message || "Gagal mengimpor file JSON.");
  } finally {
    input.value = "";
  }
});

// Explorer Grid / List delegation
mediaGrid.addEventListener("click", async (e) => {
  const stepBtn = e.target.closest("[data-quick-step]");
  if (stepBtn) {
    e.stopPropagation();
    const id = Number(stepBtn.dataset.quickStep);
    const delta = Number(stepBtn.dataset.stepDelta || 1);
    const item = state.collectionMedia.find((m) => m.id === id) || state.allMedia.find((m) => m.id === id);
    if (!item) return;
    const { justCompleted } = incrementProgress(id, item.episodes_or_chapters, delta);
    triggerPop(stepBtn);
    renderCollectionInsights(false);
    renderContinueRail();
    renderView({ animate: false });
    if (justCompleted) showToast("success", `"${item.title}" selesai!`);
    return;
  }

  const colBtn = e.target.closest("[data-collection-toggle]");
  if (colBtn) {
    e.stopPropagation();
    const id = Number(colBtn.dataset.collectionToggle);
    const item = state.allMedia.find((m) => m.id === id) || state.collectionMedia.find((m) => m.id === id);
    if (!item) return;
    colBtn.disabled = true;
    try {
      await toggleCollection(item, colBtn);
    } finally {
      colBtn.disabled = false;
    }
    return;
  }

  const card = e.target.closest("[data-open-detail]");
  if (card) {
    const id = Number(card.dataset.openDetail);
    const item = state.allMedia.find((m) => m.id === id) || state.collectionMedia.find((m) => m.id === id);
    if (item) openMediaModal(item, getModalContext());
  }
});

// Pagination delegation
paginationEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-page]");
  if (!btn || btn.disabled) return;
  state.page = Number(btn.dataset.page);
  syncStateToURL();
  renderView({ animate: true });
  filterBar.scrollIntoView({ behavior: "smooth", block: "start" });
});

// Keyboard accessibility for clickable media cards (Enter / Space)
const handleCardKeydown = (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target;
  if (!(card instanceof HTMLElement) || !card.hasAttribute("data-open-detail")) return;
  e.preventDefault();
  const id = Number(card.dataset.openDetail);
  const item =
    state.allMedia.find((m) => m.id === id) ||
    state.collectionMedia.find((m) => m.id === id);
  if (item) openMediaModal(item, getModalContext());
};
swimlanesRoot.addEventListener("keydown", handleCardKeydown);
mediaGrid.addEventListener("keydown", handleCardKeydown);

// Browser Back / Forward sync
window.addEventListener("popstate", () => {
  if (!state.isLoaded) return;
  hydrateStateFromURL();
  renderAll({ instantIndicators: true });
  if (state.mode !== "home") {
    window.requestAnimationFrame(() => {
      modeIndicator.update(true);
      typeIndicator.update(true);
    });
  }
});

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return;
  if (document.querySelector('[role="dialog"]')) return;
  if (e.key.toLowerCase() === "r" && state.allMedia.length > 0) {
    e.preventDefault();
    pickRandomMedia();
  }
});

// Init
initTheme();
initScrollChoreography();
renderNavigation();
attachCardPointerGlow(mediaGrid, "[data-open-detail]");
initCommandPalette({
  getMedia: () => state.allMedia,
  onSelectMedia: (item) => openMediaModal(item, getModalContext()),
  onSwitchMode: (mode) => switchMode(mode === "catalog" ? "explore" : mode),
  onRandomPick: pickRandomMedia,
});

const flash = consumeFlash();
if (flash) showToast(flash.type, flash.message);

loadInitialData();
