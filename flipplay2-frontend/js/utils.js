/**
 * Sanitasi teks sebelum dimasukkan ke template literal HTML untuk mencegah XSS.
 */
export const escapeHTML = (value) => {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
};

const TYPE_LABELS = {
  anime: "Anime",
  manga: "Manga",
  drama: "Drama",
  light_novel: "Light Novel",
  film: "Film",
};

const STATUS_LABELS = {
  ongoing: "Ongoing",
  completed: "Completed",
  upcoming: "Upcoming",
};

export const formatType = (type) => TYPE_LABELS[type] || type || "-";
export const formatStatus = (status) => STATUS_LABELS[status] || status || "-";

export const typeBadgeLabel = (type) => {
  if (type === "light_novel") return "LIGHT NOVEL";
  return formatType(type).toUpperCase();
};

export const unitLabel = (type) => {
  if (type === "film") return "Mnt";
  if (type === "manga") return "Ch";
  if (type === "light_novel") return "Vol";
  return "Eps";
};

export const formatUnit = (type, count) => {
  const n = Number(count);
  if (!n || n <= 0) return "—";
  if (type === "film") {
    if (n >= 60) {
      const h = Math.floor(n / 60);
      const m = n % 60;
      return m > 0 ? `${h}j ${m}m` : `${h}j`;
    }
    return `${n} mnt`;
  }
  return `${n} ${unitLabel(type)}`;
};

export const parseGenres = (genreStr) => {
  if (!genreStr) return [];
  const seen = new Set();
  const out = [];
  String(genreStr)
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean)
    .forEach((g) => {
      const key = g.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(g);
      }
    });
  return out;
};

export const debounce = (fn, delay = 200) => {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

export const formatDateShort = (iso) => {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
};

export const getInitials = (name) => {
  const parts = String(name || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
};

export const statusBadgeClasses = (status) => {
  if (status === "completed") {
    return "border-fp-emerald/35 bg-fp-emerald/10 text-fp-emerald";
  }
  if (status === "upcoming") {
    return "border-fp-sky/35 bg-fp-sky/10 text-fp-sky";
  }
  return "border-fp-amber/35 bg-fp-amber/10 text-fp-amber";
};

export const showFieldErrors = (form, errors = {}) => {
  Object.entries(errors).forEach(([field, messages]) => {
    const errorEl = form.querySelector(`#error-${field}`);
    if (errorEl) {
      errorEl.textContent = Array.isArray(messages) ? messages[0] : String(messages);
      errorEl.classList.remove("hidden");
    }
  });
};

export const clearFieldErrors = (form) => {
  form.querySelectorAll('[id^="error-"]').forEach((el) => {
    el.textContent = "";
    el.classList.add("hidden");
  });
};

const BANNER_STYLES = {
  success: "border-fp-emerald/40 bg-fp-emerald/10 text-fp-text",
  error: "border-fp-danger/40 bg-fp-danger/10 text-fp-text",
  warning: "border-fp-amber/40 bg-fp-amber/10 text-fp-text",
  info: "border-fp-accent/35 bg-fp-accent-soft text-fp-text",
};

export const showBanner = (container, type, message) => {
  if (!container) return;
  const style = BANNER_STYLES[type] || BANNER_STYLES.info;
  container.className = `rounded-xl border px-4 py-3 text-sm font-medium ${style}`;
  container.textContent = message;
  container.classList.remove("hidden");
};

export const hideBanner = (container) => {
  if (!container) return;
  container.textContent = "";
  container.classList.add("hidden");
};

const FLASH_KEY = "flipplay2_flash";

export const setFlash = (type, message) => {
  sessionStorage.setItem(FLASH_KEY, JSON.stringify({ type, message }));
};

export const consumeFlash = () => {
  const raw = sessionStorage.getItem(FLASH_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(FLASH_KEY);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Menjaga navigasi keyboard Tab / Shift+Tab tetap berada di dalam modal/dialog aktif.
 */
export const trapFocus = (containerEl, event) => {
  if (!containerEl || event.key !== "Tab") return;

  const focusables = [...containerEl.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
  if (focusables.length === 0) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey) {
    if (document.activeElement === first || !containerEl.contains(document.activeElement)) {
      event.preventDefault();
      last.focus();
    }
  } else if (document.activeElement === last || !containerEl.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  }
};
