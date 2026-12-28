import { animateExitAndRemove } from "./motion.js";
import { escapeHTML, trapFocus } from "./utils.js";

const TOAST_STYLES = {
  success: {
    border: "border-fp-emerald/45",
    iconColor: "text-fp-emerald",
    barColor: "bg-fp-emerald",
    icon: `<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  },
  error: {
    border: "border-fp-danger/45",
    iconColor: "text-fp-danger",
    barColor: "bg-fp-danger",
    icon: `<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>`,
  },
  warning: {
    border: "border-fp-amber/45",
    iconColor: "text-fp-amber",
    barColor: "bg-fp-amber",
    icon: `<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  },
  info: {
    border: "border-fp-border-strong",
    iconColor: "text-fp-accent",
    barColor: "bg-fp-accent",
    icon: `<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
  },
};

const getToastRoot = () => {
  let root = document.querySelector("#fp-toast-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "fp-toast-root";
    root.className =
      "pointer-events-none fixed right-4 bottom-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6";
    root.setAttribute("aria-live", "polite");
    root.setAttribute("aria-atomic", "false");
    document.body.appendChild(root);
  }
  return root;
};

export const showToast = (type, message, { duration = 3800, title } = {}) => {
  const root = getToastRoot();
  const cfg = TOAST_STYLES[type] || TOAST_STYLES.info;

  while (root.children.length >= 4) {
    root.firstElementChild?.remove();
  }

  const toast = document.createElement("div");
  toast.role = type === "error" ? "alert" : "status";
  toast.className = `fp-toast-card fp-toast-enter pointer-events-auto relative overflow-hidden rounded-xl border ${cfg.border} bg-fp-surface text-fp-text shadow-xl shadow-black/25 backdrop-blur-md transition-all duration-200`;
  toast.style.setProperty("--toast-duration", `${duration}ms`);

  toast.innerHTML = `
    <div class="flex items-start gap-3 px-4 py-3">
      <span class="mt-0.5 ${cfg.iconColor}">${cfg.icon}</span>
      <div class="min-w-0 flex-1">
        ${title ? `<p class="text-xs font-bold text-fp-text">${escapeHTML(title)}</p>` : ""}
        <p class="text-xs leading-relaxed ${title ? "mt-0.5 text-fp-text-secondary" : "font-medium text-fp-text"}">${escapeHTML(message)}</p>
      </div>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        class="fp-btn-press cursor-pointer rounded-md p-1 text-fp-muted hover:bg-fp-surface-raised hover:text-fp-text"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
      </button>
    </div>
    ${duration > 0 ? `<div class="h-0.5 w-full bg-fp-surface-raised/60"><div class="fp-toast-progress h-full w-full ${cfg.barColor}"></div></div>` : ""}
  `;

  let dismissed = false;
  let timer = null;

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(timer);
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px) scale(0.96)";
    setTimeout(() => toast.remove(), 210);
  };

  toast.querySelector("button")?.addEventListener("click", dismiss);
  root.appendChild(toast);

  if (duration > 0) {
    timer = setTimeout(dismiss, duration);
    toast.addEventListener("mouseenter", () => clearTimeout(timer));
    toast.addEventListener("mouseleave", () => {
      if (!dismissed) timer = setTimeout(dismiss, 1400);
    });
  }

  return dismiss;
};

/**
 * Dialog konfirmasi kustom dengan animasi masuk/keluar yang halus.
 */
export const confirmModal = ({
  title = "Konfirmasi Tindakan",
  message = "Apakah kamu yakin ingin melanjutkan?",
  confirmText = "Konfirmasi",
  cancelText = "Batal",
  danger = false,
} = {}) =>
  new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const overlay = document.createElement("div");
    overlay.className =
      "fp-backdrop-enter fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "fp-confirm-title");

    const confirmClasses = danger
      ? "bg-fp-danger text-white hover:opacity-90"
      : "bg-fp-accent text-white hover:bg-fp-accent-hover";

    overlay.innerHTML = `
      <div data-confirm-panel class="fp-modal-enter w-full max-w-md rounded-2xl border border-fp-border bg-fp-surface p-6 shadow-2xl shadow-black/40">
        <div class="flex items-start gap-3.5">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
            danger
              ? "border-fp-danger/35 bg-fp-danger/10 text-fp-danger"
              : "border-fp-accent/35 bg-fp-accent/10 text-fp-accent"
          }">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
              <path d="M12 9v4"/>
              <path d="M12 17h.01"/>
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <h2 id="fp-confirm-title" class="font-display text-xl font-semibold text-fp-text">${escapeHTML(title)}</h2>
            <p class="mt-1.5 text-sm leading-relaxed text-fp-text-secondary">${escapeHTML(message)}</p>
          </div>
        </div>
        <div class="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            data-confirm-cancel
            class="fp-btn-press cursor-pointer rounded-xl border border-fp-border bg-fp-surface-raised px-4 py-2 text-xs font-semibold text-fp-text hover:border-fp-border-strong"
          >
            ${escapeHTML(cancelText)}
          </button>
          <button
            type="button"
            data-confirm-ok
            class="fp-btn-press cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold ${confirmClasses}"
          >
            ${escapeHTML(confirmText)}
          </button>
        </div>
      </div>
    `;

    const panel = overlay.querySelector("[data-confirm-panel]");
    let closed = false;

    const close = (result) => {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onKeydown);
      animateExitAndRemove(overlay, panel, () => {
        document.body.style.overflow = prevOverflow;
        overlay.remove();
        if (prevFocus && typeof prevFocus.focus === "function") {
          prevFocus.focus();
        }
        resolve(result);
      });
    };

    const onKeydown = (e) => {
      if (e.key === "Escape") close(false);
      else if (e.key === "Tab") trapFocus(panel, e);
    };

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close(false);
    });
    overlay.querySelector("[data-confirm-cancel]")?.addEventListener("click", () => close(false));
    overlay.querySelector("[data-confirm-ok]")?.addEventListener("click", () => close(true));
    document.addEventListener("keydown", onKeydown);

    document.body.appendChild(overlay);
    overlay.querySelector("[data-confirm-cancel]")?.focus();
  });
