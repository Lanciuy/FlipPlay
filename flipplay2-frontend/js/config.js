/**
 * Konfigurasi terpusat Base URL API FlipPlay2.
 * Saat deploy ke production (misal Railway/Vercel), cukup ubah nilai di sini
 * atau set `window.FLIPPLAY2_API_BASE_URL` sebelum script modul dimuat.
 */
export const API_BASE_URL =
  window.FLIPPLAY2_API_BASE_URL || "http://127.0.0.1:8000/api";
