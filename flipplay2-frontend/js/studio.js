import { apiFetch } from "./api.js";
import { renderNavigation, requireCreatorAccess } from "./auth.js";
import { openMediaModal } from "./mediaModal.js";
import {
  animateCountUp,
  initScrollChoreography,
  staggerReveal,
} from "./motion.js";
import { renderPosterHTML } from "./poster.js";
import { initTheme } from "./theme.js";
import { confirmModal, showToast } from "./toast.js";
import {
  clearFieldErrors,
  debounce,
  escapeHTML,
  formatStatus,
  formatType,
  hideBanner,
  parseGenres,
  showBanner,
  showFieldErrors,
  statusBadgeClasses,
} from "./utils.js";

const form = document.querySelector("#media-form");
const formPanel = document.querySelector("#form-panel");
const formKicker = document.querySelector("#form-kicker");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const cancelEditBtn = document.querySelector("#cancel-edit-btn");
const coverInput = document.querySelector("#cover");
const coverDropzone = document.querySelector("#cover-dropzone");
const coverPlaceholder = document.querySelector("#cover-placeholder");
const coverPreviewImg = document.querySelector("#cover-preview-img");
const coverMeta = document.querySelector("#cover-meta");
const coverFilename = document.querySelector("#cover-filename");
const clearCoverBtn = document.querySelector("#clear-cover-btn");
const synopsisInput = document.querySelector("#synopsis");
const synopsisCount = document.querySelector("#synopsis-count");
const genreInput = document.querySelector("#genre");
const quickGenreChips = document.querySelector("#quick-genre-chips");

const studioBanner = document.querySelector("#studio-banner");
const loadingEl = document.querySelector("#studio-loading");
const tableBody = document.querySelector("#studio-table-body");
const emptyRow = document.querySelector("#studio-empty");
const paginationEl = document.querySelector("#studio-pagination");
const countLabel = document.querySelector("#studio-count");
const studioContent = document.querySelector("#studio-content");
const guardLoading = document.querySelector("#guard-loading");

const studioSearch = document.querySelector("#studio-search");
const studioTypeFilter = document.querySelector("#studio-type-filter");
const studioStatusFilter = document.querySelector("#studio-status-filter");

const kpiTotal = document.querySelector("#kpi-total");
const kpiRating = document.querySelector("#kpi-rating");
const kpiCollectors = document.querySelector("#kpi-collectors");
const kpiCovers = document.querySelector("#kpi-covers");
const kpiCoversSub = document.querySelector("#kpi-covers-sub");

let editingId = null;
let cachedMedia = [];
let previewObjectUrl = null;
let studioPage = 1;
const studioPerPage = 15;
let studioMeta = null;
let removeCoverRequested = false;
let editingHadCover = false;
let isFormDirty = false;
let studioLoadSeq = 0;
let statsLoadedFromServer = false;

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_COVER_BYTES = 5 * 1024 * 1024;

const revokePreviewUrl = () => {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
};

const showCoverPreview = (src, labelText = "") => {
  coverPreviewImg.src = src;
  coverPreviewImg.classList.remove("hidden");
  coverPlaceholder.classList.add("hidden");
  if (labelText) {
    coverFilename.textContent = labelText;
    coverMeta.classList.remove("hidden");
  } else {
    coverMeta.classList.add("hidden");
  }
};

const clearCoverPreview = () => {
  revokePreviewUrl();
  coverInput.value = "";
  coverPreviewImg.classList.add("hidden");
  coverPreviewImg.removeAttribute("src");
  coverPlaceholder.classList.remove("hidden");
  coverMeta.classList.add("hidden");
  coverFilename.textContent = "";
};

const updateSynopsisCounter = () => {
  const len = (synopsisInput.value || "").length;
  synopsisCount.textContent = `${len} / 5000`;
};

const syncGenreChipsActive = () => {
  const selected = new Set(parseGenres(genreInput.value).map((g) => g.toLowerCase()));
  quickGenreChips.querySelectorAll("[data-quick-genre]").forEach((btn) => {
    const active = selected.has(btn.dataset.quickGenre.toLowerCase());
    btn.className = active
      ? "cursor-pointer rounded-md border border-fp-accent bg-fp-accent/15 px-2 py-0.5 text-[10px] font-semibold text-fp-accent transition"
      : "cursor-pointer rounded-md border border-fp-border bg-fp-surface-subtle px-2 py-0.5 text-[10px] font-medium text-fp-text-secondary transition hover:border-fp-accent hover:text-fp-text";
  });
};

const resetFormMode = () => {
  editingId = null;
  editingHadCover = false;
  removeCoverRequested = false;
  isFormDirty = false;
  form.reset();
  clearFieldErrors(form);
  formKicker.textContent = "Formulir Entri";
  formTitle.textContent = "Tambah Konten Baru";
  submitBtn.textContent = "Simpan Konten";
  cancelEditBtn.classList.add("hidden");
  clearCoverPreview();
  updateSynopsisCounter();
  syncGenreChipsActive();
};

const enterEditMode = (item) => {
  editingId = item.id;
  editingHadCover = Boolean(item.cover_url);
  removeCoverRequested = false;
  isFormDirty = false;
  clearFieldErrors(form);
  hideBanner(studioBanner);
  formKicker.textContent = "Mode Penyuntingan";
  formTitle.textContent = `Edit: ${item.title}`;
  submitBtn.textContent = "Simpan Perubahan";
  cancelEditBtn.classList.remove("hidden");

  form.title.value = item.title || "";
  form.type.value = item.type || "anime";
  form.genre.value = item.genre || "";
  form.rating.value = item.rating ?? 0;
  form.release_year.value = item.release_year ?? "";
  form.episodes_or_chapters.value = item.episodes_or_chapters ?? "";
  form.status.value = item.status || "ongoing";
  form.synopsis.value = item.synopsis || "";
  coverInput.value = "";
  revokePreviewUrl();

  if (item.cover_url) {
    showCoverPreview(item.cover_url, "Cover saat ini");
  } else {
    clearCoverPreview();
  }

  updateSynopsisCounter();
  syncGenreChipsActive();
  formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
};

const updateKPIsFromStats = (stats) => {
  const total = Number(stats?.total ?? 0);
  const ratingAvg = Number(stats?.avg_rating ?? 0);
  const collectors = Number(stats?.total_collectors ?? 0);
  const withCover = Number(stats?.with_cover ?? 0);

  animateCountUp(kpiTotal, total);
  animateCountUp(kpiRating, ratingAvg, { decimals: 1 });
  animateCountUp(kpiCollectors, collectors);
  animateCountUp(kpiCovers, withCover);
  kpiCoversSub.textContent = `dari ${total} judul`;
};

const updateKPIs = (items) => {
  const total = items.length;
  const ratingAvg =
    total > 0
      ? items.reduce((acc, m) => acc + Number(m.rating ?? 0), 0) / total
      : 0;
  const collectors = items.reduce(
    (acc, m) => acc + Number(m.collectors_count ?? 0),
    0
  );
  const withCover = items.filter((m) => Boolean(m.cover_url)).length;

  updateKPIsFromStats({
    total,
    avg_rating: ratingAvg,
    total_collectors: collectors,
    with_cover: withCover,
  });
};

const loadStudioStats = async () => {
  try {
    const result = await apiFetch("/creator/stats");
    if (result?.data) {
      statsLoadedFromServer = true;
      updateKPIsFromStats(result.data);
      return;
    }
  } catch (error) {
    if (error.status === 401 || error.status === 403) return;
  }
  if (cachedMedia.length > 0) {
    updateKPIs(cachedMedia);
  }
};

const renderStudioPagination = () => {
  if (!paginationEl) return;
  const total = Number(studioMeta?.total ?? cachedMedia.length);
  const lastPage = Math.max(1, Number(studioMeta?.last_page ?? 1));
  const currentPage = Math.min(Math.max(1, Number(studioMeta?.current_page ?? studioPage)), lastPage);

  if (lastPage <= 1) {
    paginationEl.innerHTML = "";
    paginationEl.classList.add("hidden");
    return;
  }

  paginationEl.classList.remove("hidden");
  const from = Number(studioMeta?.from ?? (total > 0 ? (currentPage - 1) * studioPerPage + 1 : 0));
  const to = Number(studioMeta?.to ?? Math.min(total, currentPage * studioPerPage));

  const pageButtons = [];
  for (let p = 1; p <= lastPage; p++) {
    const active = p === currentPage;
    pageButtons.push(`
      <button type="button" data-studio-page="${p}" class="fp-btn-press h-8 min-w-[32px] cursor-pointer rounded-lg border px-2 font-mono text-xs font-semibold tabular-nums ${
        active
          ? "border-fp-accent bg-fp-accent text-white"
          : "border-fp-border bg-fp-bg text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text"
      }">${p}</button>
    `);
  }

  paginationEl.innerHTML = `
    <p class="font-mono text-xs tabular-nums text-fp-muted">
      Menampilkan <span class="text-fp-text">${from}&ndash;${to}</span> dari <span class="text-fp-text">${total}</span> konten
    </p>
    <div class="flex items-center gap-1.5">
      <button type="button" data-studio-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""} class="fp-btn-press cursor-pointer rounded-lg border border-fp-border bg-fp-bg px-3 py-1.5 text-xs font-semibold text-fp-text hover:border-fp-border-strong disabled:cursor-not-allowed disabled:opacity-40">&larr; Prev</button>
      ${pageButtons.join("")}
      <button type="button" data-studio-page="${currentPage + 1}" ${currentPage >= lastPage ? "disabled" : ""} class="fp-btn-press cursor-pointer rounded-lg border border-fp-border bg-fp-bg px-3 py-1.5 text-xs font-semibold text-fp-text hover:border-fp-border-strong disabled:cursor-not-allowed disabled:opacity-40">Next &rarr;</button>
    </div>
  `;
};

const renderTable = () => {
  const items = cachedMedia;
  const totalCount = Number(studioMeta?.total ?? items.length);
  countLabel.textContent = `${totalCount} konten`;

  if (items.length === 0) {
    tableBody.innerHTML = "";
    emptyRow.classList.remove("hidden");
    renderStudioPagination();
    return;
  }

  emptyRow.classList.add("hidden");

  tableBody.innerHTML = items
    .map((item) => {
      const coverLink = item.cover_url
        ? `<a href="${escapeHTML(item.cover_url)}" target="_blank" rel="noopener noreferrer" class="font-mono text-[11px] font-medium text-fp-accent underline hover:text-fp-accent-hover">Buka file</a>`
        : `<span class="font-mono text-[11px] text-fp-muted">Poster auto</span>`;

      return `
        <tr class="transition hover:bg-fp-surface-raised/45">
          <td class="px-4 py-3">
            <div class="w-10 overflow-hidden rounded-md border border-fp-border">
              ${renderPosterHTML(item, { size: "thumb" })}
            </div>
          </td>
          <td class="px-4 py-3">
            <p class="font-semibold text-fp-text">${escapeHTML(item.title)}</p>
            <p class="mt-0.5 text-xs text-fp-muted">${escapeHTML(item.genre)}</p>
          </td>
          <td class="px-4 py-3">
            <span class="rounded border border-fp-border bg-fp-surface-raised px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-fp-text-secondary">
              ${escapeHTML(formatType(item.type))}
            </span>
          </td>
          <td class="px-4 py-3 font-mono text-xs font-semibold tabular-nums text-fp-gold">
            &#9733; ${Number(item.rating ?? 0).toFixed(1)}
          </td>
          <td class="px-4 py-3">
            <span class="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadgeClasses(item.status)}">
              ${escapeHTML(formatStatus(item.status))}
            </span>
          </td>
          <td class="px-4 py-3 font-mono text-xs tabular-nums text-fp-text-secondary">
            ${Number(item.collectors_count ?? 0)}
          </td>
          <td class="px-4 py-3">${coverLink}</td>
          <td class="px-4 py-3">
            <div class="flex items-center justify-end gap-1.5">
              <button
                type="button"
                data-preview-id="${item.id}"
                class="cursor-pointer rounded-lg border border-fp-border bg-fp-bg px-2.5 py-1.5 text-xs font-semibold text-fp-text-secondary transition hover:border-fp-border-strong hover:text-fp-text"
              >
                Preview
              </button>
              <button
                type="button"
                data-edit-id="${item.id}"
                class="cursor-pointer rounded-lg border border-fp-border bg-fp-bg px-2.5 py-1.5 text-xs font-semibold text-fp-text transition hover:border-fp-accent hover:text-fp-accent"
              >
                Edit
              </button>
              <button
                type="button"
                data-delete-id="${item.id}"
                class="cursor-pointer rounded-lg border border-fp-danger/35 bg-fp-danger/10 px-2.5 py-1.5 text-xs font-semibold text-fp-danger transition hover:bg-fp-danger/20"
              >
                Hapus
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  staggerReveal(tableBody, "tr", { stepMs: 22, maxDelayMs: 180 });
  renderStudioPagination();
};

const loadStudioMedia = async () => {
  const seq = ++studioLoadSeq;
  loadingEl.classList.remove("hidden");
  emptyRow.classList.add("hidden");

  try {
    const params = new URLSearchParams({
      page: String(studioPage),
      per_page: String(studioPerPage),
    });
    const q = (studioSearch.value || "").trim();
    if (q) params.set("search", q);
    if (studioTypeFilter.value && studioTypeFilter.value !== "all") {
      params.set("type", studioTypeFilter.value);
    }
    if (studioStatusFilter.value && studioStatusFilter.value !== "all") {
      params.set("status", studioStatusFilter.value);
    }

    const result = await apiFetch(`/creator/media?${params.toString()}`);
    if (seq !== studioLoadSeq) return;

    cachedMedia = result.data || [];
    studioMeta = result.meta || null;

    if (cachedMedia.length === 0 && studioPage > 1) {
      studioPage = Math.max(1, Number(studioMeta?.last_page || studioPage - 1));
      await loadStudioMedia();
      return;
    }

    renderTable();
    if (!statsLoadedFromServer && cachedMedia.length > 0) {
      updateKPIs(cachedMedia);
    }
  } catch (error) {
    if (seq !== studioLoadSeq) return;
    if (error.status === 403) {
      showBanner(
        studioBanner,
        "error",
        "Akses ditolak (403). Hanya akun role creator yang dapat mengelola Creator Studio."
      );
    } else if (error.status !== 401) {
      showBanner(studioBanner, "error", `Gagal memuat data studio: ${error.message}`);
    }
  } finally {
    if (seq === studioLoadSeq) {
      loadingEl.classList.add("hidden");
    }
  }
};

const validateAndPreviewFile = (file) => {
  const errEl = document.querySelector("#error-cover");
  errEl.classList.add("hidden");
  errEl.textContent = "";

  if (!file) return;

  if (!ALLOWED_MIMES.has(file.type)) {
    errEl.textContent = "Format gambar harus JPG, PNG, atau WEBP.";
    errEl.classList.remove("hidden");
    coverInput.value = "";
    return;
  }

  if (file.size > MAX_COVER_BYTES) {
    errEl.textContent = "Ukuran file maksimal 5 MB.";
    errEl.classList.remove("hidden");
    coverInput.value = "";
    return;
  }

  revokePreviewUrl();
  removeCoverRequested = false;
  isFormDirty = true;
  previewObjectUrl = URL.createObjectURL(file);
  const sizeKb = (file.size / 1024).toFixed(0);
  showCoverPreview(previewObjectUrl, `${file.name} (${sizeKb} KB)`);
};

// Cover Input & Drag-and-Drop Events
coverInput.addEventListener("change", () => {
  const file = coverInput.files?.[0];
  if (file) validateAndPreviewFile(file);
});

["dragenter", "dragover"].forEach((evt) => {
  coverDropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    coverDropzone.classList.add("border-fp-accent", "bg-fp-accent-soft");
  });
});

["dragleave", "drop"].forEach((evt) => {
  coverDropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    coverDropzone.classList.remove("border-fp-accent", "bg-fp-accent-soft");
  });
});

coverDropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  try {
    const dt = new DataTransfer();
    dt.items.add(file);
    coverInput.files = dt.files;
  } catch {
    // Abaikan jika browser membatasi DataTransfer
  }
  validateAndPreviewFile(file);
});

clearCoverBtn.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (editingId !== null && editingHadCover) {
    removeCoverRequested = true;
    isFormDirty = true;
  }
  clearCoverPreview();
});

// Track unsaved changes & revoke ObjectURL on unload
form.addEventListener("input", () => {
  isFormDirty = true;
});
form.addEventListener("change", () => {
  isFormDirty = true;
});
window.addEventListener("beforeunload", (e) => {
  if (isFormDirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
window.addEventListener("pagehide", () => {
  revokePreviewUrl();
});

// Quick Genre Chips
quickGenreChips.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-quick-genre]");
  if (!btn) return;
  const target = btn.dataset.quickGenre;
  const current = parseGenres(genreInput.value);
  const existsIdx = current.findIndex((g) => g.toLowerCase() === target.toLowerCase());
  if (existsIdx >= 0) {
    current.splice(existsIdx, 1);
  } else {
    current.push(target);
  }
  genreInput.value = current.join(", ");
  isFormDirty = true;
  syncGenreChipsActive();
});

genreInput.addEventListener("input", syncGenreChipsActive);
synopsisInput.addEventListener("input", updateSynopsisCounter);

// Table Filters (Server-side + Pagination)
studioSearch.addEventListener(
  "input",
  debounce(() => {
    studioPage = 1;
    loadStudioMedia();
  }, 240)
);
studioTypeFilter.addEventListener("change", () => {
  studioPage = 1;
  loadStudioMedia();
});
studioStatusFilter.addEventListener("change", () => {
  studioPage = 1;
  loadStudioMedia();
});

paginationEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-studio-page]");
  if (!btn || btn.disabled) return;
  studioPage = Number(btn.dataset.studioPage);
  loadStudioMedia();
  tableBody.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

cancelEditBtn.addEventListener("click", () => {
  resetFormMode();
  hideBanner(studioBanner);
});

// Form Submit (POST create / POST + _method=PATCH update)
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  hideBanner(studioBanner);

  const formData = new FormData(form);

  const coverFile = coverInput.files?.[0];
  if (!coverFile) {
    formData.delete("cover");
  }

  let endpoint = "/creator/media";
  const wasEditing = editingId !== null;
  if (wasEditing) {
    // Method spoofing Laravel untuk multipart/form-data
    formData.append("_method", "PATCH");
    if (removeCoverRequested && !coverFile) {
      formData.append("remove_cover", "1");
    }
    endpoint = `/creator/media/${editingId}`;
  } else {
    if (formData.get("release_year") === "") formData.delete("release_year");
    if (formData.get("episodes_or_chapters") === "") formData.delete("episodes_or_chapters");
  }
  if (formData.get("rating") === "") formData.delete("rating");

  submitBtn.disabled = true;
  submitBtn.textContent = wasEditing ? "Memperbarui..." : "Menyimpan...";

  try {
    await apiFetch(endpoint, {
      method: "POST",
      body: formData,
    });

    showToast(
      "success",
      wasEditing
        ? "Perubahan konten berhasil disimpan."
        : "Konten baru berhasil ditambahkan ke katalog."
    );
    resetFormMode();
    await Promise.all([loadStudioMedia(), loadStudioStats()]);
  } catch (error) {
    if (error.status === 422 && error.body?.errors) {
      showFieldErrors(form, error.body.errors);
      showBanner(
        studioBanner,
        "error",
        "Terdapat kesalahan validasi. Silakan periksa kolom yang ditandai merah."
      );
      showToast("error", "Periksa kembali kolom yang ditandai merah.");
      const firstErr = form.querySelector('[id^="error-"]:not(.hidden)');
      (firstErr || studioBanner).scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (error.status === 403) {
      showBanner(
        studioBanner,
        "error",
        "Akses ditolak (403). Kamu tidak memiliki izin creator untuk aksi ini."
      );
    } else if (error.status !== 401) {
      showToast("error", error.message || "Gagal menyimpan konten.");
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editingId !== null ? "Simpan Perubahan" : "Simpan Konten";
  }
});

// Table Row Actions
tableBody.addEventListener("click", async (event) => {
  const previewBtn = event.target.closest("[data-preview-id]");
  if (previewBtn) {
    const id = Number(previewBtn.dataset.previewId);
    const item = cachedMedia.find((m) => m.id === id);
    if (item) {
      openMediaModal(item, {
        allMedia: cachedMedia,
        readOnly: true,
      });
    }
    return;
  }

  const editBtn = event.target.closest("[data-edit-id]");
  if (editBtn) {
    const id = Number(editBtn.dataset.editId);
    const item = cachedMedia.find((m) => m.id === id);
    if (item) enterEditMode(item);
    return;
  }

  const deleteBtn = event.target.closest("[data-delete-id]");
  if (deleteBtn) {
    const id = Number(deleteBtn.dataset.deleteId);
    const item = cachedMedia.find((m) => m.id === id);

    const confirmed = await confirmModal({
      title: "Hapus Konten Katalog?",
      message: `Judul "${item?.title || "ini"}" beserta file cover-nya akan dihapus permanen dan tidak dapat dipulihkan.`,
      confirmText: "Ya, Hapus Permanen",
      cancelText: "Batal",
      danger: true,
    });

    if (!confirmed) return;

    deleteBtn.disabled = true;
    deleteBtn.textContent = "Menghapus...";

    try {
      await apiFetch(`/creator/media/${id}`, { method: "DELETE" });
      showToast("info", `"${item?.title || "Konten"}" berhasil dihapus.`);
      if (editingId === id) resetFormMode();
      await Promise.all([loadStudioMedia(), loadStudioStats()]);
    } catch (error) {
      if (error.status === 403) {
        showToast("error", "Akses ditolak (403). Kamu tidak berhak menghapus konten.");
      } else if (error.status === 404) {
        showToast("warning", "Konten tidak ditemukan, mungkin sudah dihapus sebelumnya.");
        await Promise.all([loadStudioMedia(), loadStudioStats()]);
      } else if (error.status !== 401) {
        showToast("error", error.message || "Gagal menghapus konten.");
      }
      deleteBtn.disabled = false;
      deleteBtn.textContent = "Hapus";
    }
  }
});

// Route Guard Init
(async () => {
  initTheme();
  initScrollChoreography();
  renderNavigation();
  const user = await requireCreatorAccess();
  if (!user) return;

  guardLoading.classList.add("hidden");
  studioContent.classList.remove("hidden");
  updateSynopsisCounter();
  syncGenreChipsActive();
  await Promise.all([loadStudioMedia(), loadStudioStats()]);
})();
