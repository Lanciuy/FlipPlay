import { getAuth } from "./auth.js";
import { animateExitAndRemove } from "./motion.js";
import { renderPosterHTML } from "./poster.js";
import { getTheme, toggleTheme } from "./theme.js";
import { escapeHTML, formatType, trapFocus } from "./utils.js";

let paletteEl = null;
let isOpen = false;
let isClosing = false;
let selectedIndex = 0;
let currentRows = [];
let paletteConfig = null;

const getQuickActions = () => {
  const { token, role } = getAuth();
  const isLight = getTheme() === "light";

  const actions = [
    {
      kind: "action",
      id: "random",
      title: "Pilihan Acak (Surprise Me)",
      subtitle: "Biarkan FlipPlay2 memilihkan satu judul menarik",
      shortcut: "R",
      icon: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/></svg>`,
    },
    {
      kind: "action",
      id: "catalog",
      title: "Jelajahi Semua Katalog",
      subtitle: "Kembali ke daftar lengkap film, anime, manga, drama & light novel",
      icon: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
    },
    {
      kind: "action",
      id: "collection",
      title: "Buka Koleksi Saya",
      subtitle: "Lihat daftar simpanan & pelacak progres pribadi",
      icon: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
    },
  ];

  if (token && role === "creator") {
    actions.push({
      kind: "action",
      id: "studio",
      title: "Buka Creator Studio",
      subtitle: "Kelola katalog, unggah cover & pantau statistik",
      icon: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    });
  }

  actions.push({
    kind: "action",
    id: "theme",
    title: isLight ? "Ganti ke Mode Gelap" : "Ganti ke Mode Terang",
    subtitle: isLight ? "Palet Obsidian Cinema Editorial" : "Palet Warm Print Paper",
    icon: isLight
      ? `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`
      : `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  });

  return actions;
};

const closePalette = (afterClose) => {
  if (!isOpen || isClosing || !paletteEl) {
    afterClose?.();
    return;
  }
  isClosing = true;
  const panel = paletteEl.querySelector("[data-palette-panel]");
  animateExitAndRemove(
    paletteEl,
    panel,
    () => {
      isOpen = false;
      isClosing = false;
      paletteEl?.classList.add("hidden");
      document.body.style.overflow = "";
      afterClose?.();
    },
    165
  );
};

const executeRow = (row) => {
  if (!row) {
    closePalette();
    return;
  }
  closePalette(() => {
    if (row.kind === "media") {
      paletteConfig?.onSelectMedia?.(row.item);
      return;
    }
    switch (row.id) {
      case "random":
        paletteConfig?.onRandomPick?.();
        break;
      case "catalog":
        paletteConfig?.onSwitchMode?.("catalog");
        break;
      case "collection":
        paletteConfig?.onSwitchMode?.("collection");
        break;
      case "studio":
        window.location.href = "./creator-studio.html";
        break;
      case "theme":
        toggleTheme();
        break;
      default:
        break;
    }
  });
};

const syncActiveHighlight = () => {
  const listEl = paletteEl?.querySelector("[data-palette-list]");
  if (!listEl) return;
  listEl.querySelectorAll("[data-palette-idx]").forEach((btn) => {
    const active = Number(btn.dataset.paletteIdx) === selectedIndex;
    btn.classList.toggle("bg-fp-surface-raised", active);
    btn.classList.toggle("text-fp-text", active);
    btn.classList.toggle("text-fp-text-secondary", !active);
  });
};

const renderResults = (query = "") => {
  if (!paletteEl) return;
  const listEl = paletteEl.querySelector("[data-palette-list]");
  const q = query.trim().toLowerCase();
  const allMedia = paletteConfig?.getMedia?.() || [];

  const matchedActions = getQuickActions().filter((a) => {
    if (!q) return true;
    return `${a.title} ${a.subtitle}`.toLowerCase().includes(q);
  });

  const matchedMedia = allMedia
    .filter((item) => {
      if (!q) return true;
      return `${item.title} ${item.genre} ${item.type} ${item.release_year || ""}`
        .toLowerCase()
        .includes(q);
    })
    .slice(0, q ? 10 : 5)
    .map((item) => ({ kind: "media", item }));

  currentRows = [...matchedActions, ...matchedMedia];
  if (selectedIndex >= currentRows.length) selectedIndex = 0;

  if (currentRows.length === 0) {
    listEl.innerHTML = `
      <div class="px-4 py-10 text-center text-sm text-fp-muted">
        Tidak ada hasil untuk "<span class="text-fp-text">${escapeHTML(query)}</span>".
      </div>
    `;
    return;
  }

  let html = "";
  let idx = 0;

  if (matchedActions.length > 0) {
    html += `<p class="px-3 pb-1.5 pt-2 font-mono text-[10px] font-semibold tracking-[0.14em] text-fp-muted uppercase">Aksi Cepat</p>`;
    matchedActions.forEach((a) => {
      const active = idx === selectedIndex;
      html += `
        <button
          type="button"
          data-palette-idx="${idx}"
          class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
            active ? "bg-fp-surface-raised text-fp-text" : "text-fp-text-secondary"
          }"
        >
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-fp-border bg-fp-bg text-fp-accent">
            ${a.icon}
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-fp-text">${escapeHTML(a.title)}</p>
            <p class="truncate text-[11px] text-fp-muted">${escapeHTML(a.subtitle)}</p>
          </div>
          ${a.shortcut ? `<kbd class="rounded border border-fp-border bg-fp-bg px-1.5 py-0.5 font-mono text-[10px] text-fp-muted">${a.shortcut}</kbd>` : ""}
        </button>
      `;
      idx += 1;
    });
  }

  if (matchedMedia.length > 0) {
    html += `<p class="px-3 pb-1.5 pt-3 font-mono text-[10px] font-semibold tracking-[0.14em] text-fp-muted uppercase">${q ? "Hasil Katalog" : "Sorotan Cepat"}</p>`;
    matchedMedia.forEach(({ item }) => {
      const active = idx === selectedIndex;
      html += `
        <button
          type="button"
          data-palette-idx="${idx}"
          class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 ${
            active ? "bg-fp-surface-raised text-fp-text" : "text-fp-text-secondary"
          }"
        >
          <div class="w-8 shrink-0 overflow-hidden rounded border border-fp-border">
            ${renderPosterHTML(item, { size: "thumb" })}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-fp-text">${escapeHTML(item.title)}</p>
            <p class="truncate text-[11px] text-fp-muted">${escapeHTML(formatType(item.type))} &bull; ${escapeHTML(item.genre)}</p>
          </div>
          <span class="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-fp-gold">&#9733; ${Number(item.rating ?? 0).toFixed(1)}</span>
        </button>
      `;
      idx += 1;
    });
  }

  listEl.innerHTML = html;
  listEl.querySelectorAll("[data-palette-idx]").forEach((btn) => {
    btn.addEventListener("pointerenter", () => {
      selectedIndex = Number(btn.dataset.paletteIdx);
      syncActiveHighlight();
    });
    btn.addEventListener("click", () => {
      executeRow(currentRows[Number(btn.dataset.paletteIdx)]);
    });
  });

  const activeBtn = listEl.querySelector(`[data-palette-idx="${selectedIndex}"]`);
  activeBtn?.scrollIntoView({ block: "nearest" });
};

const ensurePaletteDOM = () => {
  if (paletteEl) return paletteEl;

  paletteEl = document.createElement("div");
  paletteEl.id = "fp-command-palette";
  paletteEl.className =
    "hidden fixed inset-0 z-[85] flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm";
  paletteEl.innerHTML = `
    <div
      data-palette-panel
      class="w-full max-w-xl overflow-hidden rounded-2xl border border-fp-border bg-fp-surface shadow-2xl shadow-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat"
    >
      <div class="flex items-center gap-3 border-b border-fp-border px-4 py-3.5">
        <svg class="h-4 w-4 shrink-0 text-fp-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input
          type="text"
          data-palette-input
          placeholder="Cari judul, genre, tahun, atau perintah..."
          autocomplete="off"
          class="w-full bg-transparent text-sm text-fp-text placeholder:text-fp-muted outline-none"
        />
        <kbd class="hidden sm:inline-block rounded border border-fp-border bg-fp-bg px-1.5 py-0.5 font-mono text-[10px] text-fp-muted">ESC</kbd>
      </div>

      <div data-palette-list class="max-h-[56vh] overflow-y-auto p-2"></div>

      <div class="flex items-center justify-between border-t border-fp-border bg-fp-surface-subtle px-4 py-2 font-mono text-[10px] text-fp-muted">
        <span>&#8593;&#8595; navigasi &bull; &#8629; pilih</span>
        <span>FlipPlay2 Quick Jump</span>
      </div>
    </div>
  `;

  paletteEl.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      trapFocus(paletteEl.querySelector("[data-palette-panel]"), e);
    }
  });

  paletteEl.addEventListener("click", (e) => {
    if (e.target === paletteEl) closePalette();
  });

  const input = paletteEl.querySelector("[data-palette-input]");
  input.addEventListener("input", () => {
    selectedIndex = 0;
    renderResults(input.value);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (currentRows.length > 0) {
        selectedIndex = (selectedIndex + 1) % currentRows.length;
        syncActiveHighlight();
        paletteEl.querySelector(`[data-palette-idx="${selectedIndex}"]`)?.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (currentRows.length > 0) {
        selectedIndex = (selectedIndex - 1 + currentRows.length) % currentRows.length;
        syncActiveHighlight();
        paletteEl.querySelector(`[data-palette-idx="${selectedIndex}"]`)?.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeRow(currentRows[selectedIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    }
  });

  document.body.appendChild(paletteEl);
  return paletteEl;
};

export const openCommandPalette = () => {
  const el = ensurePaletteDOM();
  const panel = el.querySelector("[data-palette-panel]");
  isOpen = true;
  isClosing = false;
  selectedIndex = 0;
  el.classList.remove("hidden", "fp-backdrop-out");
  el.classList.add("fp-backdrop-enter");
  panel?.classList.remove("fp-modal-out");
  panel?.classList.add("fp-modal-enter");
  document.body.style.overflow = "hidden";
  const input = el.querySelector("[data-palette-input]");
  input.value = "";
  renderResults("");
  setTimeout(() => input.focus(), 10);
};

export const initCommandPalette = (config) => {
  paletteConfig = config;

  document.querySelectorAll("[data-open-command-palette]").forEach((btn) => {
    if (btn.dataset.cpBound === "true") return;
    btn.dataset.cpBound = "true";
    btn.addEventListener("click", openCommandPalette);
  });

  if (document.body.dataset.cpKeyBound === "true") return;
  document.body.dataset.cpKeyBound = "true";

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (isOpen) closePalette();
      else openCommandPalette();
    }
  });
};
