import { API_BASE_URL } from "./config.js";
import { setFlash } from "./utils.js";

export const clearAuthStorage = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("userRole");
  localStorage.removeItem("userName");
  localStorage.removeItem("userEmail");
};

/**
 * Penanganan global ketika token JWT sudah kedaluwarsa atau tidak valid (401).
 */
export const handleExpiredSession = (
  message = "Sesi kamu telah berakhir atau token tidak valid. Silakan login kembali."
) => {
  clearAuthStorage();
  setFlash("warning", message);
  const current = window.location.pathname.split("/").pop() || "";
  if (current !== "login.html") {
    window.location.href = "./login.html";
  }
};

const AUTH_NO_REFRESH_ENDPOINTS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/logout",
  "/auth/refresh",
]);

let refreshPromise = null;

/**
 * Single-flight silent JWT refresh.
 * Mengembalikan token baru jika berhasil, atau null jika token tidak bisa diperbarui.
 */
const refreshAccessToken = async () => {
  if (refreshPromise) return refreshPromise;

  const currentToken = localStorage.getItem("token");
  if (!currentToken) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${currentToken}`,
        },
      });

      if (!response.ok) return null;
      const result = await response.json().catch(() => null);
      if (!result?.token) return null;

      localStorage.setItem("token", result.token);
      if (result.user) {
        if (result.user.role) localStorage.setItem("userRole", result.user.role);
        if (result.user.name) localStorage.setItem("userName", result.user.name);
        if (result.user.email) localStorage.setItem("userEmail", result.user.email);
      }
      return result.token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

/**
 * Fungsi fetch terpusat untuk seluruh komunikasi ke Laravel REST API FlipPlay2.
 * - Otomatis menyusun URL dari API_BASE_URL
 * - Otomatis melampirkan Authorization Bearer token dari localStorage
 * - Tidak mengatur Content-Type manual saat body berupa FormData
 * - Mencoba silent JWT refresh sekali saat menerima 401 (kecuali endpoint auth)
 * - Menangani 401 secara global & melempar error terstruktur (status + body)
 */
export async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem("token");
  const { skipAuthRedirect = false, _retried = false, ...fetchOptions } = options;
  const headers = {
    Accept: "application/json",
    ...(fetchOptions.headers || {}),
  };

  if (!(fetchOptions.body instanceof FormData) && fetchOptions.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  if (response.status === 401) {
    const canRefresh =
      Boolean(token) &&
      !_retried &&
      !AUTH_NO_REFRESH_ENDPOINTS.has(endpoint.split("?")[0]);

    if (canRefresh) {
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        return apiFetch(endpoint, { ...options, _retried: true });
      }
    }

    if (!skipAuthRedirect) {
      handleExpiredSession();
    }
    const error = new Error("Sesi berakhir, silakan login ulang.");
    error.status = 401;
    throw error;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(
      errorBody?.message || `Terjadi kesalahan pada server (HTTP ${response.status}).`
    );
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
