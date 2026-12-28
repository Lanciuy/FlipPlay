import { apiFetch } from "./api.js";
import { isLoggedIn } from "./auth.js";
import {
  animateExitAndRemove,
  attachMagneticTilt,
  triggerPop,
} from "./motion.js";
import { getPosterPalette, renderPosterHTML } from "./poster.js";
import { showToast } from "./toast.js";
import {
  WATCH_STATUSES,
  ensureTrackerEntry,
  getTrackerEntry,
  incrementProgress,
  upsertTrackerEntry,
  watchStatusClasses,
} from "./tracker.js";
import {
  copyToClipboard,
  debounce,
  escapeHTML,
  formatDateShort,
  formatStatus,
  formatType,
  formatUnit,
  getInitials,
  parseGenres,
  statusBadgeClasses,
  trapFocus,
  unitLabel,
} from "./utils.js";

let activeModalEl = null;
let activeKeyHandler = null;
let prevOverflow = "";
let prevFocusEl = null;
let activeRequestId = 0;
let isClosing = false;
let activeReadOnly = false;

const computeRelated = (item, allMedia = []) => {
  if (!item || !Array.isArray(allMedia) || allMedia.length === 0) return [];
  const targetGenres = new Set(parseGenres(item.genre).map((g) => g.toLowerCase()));

  return allMedia
    .filter((other) => other.id !== item.id)
    .map((other) => {
      const otherGenres = parseGenres(other.genre).map((g) => g.toLowerCase());
      let score = 0;
      otherGenres.forEach((g) => {
        if (targetGenres.has(g)) score += 2;
      });
      if (other.type === item.type) score += 1.5;
      score += Number(other.rating ?? 0) * 0.05;
      return { other, score };
    })
    .filter((x) => x.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.other);
};

const updateDeepLink = (mediaId) => {
  try {
    const url = new URL(window.location.href);
    if (mediaId) url.searchParams.set("media", String(mediaId));
    else url.searchParams.delete("media");
    window.history.replaceState({}, "", url.toString());
  } catch {
    // Abaikan jika bukan URL standar
  }
};

export const closeMediaModal = () => {
  if (!activeModalEl || isClosing) return;
  isClosing = true;
  activeRequestId += 1;

  if (activeKeyHandler) {
    document.removeEventListener("keydown", activeKeyHandler);
    activeKeyHandler = null;
  }

  const overlay = activeModalEl;
  const panel = overlay.querySelector("[data-modal-panel]");
  const wasReadOnly = activeReadOnly;
  activeModalEl = null;
  activeReadOnly = false;

  animateExitAndRemove(overlay, panel, () => {
    overlay.remove();
    document.body.style.overflow = prevOverflow;
    if (!wasReadOnly) updateDeepLink(null);
    isClosing = false;
    if (prevFocusEl && typeof prevFocusEl.focus === "function") {
      prevFocusEl.focus();
    }
    prevFocusEl = null;
  });
};

const renderTrackerSection = (item, inCollection) => {
  if (!isLoggedIn()) {
    return `
      <div class="mt-6 rounded-xl border border-fp-border bg-fp-surface-subtle p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs font-semibold text-fp-text">Pelacak Progres &amp; Catatan Pribadi</p>
          <p class="mt-0.5 text-xs text-fp-muted">Masuk untuk menyimpan ke Daftar Saya dan melacak progres ${escapeHTML(unitLabel(item.type))}.</p>
        </div>
        <a href="./login.html" class="fp-btn-press rounded-lg bg-fp-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-fp-accent-hover">
          Masuk Sekarang
        </a>
      </div>
    `;
  }

  if (!inCollection) {
    return `
      <div class="mt-6 rounded-xl border border-dashed border-fp-border-strong bg-fp-surface-subtle p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs font-semibold text-fp-text">Tambahkan ke Daftar Saya untuk Melacak</p>
          <p class="mt-0.5 text-xs text-fp-muted">Atur status, progres ${escapeHTML(unitLabel(item.type))}, skor pribadi, dan catatan setelah disimpan.</p>
        </div>
        <button
          type="button"
          data-modal-collection-toggle
          class="fp-btn-press cursor-pointer rounded-lg bg-fp-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-fp-accent-hover"
        >
          + Daftar Saya
        </button>
      </div>
    `;
  }

  const entry = getTrackerEntry(item.id) || ensureTrackerEntry(item.id);
  const maxCount = Number(item.episodes_or_chapters) || 0;
  const pct = maxCount > 0 ? Math.min(100, Math.round((entry.progress / maxCount) * 100)) : 0;
  const unit = unitLabel(item.type);
  const stepSize = item.type === "film" ? 15 : 1;

  const statusButtons = WATCH_STATUSES.map((s) => {
    const active = entry.watchStatus === s.id;
    return `
      <button
        type="button"
        data-tracker-status="${s.id}"
        class="fp-btn-press cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
          active
            ? watchStatusClasses(s.id)
            : "border-fp-border bg-fp-surface text-fp-text-secondary hover:border-fp-border-strong hover:text-fp-text"
        }"
      >
        ${escapeHTML(s.label)}
      </button>
    `;
  }).join("");

  const ratingButtons = Array.from({ length: 10 }, (_, idx) => idx + 1)
    .map((score) => {
      const selected = entry.personalRating === score;
      return `
        <button
          type="button"
          data-tracker-rating="${score}"
          class="fp-btn-press h-7 w-7 cursor-pointer rounded-md border font-mono text-[11px] font-semibold tabular-nums ${
            selected
              ? "border-fp-gold bg-fp-gold text-black"
              : "border-fp-border bg-fp-surface text-fp-text-secondary hover:border-fp-gold/60 hover:text-fp-text"
          }"
        >
          ${score}
        </button>
      `;
    })
    .join("");

  return `
    <div class="mt-6 rounded-xl border border-fp-border bg-fp-surface-subtle p-4 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <p class="font-mono text-[11px] font-semibold tracking-[0.12em] text-fp-accent uppercase">Pelacak Pribadi</p>
        <span data-tracker-saved class="font-mono text-[10px] text-fp-muted">Tersimpan di browser</span>
      </div>

      <div>
        <p class="mb-2 text-[11px] font-medium text-fp-text-secondary">Status</p>
        <div class="flex flex-wrap gap-1.5">${statusButtons}</div>
      </div>

      <div>
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="text-[11px] font-medium text-fp-text-secondary">Progres (${escapeHTML(unit)})</p>
          <span class="font-mono text-xs font-semibold tabular-nums text-fp-text" data-tracker-pct>
            ${entry.progress}${maxCount > 0 ? ` / ${maxCount} (${pct}%)` : ` ${escapeHTML(unit)}`}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            data-tracker-step="-${stepSize}"
            aria-label="Kurangi progres"
            class="fp-btn-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-fp-border bg-fp-surface text-sm font-bold text-fp-text hover:border-fp-border-strong"
          >
            &minus;
          </button>
          <input
            type="number"
            min="0"
            ${maxCount > 0 ? `max="${maxCount}"` : ""}
            value="${entry.progress}"
            data-tracker-progress-input
            aria-label="Jumlah progres"
            class="h-8 w-20 rounded-lg border border-fp-border bg-fp-surface px-2.5 text-center font-mono text-xs font-semibold tabular-nums text-fp-text outline-none transition focus:border-fp-accent"
          />
          <button
            type="button"
            data-tracker-step="${stepSize}"
            aria-label="Tambah progres"
            class="fp-btn-press flex h-8 cursor-pointer items-center justify-center rounded-lg bg-fp-accent px-3 text-xs font-semibold text-white hover:bg-fp-accent-hover"
          >
            +${stepSize} ${escapeHTML(unit)}
          </button>
          <div class="ml-2 h-2 flex-1 overflow-hidden rounded-full bg-fp-surface-raised">
            <div data-tracker-bar class="h-full rounded-full bg-fp-accent transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style="width: ${pct}%;"></div>
          </div>
        </div>
      </div>

      <div>
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="text-[11px] font-medium text-fp-text-secondary">Skor Pribadi</p>
          ${
            entry.personalRating
              ? `<button type="button" data-tracker-rating-clear class="cursor-pointer text-[10px] font-medium text-fp-muted hover:text-fp-text">Hapus skor</button>`
              : `<span class="text-[10px] text-fp-muted">Belum dinilai</span>`
          }
        </div>
        <div class="flex flex-wrap gap-1">${ratingButtons}</div>
      </div>

      <div>
        <label for="fp-tracker-note" class="mb-1.5 block text-[11px] font-medium text-fp-text-secondary">Catatan Pribadi</label>
        <textarea
          id="fp-tracker-note"
          rows="2"
          maxlength="2000"
          data-tracker-note
          placeholder="Tulis kesan, adegan favorit, atau pengingat progres..."
          class="w-full resize-none rounded-lg border border-fp-border bg-fp-surface px-3 py-2 text-xs leading-relaxed text-fp-text placeholder:text-fp-muted outline-none transition focus:border-fp-accent"
        >${escapeHTML(entry.note || "")}</textarea>
      </div>
    </div>
  `;
};

const renderCollectorsSection = (item, isLoadingDetail) => {
  if (isLoadingDetail) {
    return `
      <div class="space-y-2.5 pt-2">
        <span class="block h-3.5 w-40 fp-skeleton rounded"></span>
        <span class="block h-7 w-28 fp-skeleton rounded-full"></span>
      </div>
    `;
  }

  const creatorName = item.creator?.name || null;
  const users = Array.isArray(item.users) ? item.users : [];
  const collectorsCount =
    typeof item.collectors_count === "number" ? item.collectors_count : users.length;

  const avatarStack = users
    .slice(0, 6)
    .map(
      (u) => `
      <span
        title="${escapeHTML(u.name || "Pengguna")}"
        class="-ml-1.5 first:ml-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-fp-surface bg-fp-surface-raised font-mono text-[10px] font-semibold text-fp-text transition hover:z-10 hover:scale-110"
      >
        ${escapeHTML(getInitials(u.name))}
      </span>
    `
    )
    .join("");

  const extraCount =
    users.length > 6
      ? `<span class="ml-1.5 font-mono text-[11px] text-fp-muted">+${users.length - 6}</span>`
      : "";

  return `
    <div class="space-y-3 pt-1 fp-content-fade">
      ${
        creatorName
          ? `<div class="flex items-center justify-between text-xs"><span class="text-fp-muted">Kurator</span><span class="font-semibold text-fp-text">${escapeHTML(creatorName)}</span></div>`
          : ""
      }
      ${
        item.created_at
          ? `<div class="flex items-center justify-between text-xs"><span class="text-fp-muted">Ditambahkan</span><span class="font-mono text-fp-text">${escapeHTML(formatDateShort(item.created_at))}</span></div>`
          : ""
      }
      <div class="flex items-center justify-between gap-2 text-xs">
        <span class="text-fp-muted">Kolektor</span>
        <div class="flex items-center gap-2">
          ${users.length > 0 ? `<div class="flex items-center">${avatarStack}${extraCount}</div>` : ""}
          <span class="font-mono text-[11px] font-semibold tabular-nums text-fp-text">${collectorsCount}</span>
        </div>
      </div>
    </div>
  `;
};

const renderModalInner = (item, context, isLoadingDetail, crossfade = false) => {
  const inCollection = Boolean(context.collectionIds?.has(item.id));
  const loggedIn = isLoggedIn();
  const palette = getPosterPalette(item);
  const genres = parseGenres(item.genre);
  const ratingVal = Number(item.rating ?? 0);
  const ratingPct = Math.min(100, Math.max(0, ratingVal * 10));
  const related = computeRelated(item, context.allMedia || []);

  const genrePills = genres
    .map(
      (g) => `
      <button
        type="button"
        data-modal-genre="${escapeHTML(g)}"
        class="fp-btn-press cursor-pointer rounded-full border border-fp-border bg-fp-bg px-3 py-1 text-[11px] font-medium text-fp-text-secondary hover:border-fp-accent hover:text-fp-text"
      >
        ${escapeHTML(g)}
      </button>
    `
    )
    .join("");

  const isReadOnly = Boolean(context.readOnly);
  const heroPrimaryBtn = isReadOnly
    ? ""
    : loggedIn
    ? `<button
        type="button"
        data-modal-collection-toggle
        class="fp-btn-press inline-flex cursor-pointer items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold shadow-lg ${
          inCollection
            ? "bg-fp-emerald text-white hover:opacity-90"
            : "bg-[#f4f1ea] text-[#111114] hover:bg-white"
        }"
      >
        ${
          inCollection
            ? `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><span>Di Daftar Saya</span>`
            : `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Daftar Saya</span>`
        }
      </button>`
    : `<a
        href="./login.html"
        class="fp-btn-press inline-flex items-center gap-2 rounded-lg bg-[#f4f1ea] px-5 py-2.5 text-xs font-bold text-[#111114] shadow-lg hover:bg-white"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        <span>Masuk &amp; Simpan</span>
      </a>`;

  const heroBackdrop = item.cover_url
    ? `<img src="${escapeHTML(item.cover_url)}" alt="" aria-hidden="true" class="fp-ken-burns h-full w-full object-cover object-center opacity-70" />`
    : `<div class="h-full w-full" style="background: radial-gradient(circle at 75% 30%, ${palette.accent}44 0%, ${palette.bg2} 55%, ${palette.bg} 100%);"></div>`;

  const relatedHTML =
    related.length > 0
      ? `
      <div class="mt-8 border-t border-fp-border pt-6">
        <p class="mb-4 font-display text-xl font-semibold text-fp-text">Serupa dengan Ini</p>
        <div class="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          ${related
            .map(
              (rel) => `
            <button
              type="button"
              data-modal-related="${rel.id}"
              class="group cursor-pointer text-left"
            >
              <div class="fp-cinema-card overflow-hidden rounded-xl border border-fp-border group-hover:border-fp-accent">
                ${renderPosterHTML(rel, { size: "card" })}
              </div>
              <p class="mt-2 line-clamp-1 text-xs font-bold text-fp-text transition group-hover:text-fp-accent">${escapeHTML(rel.title)}</p>
              <p class="font-mono text-[10px] tabular-nums text-fp-muted">${escapeHTML(formatType(rel.type))} &bull; &#9733; ${Number(rel.rating ?? 0).toFixed(1)}</p>
            </button>
          `
            )
            .join("")}
        </div>
      </div>
    `
      : "";

  return `
    <div
      data-modal-panel
      class="fp-modal-enter relative my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-fp-border bg-fp-surface shadow-2xl shadow-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fp-detail-title"
    >
      <!-- Close Button -->
      <button
        type="button"
        data-modal-close
        aria-label="Tutup detail"
        class="fp-btn-press absolute right-3.5 top-3.5 z-30 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md hover:border-white/50 hover:bg-black/80"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
      </button>

      <!-- Netflix-Class Full-Bleed 16:9 Cinema Hero Header -->
      <div class="relative h-64 w-full overflow-hidden bg-[#0e0e11] sm:h-80">
        ${heroBackdrop}
        <div class="absolute inset-0 bg-gradient-to-t from-fp-surface via-fp-surface/55 to-black/25"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-[#0c0c0e]/90 via-[#0c0c0e]/45 to-transparent"></div>

        <div class="absolute inset-x-0 bottom-0 z-20 p-5 sm:p-8">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded bg-fp-accent px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
              ${escapeHTML(formatType(item.type))}
            </span>
            <span class="rounded border border-white/25 bg-black/50 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase backdrop-blur-sm">
              ${escapeHTML(formatStatus(item.status))}
            </span>
          </div>

          <h2 id="fp-detail-title" class="mt-2.5 max-w-2xl font-display text-3xl font-semibold tracking-tight text-white drop-shadow-md sm:text-4xl lg:text-5xl leading-[1.06]">
            ${escapeHTML(item.title)}
          </h2>

          <div class="mt-4 flex flex-wrap items-center gap-2.5">
            ${heroPrimaryBtn}
            <button
              type="button"
              data-modal-copy-link
              class="fp-btn-press inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-black/45 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-white/50 hover:bg-black/70"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>Salin Tautan</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Two-Column Netflix Detail Body -->
      <div class="${crossfade ? "fp-content-fade" : ""} px-5 pb-7 pt-5 sm:px-8">
        <div class="grid grid-cols-1 gap-7 md:grid-cols-12">
          <!-- Left: Metadata, Synopsis, Tracker -->
          <div class="md:col-span-8">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-fp-border pb-4">
              <span class="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-fp-gold">
                &#9733; ${ratingVal.toFixed(1)}<span class="text-xs font-normal text-fp-muted">/10</span>
              </span>
              <span class="font-mono text-xs tabular-nums text-fp-text-secondary">${escapeHTML(item.release_year || "—")}</span>
              <span class="font-mono text-xs tabular-nums text-fp-text-secondary">${escapeHTML(formatUnit(item.type, item.episodes_or_chapters))}</span>
              <span class="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadgeClasses(item.status)}">
                ${escapeHTML(formatStatus(item.status))}
              </span>
              <span class="ml-auto font-mono text-[11px] tabular-nums text-fp-muted">
                <strong class="text-fp-text" data-modal-collectors-count>${typeof item.collectors_count === "number" ? item.collectors_count : (item.users?.length || 0)}</strong> kolektor
              </span>
            </div>

            <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-fp-surface-raised">
              <div class="h-full rounded-full bg-fp-gold transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style="width: ${ratingPct}%;"></div>
            </div>

            <div class="mt-5">
              <p class="font-mono text-[10px] font-semibold tracking-[0.14em] text-fp-muted uppercase">Sinopsis</p>
              <p class="mt-2 text-sm leading-relaxed text-fp-text-secondary whitespace-pre-line">${escapeHTML((item.synopsis || "Belum ada sinopsis untuk judul ini.").trim())}</p>
            </div>

            <div data-modal-tracker>${isReadOnly ? "" : renderTrackerSection(item, inCollection)}</div>
          </div>

          <!-- Right: Credits & Framed 2:3 Poster -->
          <div class="space-y-4 md:col-span-4">
            <div class="rounded-xl border border-fp-border bg-fp-surface-subtle p-4 space-y-3">
              <div>
                <p class="mb-2 font-mono text-[10px] font-semibold tracking-[0.14em] text-fp-muted uppercase">Genre</p>
                <div class="flex flex-wrap gap-1.5">${genrePills}</div>
              </div>
              <div class="border-t border-fp-border pt-3" data-modal-collectors>
                ${renderCollectorsSection(item, isLoadingDetail)}
              </div>
            </div>

            <div data-modal-poster-tilt class="mx-auto w-44 sm:w-48 md:w-full overflow-hidden rounded-xl border border-fp-border bg-fp-surface-raised shadow-xl shadow-black/30">
              ${renderPosterHTML(item, { size: "modal", eager: true })}
            </div>
          </div>
        </div>

        ${relatedHTML}
      </div>
    </div>
  `;
};

const bindTrackerEvents = (container, item, context) => {
  const maxCount = Number(item.episodes_or_chapters) || 0;
  const rerenderTracker = (popStep = false) => {
    const slot = container.querySelector("[data-modal-tracker]");
    if (!slot) return;
    slot.innerHTML = renderTrackerSection(item, Boolean(context.collectionIds?.has(item.id)));
    bindTrackerEvents(container, item, context);
    if (popStep) {
      triggerPop(slot.querySelector('[data-tracker-step]:not([data-tracker-step^="-"])'));
    }
    context.onTrackerChange?.(item.id);
  };

  container.querySelectorAll("[data-tracker-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const status = btn.dataset.trackerStatus;
      const patch = { watchStatus: status };
      if (status === "completed" && maxCount > 0) patch.progress = maxCount;
      upsertTrackerEntry(item.id, patch);
      rerenderTracker();
      showToast("success", `Status diubah ke ${WATCH_STATUSES.find((s) => s.id === status)?.label}.`);
    });
  });

  container.querySelectorAll("[data-tracker-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.dataset.trackerStep);
      const { justCompleted } = incrementProgress(item.id, maxCount, delta);
      rerenderTracker(delta > 0);
      if (justCompleted) showToast("success", `Selamat! "${item.title}" ditandai Selesai.`);
    });
  });

  const progressInput = container.querySelector("[data-tracker-progress-input]");
  if (progressInput) {
    progressInput.addEventListener("change", () => {
      let val = Math.max(0, Math.floor(Number(progressInput.value) || 0));
      if (maxCount > 0) val = Math.min(maxCount, val);
      const patch = { progress: val };
      if (maxCount > 0 && val >= maxCount) patch.watchStatus = "completed";
      else if (val > 0 && (getTrackerEntry(item.id)?.watchStatus || "plan") === "plan") {
        patch.watchStatus = "watching";
      }
      upsertTrackerEntry(item.id, patch);
      rerenderTracker();
    });
  }

  container.querySelectorAll("[data-tracker-rating]").forEach((btn) => {
    btn.addEventListener("click", () => {
      upsertTrackerEntry(item.id, { personalRating: Number(btn.dataset.trackerRating) });
      rerenderTracker();
    });
  });

  container.querySelector("[data-tracker-rating-clear]")?.addEventListener("click", () => {
    upsertTrackerEntry(item.id, { personalRating: null });
    rerenderTracker();
  });

  const noteArea = container.querySelector("[data-tracker-note]");
  const savedLabel = container.querySelector("[data-tracker-saved]");
  if (noteArea) {
    const saveNote = debounce(() => {
      upsertTrackerEntry(item.id, { note: noteArea.value });
      if (savedLabel) savedLabel.textContent = "Catatan tersimpan";
      context.onTrackerChange?.(item.id);
    }, 450);

    noteArea.addEventListener("input", () => {
      if (savedLabel) savedLabel.textContent = "Menyimpan...";
      saveNote();
    });
  }
};

export const openMediaModal = async (itemOrId, context = {}) => {
  const isObj = typeof itemOrId === "object" && itemOrId !== null;
  const mediaId = isObj ? Number(itemOrId.id) : Number(itemOrId);
  if (!mediaId) return;

  let item = isObj
    ? { ...itemOrId }
    : context.allMedia?.find((m) => Number(m.id) === mediaId) || null;

  const isSwitching = Boolean(activeModalEl);
  const requestId = ++activeRequestId;
  isClosing = false;

  if (!activeModalEl) {
    prevFocusEl = document.activeElement;
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    activeModalEl = document.createElement("div");
    activeModalEl.className =
      "fp-backdrop-enter fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/80 p-3 sm:p-6 backdrop-blur-sm";
    activeModalEl.addEventListener("click", (e) => {
      if (e.target === activeModalEl) closeMediaModal();
    });

    activeKeyHandler = (e) => {
      if (e.key === "Escape") {
        closeMediaModal();
        return;
      }
      if (e.key === "Tab") {
        trapFocus(activeModalEl?.querySelector("[data-modal-panel]"), e);
      }
    };
    document.addEventListener("keydown", activeKeyHandler);
    document.body.appendChild(activeModalEl);
  }

  activeReadOnly = Boolean(context.readOnly);
  if (!activeReadOnly) {
    updateDeepLink(mediaId);
  }

  const wireModal = (currentItem) => {
    const posterWrap = activeModalEl?.querySelector("[data-modal-poster-tilt]");
    if (posterWrap) attachMagneticTilt(posterWrap, { maxTilt: 4.5 });

    activeModalEl?.querySelectorAll("[data-modal-close]").forEach((btn) => {
      btn.addEventListener("click", closeMediaModal);
    });

    const copyBtn = activeModalEl?.querySelector("[data-modal-copy-link]");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const isIndexPage =
          window.location.pathname.endsWith("/index.html") ||
          window.location.pathname.endsWith("/");
        const url =
          context.readOnly || !isIndexPage
            ? new URL("./index.html", window.location.href)
            : new URL(window.location.href);
        url.searchParams.set("media", String(currentItem.id));
        const ok = await copyToClipboard(url.toString());
        if (ok) {
          const span = copyBtn.querySelector("span");
          const prev = span?.textContent;
          if (span) span.textContent = "Tersalin ✓";
          triggerPop(copyBtn);
          showToast("success", "Tautan judul disalin ke clipboard.");
          setTimeout(() => {
            if (span && prev) span.textContent = prev;
          }, 1600);
        } else {
          showToast("error", "Gagal menyalin tautan.");
        }
      });
    }

    activeModalEl?.querySelectorAll("[data-modal-collection-toggle]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!context.onCollectionToggle) return;
        btn.disabled = true;
        try {
          await context.onCollectionToggle(currentItem);
          if (activeRequestId !== requestId || !activeModalEl) return;
          activeModalEl.innerHTML = renderModalInner(currentItem, context, false, false);
          wireModal(currentItem);
          const refreshedBtn = activeModalEl.querySelector("[data-modal-collection-toggle]");
          if (refreshedBtn) triggerPop(refreshedBtn);
        } finally {
          btn.disabled = false;
        }
      });
    });

    activeModalEl?.querySelectorAll("[data-modal-genre]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = btn.dataset.modalGenre;
        closeMediaModal();
        context.onGenreClick?.(g);
      });
    });

    activeModalEl?.querySelectorAll("[data-modal-related]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const relId = Number(btn.dataset.modalRelated);
        const relItem = context.allMedia?.find((m) => Number(m.id) === relId);
        if (relItem) openMediaModal(relItem, context);
      });
    });

    if (activeModalEl && !context.readOnly) bindTrackerEvents(activeModalEl, currentItem, context);
  };

  if (item) {
    activeModalEl.innerHTML = renderModalInner(item, context, true, isSwitching);
    wireModal(item);
    activeModalEl.scrollTo({ top: 0, behavior: isSwitching ? "smooth" : "auto" });
    if (!isSwitching) {
      const closeBtn = activeModalEl.querySelector("[data-modal-panel] [data-modal-close]");
      closeBtn?.focus({ preventScroll: true });
    }
  } else {
    activeModalEl.innerHTML = `
      <div data-modal-panel class="fp-modal-enter my-auto w-full max-w-md rounded-2xl border border-fp-border bg-fp-surface p-8 text-center">
        <span class="inline-block h-6 w-6 animate-spin rounded-full border-2 border-fp-accent border-t-transparent"></span>
        <p class="mt-3 text-sm text-fp-text-secondary">Memuat detail judul...</p>
      </div>
    `;
  }

  try {
    const result = await apiFetch(`/media/${mediaId}`, { skipAuthRedirect: true });
    if (activeRequestId !== requestId || !activeModalEl) return;
    const fullItem = result?.data;
    if (fullItem) {
      item = { ...(item || {}), ...fullItem };
      const collectorsSlot = activeModalEl.querySelector("[data-modal-collectors]");
      if (isObj && collectorsSlot) {
        collectorsSlot.innerHTML = renderCollectorsSection(item, false);
        const countEl = activeModalEl.querySelector("[data-modal-collectors-count]");
        if (countEl && typeof item.collectors_count === "number") {
          countEl.textContent = String(item.collectors_count);
        }
      } else {
        activeModalEl.innerHTML = renderModalInner(item, context, false, true);
        wireModal(item);
      }
    }
  } catch (error) {
    if (activeRequestId !== requestId || !activeModalEl) return;
    if (!item) {
      showToast("error", `Gagal memuat detail media: ${error.message}`);
      closeMediaModal();
    } else {
      const collectorsSlot = activeModalEl.querySelector("[data-modal-collectors]");
      if (collectorsSlot) collectorsSlot.innerHTML = renderCollectorsSection(item, false);
    }
  }
};
