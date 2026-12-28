import { API_BASE_URL } from "./config.js";
import { apiFetch, clearAuthStorage } from "./api.js";
import { bindThemeToggleButtons } from "./theme.js";
import { escapeHTML, getInitials, setFlash } from "./utils.js";

export const getAuth = () => ({
  token: localStorage.getItem("token"),
  role: localStorage.getItem("userRole"),
  name: localStorage.getItem("userName"),
  email: localStorage.getItem("userEmail"),
});

export const isLoggedIn = () => Boolean(localStorage.getItem("token"));

/**
 * Login menggunakan fetch langsung karena belum ada token sebelum autentikasi.
 */
export const login = async (email, password) => {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || "Login gagal.");
    error.status = response.status;
    error.body = result;
    throw error;
  }

  localStorage.setItem("token", result.token);
  localStorage.setItem("userRole", result.user.role);
  localStorage.setItem("userName", result.user.name);
  localStorage.setItem("userEmail", result.user.email);

  return result;
};

/**
 * Register akun baru (role selalu default 'user' di backend).
 */
export const register = async (name, email, password) => {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name, email, password }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || "Registrasi gagal.");
    error.status = response.status;
    error.body = result;
    throw error;
  }

  return result;
};

/**
 * Logout ke backend untuk mem-blacklist token lalu hapus data localStorage.
 */
export const logout = async () => {
  try {
    await apiFetch("/auth/logout", {
      method: "POST",
      skipAuthRedirect: true,
    });
  } catch {
    // Tetap hapus token lokal meskipun token sudah kedaluwarsa di server.
  } finally {
    clearAuthStorage();
    setFlash("info", "Kamu telah keluar dari sesi FlipPlay2.");
    window.location.href = "./login.html";
  }
};

export const updateCollectionBadge = (count) => {
  document.querySelectorAll("[data-collection-badge]").forEach((el) => {
    const n = Number(count) || 0;
    if (n > 0) {
      el.textContent = String(n);
      el.classList.remove("hidden");
    } else {
      el.textContent = "0";
      el.classList.add("hidden");
    }
  });
};

const bindMobileDrawer = () => {
  const menuBtn = document.querySelector("#mobile-menu-btn");
  const drawer = document.querySelector("#mobile-drawer");
  if (!menuBtn || !drawer || menuBtn.dataset.drawerBound === "true") return;

  menuBtn.dataset.drawerBound = "true";
  menuBtn.addEventListener("click", () => {
    const isHidden = drawer.classList.contains("hidden");
    drawer.classList.toggle("hidden", !isHidden);
    menuBtn.setAttribute("aria-expanded", String(isHidden));
  });
};

/**
 * Menyesuaikan tampilan navbar berdasarkan status login, role, & tema.
 * Menu Creator Studio HANYA ditampilkan untuk role `creator`.
 */
export const renderNavigation = (options = {}) => {
  const { token, role, name } = getAuth();
  const creatorMenus = document.querySelectorAll(
    "#creator-studio-menu, [data-creator-only]"
  );
  const authArea = document.querySelector("#nav-auth-area");
  const mobileAuthArea = document.querySelector("#mobile-auth-area");

  creatorMenus.forEach((el) => {
    if (token && role === "creator") {
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });

  if (typeof options.collectionCount === "number") {
    updateCollectionBadge(options.collectionCount);
  }

  const badgeStyle =
    role === "creator"
      ? "border-fp-gold/40 bg-fp-gold/10 text-fp-gold"
      : "border-fp-border-strong bg-fp-surface-raised text-fp-text-secondary";

  if (authArea) {
    if (token) {
      authArea.innerHTML = `
        <div class="flex items-center gap-2">
          <div class="fp-nav-icon-btn hidden items-center gap-2 rounded-full border border-fp-border bg-fp-surface py-1 pl-1 pr-3 sm:flex">
            <span class="flex h-6 w-6 items-center justify-center rounded-full bg-fp-accent font-mono text-[10px] font-bold text-white">
              ${escapeHTML(getInitials(name))}
            </span>
            <span class="max-w-[110px] truncate text-xs font-semibold">${escapeHTML(name || "Pengguna")}</span>
            <span class="rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${badgeStyle}">
              ${escapeHTML(role || "user")}
            </span>
          </div>
          <button
            id="nav-logout-btn"
            type="button"
            class="fp-nav-icon-btn fp-btn-press hidden cursor-pointer rounded-lg border border-fp-border bg-fp-surface px-3 py-1.5 text-xs font-semibold text-fp-text-secondary hover:border-fp-danger/60 hover:text-fp-danger sm:inline-flex"
          >
            Keluar
          </button>
        </div>
      `;
      authArea.querySelector("#nav-logout-btn")?.addEventListener("click", logout);
    } else {
      authArea.innerHTML = `
        <div class="hidden items-center gap-2 sm:flex">
          <a href="./login.html" class="fp-nav-icon-btn fp-btn-press rounded-lg border border-fp-border bg-fp-surface px-3.5 py-1.5 text-xs font-semibold text-fp-text hover:border-fp-border-strong">
            Masuk
          </a>
          <a href="./register.html" class="fp-btn-press rounded-lg bg-fp-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-fp-accent-hover">
            Daftar
          </a>
        </div>
      `;
    }
  }

  if (mobileAuthArea) {
    if (token) {
      mobileAuthArea.innerHTML = `
        <div class="flex items-center justify-between gap-3 rounded-xl border border-fp-border bg-fp-surface-subtle p-3">
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fp-surface-raised font-mono text-xs font-bold text-fp-text">
              ${escapeHTML(getInitials(name))}
            </span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-fp-text">${escapeHTML(name || "Pengguna")}</p>
              <p class="font-mono text-[10px] uppercase tracking-wider text-fp-muted">${escapeHTML(role || "user")}</p>
            </div>
          </div>
          <button
            id="mobile-logout-btn"
            type="button"
            class="cursor-pointer rounded-lg border border-fp-border bg-fp-surface px-3 py-1.5 text-xs font-semibold text-fp-danger"
          >
            Keluar
          </button>
        </div>
      `;
      mobileAuthArea.querySelector("#mobile-logout-btn")?.addEventListener("click", logout);
    } else {
      mobileAuthArea.innerHTML = `
        <div class="grid grid-cols-2 gap-2">
          <a href="./login.html" class="rounded-xl border border-fp-border bg-fp-surface px-3 py-2.5 text-center text-xs font-semibold text-fp-text">
            Masuk
          </a>
          <a href="./register.html" class="rounded-xl bg-fp-accent px-3 py-2.5 text-center text-xs font-semibold text-white">
            Daftar
          </a>
        </div>
      `;
    }
  }

  bindThemeToggleButtons(document);
  bindMobileDrawer();
};

/**
 * Memverifikasi sesi JWT aktif di halaman publik (mis. index.html).
 * - Jika valid: menyinkronkan profil terbaru dan memperbarui navbar.
 * - Jika 401 (kedaluwarsa / blacklist & gagal refresh): membersihkan sesi lokal agar tidak tampil "ghost login".
 * - Jika error jaringan sementara: tidak menghapus sesi lokal.
 */
export const verifySession = async () => {
  if (!isLoggedIn()) return null;

  try {
    const result = await apiFetch("/auth/me", { skipAuthRedirect: true });
    const user = result?.user || null;
    if (user) {
      localStorage.setItem("userRole", user.role);
      localStorage.setItem("userName", user.name);
      localStorage.setItem("userEmail", user.email);
      renderNavigation();
    }
    return user;
  } catch (error) {
    if (error?.status === 401) {
      clearAuthStorage();
      renderNavigation({ collectionCount: 0 });
    }
    return null;
  }
};

/**
 * Route guard untuk halaman Creator Studio.
 * Mengalihkan pengguna ke halaman login jika belum login atau bukan role creator.
 */
export const requireCreatorAccess = async () => {
  const { token } = getAuth();
  if (!token) {
    setFlash("warning", "Silakan login sebagai creator untuk mengakses Creator Studio.");
    window.location.href = "./login.html";
    return null;
  }

  try {
    const result = await apiFetch("/auth/me");
    const user = result.user;

    if (!user || user.role !== "creator") {
      setFlash(
        "error",
        "Akses ditolak (403). Halaman Creator Studio hanya dapat diakses oleh akun dengan role creator."
      );
      window.location.href = "./login.html";
      return null;
    }

    localStorage.setItem("userRole", user.role);
    localStorage.setItem("userName", user.name);
    localStorage.setItem("userEmail", user.email);
    renderNavigation();
    return user;
  } catch {
    return null;
  }
};
