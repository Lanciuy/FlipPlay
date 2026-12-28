# FlipPlay2 — Frontend (Cinema & Personal Media Archive)

Frontend **FlipPlay2** dibangun menggunakan **HTML5 Semantik**, **Tailwind CSS v4**, dan **Vanilla JavaScript (ES6+ Modules)** yang terintegrasi penuh dengan REST API **Laravel 12** (`../flipplay2`), lengkap dengan autentikasi JWT (plus silent auto-refresh), RBAC (`user` vs `creator`), upload/hapus cover menggunakan `FormData`, serta pelacak progres pribadi.

> Lihat dokumentasi lengkap monorepo beserta panduan penggunaan setiap fitur di [`../README.md`](../README.md).

---

## Fitur Utama

- **Autentikasi JWT**: Halaman Register & Login (`register.html`, `login.html`), penyimpanan token JWT & role di `localStorage`, pengiriman otomatis header `Authorization: Bearer <token>`, endpoint logout + blacklist token, serta penanganan sesi berakhir (`401`) otomatis.
- **Role & Akses Halaman (RBAC)**:
  - Menu **Creator Studio** hanya tampil untuk role `creator`.
  - Route Guard di `creator-studio.html` memverifikasi `/api/auth/me` dan mengalihkan tamu maupun role `user` ke `login.html` dengan pesan `403` yang jelas.
- **Beranda Cinema (Netflix-Class)**: Full-bleed Billboard hero dengan ken-burns motion & filmstrip selector, swimlane **Baru Ditambahkan**, **Top 10**, **Lanjutkan Progresmu**, serta rail per kategori (`Film`, `Anime`, `Manga`, `Drama`, `Light Novel`).
- **Jelajahi & Daftar Saya**: Filter multi-facet (Tipe, Status, Genre Chips, Search inline & `Ctrl+K` Command Palette, Sortir, Grid/List View), **16:9 Cinema Detail Modal** (`GET /api/media/{id}`), dan **Personal Tracker** (`localStorage` per akun + Ekspor/Impor JSON).
- **Creator Studio (`creator-studio.html`)**: Tambah, edit (`POST` + `_method=PATCH`), hapus konten dengan modal konfirmasi kustom, drag-and-drop upload cover `FormData` (JPG/PNG/WEBP, maks 5 MB), preview URL cover dari API, validasi error per field (`422`), KPI dashboard, dan filter tabel.
- **Tema Dual Mode & Responsif**: Dark Mode (Obsidian) & Light Mode (Warm Print Paper) dengan transisi halus dan layout responsif desktop hingga mobile.

---

## Akun Demo

| Role | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Creator** | `creator@flipplay2.test` | `password123` | Semua fitur + **Creator Studio** (CRUD & upload cover) |
| **User** | `user@flipplay2.test` | `password123` | Katalog publik + Daftar Saya & Pelacak Pribadi (akses Creator Studio ditolak `403`) |

> Registrasi akun baru melalui `/api/auth/register` selalu mendapatkan role default `user`.

---

## Cara Menjalankan Backend (Laravel 12 API)

1. Pastikan MySQL Laragon aktif dan database **`flipplay2`** sudah dibuat.
2. Masuk ke folder backend:
   ```powershell
   cd flipplay2
   ```
3. Install dependency dan siapkan environment (jika baru pertama kali):
   ```powershell
   composer install
   copy .env.example .env
   php artisan key:generate
   php artisan jwt:secret
   ```
4. Jalankan migrasi, seeder, dan symbolic link storage:
   ```powershell
   php artisan migrate --seed
   php artisan storage:link
   ```
5. Jalankan server API:
   ```powershell
   php artisan serve
   ```
   API berjalan di `http://127.0.0.1:8000/api`.

---

## Cara Menjalankan Frontend

1. Masuk ke folder frontend:
   ```powershell
   cd flipplay2-frontend
   ```
2. Install dependency dan build Tailwind CSS v4:
   ```powershell
   npm install
   npm run build:css
   ```
   *(Opsional saat development: `npm run watch:css`)*
3. Jalankan melalui HTTP server lokal (jangan membuka `file://` secara langsung karena ES Modules akan diblokir CORS):
   ```powershell
   php -S 127.0.0.1:5173
   ```
   Atau gunakan **VS Code Live Server** / **Laragon** (`http://flipplay2-frontend.test`).
4. Buka `http://127.0.0.1:5173/index.html` di browser.

---

## Konfigurasi Base URL API

- Contoh konfigurasi environment tersedia di [`.env.example`](./.env.example).
- Konfigurasi terpusat frontend berada di [`js/config.js`](./js/config.js):
  ```js
  export const API_BASE_URL =
    window.FLIPPLAY2_API_BASE_URL || "http://127.0.0.1:8000/api";
  ```
- Untuk deployment statis (Vercel/Netlify), ubah nilai di `js/config.js` atau suntikkan `window.FLIPPLAY2_API_BASE_URL` sebelum script modul dimuat.

---

## Dokumentasi Endpoint API

Seluruh endpoint terlindungi menggunakan header:
```http
Authorization: Bearer <JWT_TOKEN>
Accept: application/json
```

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Tidak | Public | Mendaftarkan akun baru (role selalu default `user`) |
| `POST` | `/api/auth/login` | Tidak | Public | Login dan mengembalikan token JWT, `expires_in`, serta data user |
| `POST` | `/api/auth/refresh` | Token Lama | Public | Memperbarui token JWT yang masih dalam jendela refresh |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Mengambil profil pengguna aktif (dipakai route guard & verifikasi sesi) |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Logout dan mem-blacklist token JWT aktif |
| `GET` | `/api/media` | Tidak | Public | Daftar katalog media (`?page=&per_page=&search=&type=`) |
| `GET` | `/api/media/{media}` | Tidak | Public | Detail satu media beserta `creator`, `users`, dan `cover_url` |
| `POST` | `/api/media` | Ya (Bearer) | `creator` | Tambah media baru (mendukung `FormData` upload `cover`) |
| `PUT/PATCH` | `/api/media/{media}` | Ya (Bearer) | `creator` | Perbarui data media (mendukung `POST` + `_method=PATCH`) |
| `DELETE` | `/api/media/{media}` | Ya (Bearer) | `creator` | Hapus media beserta file cover di disk `public` |
| `GET` | `/api/collection` | Ya (Bearer) | `user`, `creator` | Menampilkan Daftar Saya milik pengguna aktif |
| `POST` | `/api/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media ke Daftar Saya (`409` jika duplikat) |
| `DELETE` | `/api/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media dari Daftar Saya (`404` jika tidak ada) |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | Pemilik / `creator` | Menampilkan koleksi milik user tertentu |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | Pemilik / `creator` | Menambahkan media ke koleksi user tertentu |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | Pemilik / `creator` | Menghapus media dari koleksi user tertentu |
| `GET` | `/api/creator/stats` | Ya (Bearer) | `creator` | Statistik agregat katalog untuk KPI Creator Studio |
| `GET` | `/api/creator/media` | Ya (Bearer) | `creator` | Daftar media untuk tabel Creator Studio (filter & pagination server-side) |
| `POST` | `/api/creator/media` | Ya (Bearer) | `creator` | Tambah konten baru di Creator Studio (`FormData` + `cover`) |
| `GET` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Detail konten di Creator Studio |
| `PUT/PATCH` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Perbarui konten (`POST` + `_method=PATCH` untuk file upload) |
| `DELETE` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Hapus konten dari Creator Studio beserta file cover |

Tipe media yang didukung: `anime`, `film`, `manga`, `drama`, `light_novel`.
Status rilis: `ongoing`, `completed`, `upcoming`.

### Kode Status HTTP
- `200 OK` / `201 Created`: Permintaan berhasil / resource dibuat.
- `401 Unauthorized`: Token tidak ada, tidak valid, kedaluwarsa, atau sudah di-logout → otomatis diarahkan ke `login.html`.
- `403 Forbidden`: Role tidak berhak mengakses resource (misal `user` membuka Creator Studio).
- `404 Not Found`: Resource tidak ditemukan.
- `409 Conflict`: Item sudah ada di koleksi.
- `422 Unprocessable Entity`: Validasi gagal (error ditampilkan per field).

---

## Postman Collection

Koleksi Postman siap impor tersedia langsung di proyek ini:
- [`postman/FlipPlay2_Modul6.postman_collection.json`](./postman/FlipPlay2_Modul6.postman_collection.json)

Salinan koleksi Modul 4, 5, dan 6 juga tersedia di [`../flipplay2/postman/`](../flipplay2/postman).

### Cara Menggunakan
1. Buka Postman → **Import** → pilih `postman/FlipPlay2_Modul6.postman_collection.json`.
2. Pastikan variable `base_url` bernilai `http://127.0.0.1:8000/api`.
3. Jalankan request **Login Creator** atau **Login User** untuk menyimpan token JWT otomatis ke variable koleksi.
4. Uji endpoint publik, koleksi, upload `FormData`, RBAC (`403`), dan skenario `401` setelah logout.
