# FlipPlay2 — Cinema & Personal Media Archive

> Platform katalog hiburan digital dan pelacak progres pribadi terpadu untuk **5 format media**: **Film**, **Anime**, **Manga**, **Drama**, dan **Light Novel** — dibangun sebagai monorepo fullstack dengan **Laravel 12 REST API** (JWT Auth, RBAC, File Upload, Rate Limiting) dan **Vanilla JavaScript (ES6+ Modules) + Tailwind CSS v4**.

[![Laravel](https://img.shields.io/badge/Backend-Laravel%2012-FF2D20?style=flat-square&logo=laravel&logoColor=white)](https://laravel.com/)
[![PHP](https://img.shields.io/badge/PHP-%5E8.2-777BB4?style=flat-square&logo=php&logoColor=white)](https://www.php.net/)
[![Tailwind CSS](https://img.shields.io/badge/Frontend-Tailwind%20CSS%20v4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![JWT](https://img.shields.io/badge/Auth-JWT%20(RBAC)-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208%2B-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)

---

## Daftar Isi

1. [Deskripsi Proyek](#1-deskripsi-proyek)
2. [Evolusi & Cakupan Pengembangan](#2-evolusi--cakupan-pengembangan)
3. [Arsitektur Sistem](#3-arsitektur-sistem)
4. [Teknologi & Dependensi](#4-teknologi--dependensi)
5. [Struktur Direktori](#5-struktur-direktori)
6. [Prasyarat Sistem](#6-prasyarat-sistem)
7. [Instalasi, Konfigurasi & Cara Menjalankan](#7-instalasi-konfigurasi--cara-menjalankan)
   - [7.1 Clone Repository](#71-clone-repository)
   - [7.2 Setup Backend (`flipplay2/`)](#72-setup-backend-flipplay2)
   - [7.3 Penjelasan Variabel `.env` Backend](#73-penjelasan-variabel-env-backend)
   - [7.4 Setup Frontend (`flipplay2-frontend/`)](#74-setup-frontend-flipplay2-frontend)
   - [7.5 Konfigurasi Base URL API & CORS](#75-konfigurasi-base-url-api--cors)
   - [7.6 Akun Demo Hasil Seeder](#76-akun-demo-hasil-seeder)
8. [Daftar Fitur & Panduan Cara Penggunaan](#8-daftar-fitur--panduan-cara-penggunaan)
   - [8.1 Autentikasi JWT & Keamanan Sesi](#81-autentikasi-jwt--keamanan-sesi)
   - [8.2 Beranda Cinema (Billboard & Swimlanes)](#82-beranda-cinema-billboard--swimlanes)
   - [8.3 Mode Jelajahi, Multi-Filter & Command Palette](#83-mode-jelajahi-multi-filter--command-palette)
   - [8.4 Modal Detail 16:9 & Rekomendasi Serupa](#84-modal-detail-169--rekomendasi-serupa)
   - [8.5 Daftar Saya (Koleksi Pribadi) & Pelacak Progres](#85-daftar-saya-koleksi-pribadi--pelacak-progres)
   - [8.6 Creator Studio (RBAC Khusus Role `creator`)](#86-creator-studio-rbac-khusus-role-creator)
   - [8.7 Tema Dual Mode, Aksesibilitas & Responsivitas](#87-tema-dual-mode-aksesibilitas--responsivitas)
   - [8.8 Pintasan Keyboard (Keyboard Shortcuts)](#88-pintasan-keyboard-keyboard-shortcuts)
9. [Referensi Ringkas REST API](#9-referensi-ringkas-rest-api)
   - [9.1 Daftar Seluruh Endpoint (22 Endpoint)](#91-daftar-seluruh-endpoint-22-endpoint)
   - [9.2 Parameter Query Katalog (`GET /api/media`)](#92-parameter-query-katalog-get-apimedia)
   - [9.3 Contoh Request & Response](#93-contoh-request--response)
   - [9.4 Kode Status HTTP](#94-kode-status-http)
10. [Pengujian dengan Postman Collection](#10-pengujian-dengan-postman-collection)
11. [Skema Database & Indexing](#11-skema-database--indexing)
12. [Troubleshooting Umum](#12-troubleshooting-umum)
13. [Checklist Kesiapan Production Deploy](#13-checklist-kesiapan-production-deploy)

---

## 1. Deskripsi Proyek

**FlipPlay2** adalah aplikasi web fullstack bergaya *Cinema Editorial* yang berfungsi sebagai katalog hiburan digital sekaligus arsip pelacak pribadi untuk **5 format media**:

| Format | Kode API (`type`) | Satuan Progres |
| :--- | :--- | :--- |
| **Film** | `film` | Menit (`Mnt`, format jam/menit otomatis di UI) |
| **Anime** | `anime` | Episode (`Eps`) |
| **Manga** | `manga` | Chapter (`Ch`) |
| **Drama** | `drama` | Episode (`Eps`) |
| **Light Novel** | `light_novel` | Volume (`Vol`) |

Aplikasi ini dirancang dengan pemisahan peran (**Role-Based Access Control / RBAC**) yang jelas:
- **Tamu (Guest)**: Dapat menjelajahi beranda cinema, mencari/memfilter katalog, melihat detail & rekomendasi serupa, serta membuka deep-link media.
- **Pengguna (`user`)**: Mendapat seluruh akses tamu ditambah fitur **Daftar Saya** (koleksi pribadi yang tersinkron di MySQL) dan **Pelacak Progres Pribadi** (status, progres episode/chapter/volume/menit, skor pribadi 1–10, catatan, statistik, dan backup JSON).
- **Kurator (`creator`)**: Mendapat seluruh akses `user` ditambah akses penuh ke **Creator Studio** untuk mengelola katalog (CRUD), mengunggah/menghapus poster cover, dan memantau statistik agregat katalog.

---

## 2. Evolusi & Cakupan Pengembangan

Proyek ini dikembangkan secara bertahap dalam satu arsitektur yang **100% backward-compatible**:

1. **Modul 4 — Laravel 12 REST API Foundation**:
   - CRUD katalog `media`, migration & seeder awal, relasi Eloquent `belongsToMany` (`media_user`), validasi *Form Request*, transformasi *API Resource* dengan `whenLoaded`, dan aksi kustom koleksi pengguna.
2. **Modul 5 — Autentikasi JWT, RBAC & File Upload**:
   - Integrasi `php-open-source-saver/jwt-auth` (beserta `paragonie/sodium_compat_ext_sodium` untuk kompatibilitas PHP 8.2 tanpa edit `php.ini`).
   - Middleware `auth:api` dan custom middleware `CheckRole` (`role:creator`).
   - Endpoint khusus Creator Studio dengan upload poster cover ke disk `public` (`storage/app/public/covers`).
   - Konfigurasi CORS untuk akses lintas origin dari frontend.
3. **Modul 6 — Fullstack Frontend Integration**:
   - Frontend *decoupled* menggunakan HTML5 semantik, Tailwind CSS v4, dan Vanilla ES6+ Modules.
   - HTTP client terpusat `apiFetch` (`Authorization: Bearer`, `FormData`, penanganan `401` global).
   - Route guard Creator Studio berbasis `GET /api/auth/me`, dokumentasi `API.md`, dan Postman Collection lengkap.
4. **Penyempurnaan Keamanan, Performa, UX & Aksesibilitas**:
   - **Privasi PII**: `PublicUserResource` menyembunyikan field `email` pada endpoint publik (`GET /api/media` & `GET /api/media/{media}`).
   - **Keamanan Auth**: Rate limiting (`throttle`) pada `register`/`login`/`refresh`, `persistent_claims: ['role']`, *silent JWT auto-refresh* (`POST /api/auth/refresh`), dan `verifySession()` untuk mencegah *ghost login*.
   - **Ownership Check**: Creator hanya dapat mengedit/menghapus konten miliknya sendiri (`403` jika milik creator lain).
   - **Database & API**: Index kolom query pada tabel `media`, filter & sortir server-side (`status`, `genre`, `year`, `min_rating`, `sort`), endpoint statistik agregat `GET /api/creator/stats`, serta fitur hapus cover lama (`remove_cover=1`).
   - **URL Cover Dinamis**: `cover_url` otomatis mengikuti scheme, host, port, dan base path request aktif.
   - **UX & A11y**: Pagination & filter server-side di Creator Studio, anti race-condition request (`studioLoadSeq`) & double-click (`pendingCollectionToggles`), preservasi posisi scroll swimlane, sinkronisasi URL query state (`popstate`), `trapFocus` di semua modal/dialog, skip-link aksesibilitas, navigasi keyboard kartu (`Enter`/`Space`), dan quick dock yang ramah perangkat sentuh (`@media (hover: none)`).

---

## 3. Arsitektur Sistem

```mermaid
flowchart LR
    subgraph Client["Frontend (flipplay2-frontend)"]
        UI["HTML5 + Tailwind CSS v4"]
        JS["ES6 Modules (main.js, studio.js, mediaModal.js)"]
        API["apiFetch (js/api.js)<br/>Auto Bearer + Silent JWT Refresh"]
        LS["localStorage<br/>(token, role, theme, tracker)"]
    end

    subgraph Server["Backend (flipplay2 - Laravel 12)"]
        CORS["CORS Middleware"]
        THROTTLE["Rate Limiter (throttle)"]
        AUTH["auth:api (JWT Guard)"]
        RBAC["role:creator (CheckRole)"]
        CTRL["Controllers<br/>(Auth, Media, UserCollection)"]
        RES["API Resources<br/>(Media, User, PublicUser)"]
    end

    subgraph Storage["Penyimpanan"]
        DB[("MySQL Database<br/>(users, media, media_user)")]
        DISK["Public Disk<br/>(storage/app/public/covers)"]
    end

    UI --> JS --> API
    JS <--> LS
    API -->|"HTTP / JSON / FormData"| CORS
    CORS --> THROTTLE --> AUTH --> RBAC --> CTRL
    CTRL --> RES -->|"JSON Response"| API
    CTRL --> DB
    CTRL --> DISK
```

**Alur Autentikasi & Silent JWT Refresh:**
1. User login melalui `POST /api/auth/login` → server mengembalikan `token` JWT (berlaku default 60 menit) beserta `expires_in` dan data `user`.
2. Frontend menyimpan `token`, `userRole`, `userName`, dan `userEmail` di `localStorage`.
3. Setiap request lewat `apiFetch()` otomatis melampirkan `Authorization: Bearer <token>`.
4. Jika server mengembalikan `401` pada endpoint non-auth, `apiFetch()` otomatis memanggil `POST /api/auth/refresh` (single-flight agar tidak spam refresh) lalu mengulangi request asli 1 kali.
5. Jika refresh gagal (token kedaluwarsa melewati jendela refresh atau sudah di-blacklist lewat logout), sesi lokal dibersihkan dan pengguna diarahkan ke `login.html` dengan pesan peringatan.

---

## 4. Teknologi & Dependensi

### Backend (`flipplay2/`)
| Paket / Teknologi | Versi | Peran |
| :--- | :--- | :--- |
| **PHP** | `^8.2` | Runtime server |
| **Laravel Framework** | `^12.0` | Framework REST API, Eloquent ORM, Validation, Routing |
| **php-open-source-saver/jwt-auth** | `2.8` | Autentikasi JWT (attempt, refresh, blacklist/logout) |
| **paragonie/sodium_compat_ext_sodium** | `^1.0` | Kompatibilitas kriptografi PHP 8.2 tanpa modifikasi `php.ini` |
| **MySQL / MariaDB** | `8.0+` / `10.4+` | Basis data relasional |
| **PHPUnit** | `^11.5.3` | Pengujian otomatis (dev dependency) |

### Frontend (`flipplay2-frontend/`)
| Paket / Teknologi | Versi | Peran |
| :--- | :--- | :--- |
| **HTML5 Semantik** | Standar | Struktur halaman (`index`, `login`, `register`, `creator-studio`) |
| **Tailwind CSS** | `^4.1.0` | Sistem desain *Cinema Editorial* (Dark Obsidian & Light Paper) |
| **@tailwindcss/cli** | `^4.1.0` | Compiler `css/main.css` → `css/output.css` |
| **Vanilla JavaScript (ES6+)** | ES Modules | State management, Fetch API, DOM rendering, Motion, A11y |
| **Google Fonts** | Webfont | `Fraunces` (display), `Plus Jakarta Sans` (body), `JetBrains Mono` (meta/angka) |

---

## 5. Struktur Direktori

```text
FlipPlay/
├── .gitignore
├── README.md                                  # Dokumentasi utama monorepo (file ini)
│
├── flipplay2/                                 # BACKEND — Laravel 12 REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/
│   │   │   │   ├── AuthController.php         # register, login, refresh, me, logout
│   │   │   │   ├── MediaController.php        # index, studioIndex, studioStats, show, store, update, destroy
│   │   │   │   └── UserCollectionController.php # koleksi pribadi & kompatibilitas /users/{user}/collection
│   │   │   ├── Middleware/
│   │   │   │   └── CheckRole.php              # RBAC middleware (alias: 'role')
│   │   │   ├── Requests/
│   │   │   │   ├── RegisterRequest.php        # Validasi pendaftaran akun
│   │   │   │   ├── LoginRequest.php           # Validasi login
│   │   │   │   ├── StoreMediaRequest.php      # Validasi CRUD media, cover, remove_cover
│   │   │   │   └── CollectionRequest.php      # Validasi media_id koleksi
│   │   │   └── Resources/
│   │   │       ├── MediaResource.php          # Format media + cover_url dinamis
│   │   │       ├── UserResource.php           # Profil user terautentikasi
│   │   │       └── PublicUserResource.php     # Profil publik tanpa email (anti-PII leak)
│   │   └── Models/
│   │       ├── Media.php                      # Relasi creator/users + scopes search/filter/sort
│   │       └── User.php                       # Implements JWTSubject (role non-fillable)
│   ├── config/
│   │   ├── auth.php                           # Guard 'api' menggunakan driver 'jwt'
│   │   ├── cors.php                           # Whitelist origin frontend & paths api/*, storage/*
│   │   └── jwt.php                            # TTL, refresh_ttl, blacklist, persistent_claims ['role']
│   ├── database/
│   │   ├── migrations/
│   │   │   ├── 0001_01_01_000000_create_users_table.php
│   │   │   ├── 2026_12_22_000001_create_media_table.php
│   │   │   ├── 2026_12_22_000002_create_media_user_table.php
│   │   │   ├── 2026_12_22_000003_add_role_to_users_table.php
│   │   │   ├── 2026_12_22_000004_add_cover_and_creator_to_media_table.php
│   │   │   └── 2026_12_28_000001_add_indexes_to_media_table.php
│   │   └── seeders/
│   │       ├── DatabaseSeeder.php
│   │       ├── MediaSeeder.php                # 38 katalog awal (5 format media)
│   │       └── CreatorSeeder.php              # Akun demo creator & user + relasi awal
│   ├── postman/
│   │   ├── FlipPlay2_Modul4.postman_collection.json
│   │   ├── FlipPlay2_Modul5.postman_collection.json
│   │   └── FlipPlay2_Modul6.postman_collection.json
│   ├── routes/
│   │   └── api.php                            # Definisi route Public, auth:api, & role:creator
│   ├── .env.example
│   ├── API.md                                 # Dokumentasi teknis endpoint API
│   └── README.md                              # Dokumentasi ringkas backend
│
└── flipplay2-frontend/                        # FRONTEND — HTML5 + Tailwind v4 + ES Modules
    ├── css/
    │   ├── main.css                           # Design tokens, tema dark/light, animasi & a11y
    │   └── output.css                         # Hasil build Tailwind CSS v4
    ├── js/
    │   ├── config.js                          # Konfigurasi terpusat API_BASE_URL
    │   ├── api.js                             # apiFetch (Bearer, FormData, silent JWT refresh, 401)
    │   ├── auth.js                            # login, register, logout, verifySession, requireCreatorAccess
    │   ├── main.js                            # Beranda billboard/swimlanes, Jelajahi, Daftar Saya, URL sync
    │   ├── mediaModal.js                      # Modal detail 16:9, deep-link, tracker, readOnly preview
    │   ├── studio.js                          # Creator Studio (KPI, CRUD, upload/hapus cover, pagination)
    │   ├── tracker.js                         # Pelacak progres pribadi (localStorage per akun + JSON backup)
    │   ├── commandPalette.js                  # Quick search & action palette (Ctrl+K / ⌘K)
    │   ├── poster.js                          # Poster 2:3 + fallback tipografi SVG unik per kartu
    │   ├── motion.js                          # Scroll progress, sliding pills, tilt, stagger, count-up
    │   ├── theme.js                           # Pengaturan Dark/Light theme & sinkronisasi tombol
    │   ├── toast.js                           # Toast notification & dialog konfirmasi kustom
    │   ├── loginPage.js                       # Logika login.html (demo autofill & toggle password)
    │   ├── registerPage.js                    # Logika register.html (password strength meter)
    │   └── utils.js                           # escapeHTML, debounce, formatters, trapFocus, flash
    ├── postman/
    │   └── FlipPlay2_Modul6.postman_collection.json
    ├── index.html                             # Halaman utama (Beranda, Jelajahi, Daftar Saya)
    ├── login.html                             # Halaman masuk
    ├── register.html                          # Halaman pendaftaran akun baru
    ├── creator-studio.html                    # Dashboard kurator (khusus role creator)
    ├── package.json
    ├── .env.example
    └── README.md                              # Dokumentasi ringkas frontend
```

---

## 6. Prasyarat Sistem

Pastikan perangkat lokal sudah memiliki:
- **PHP `>= 8.2`** (ekstensi standar Laravel: `openssl`, `pdo_mysql`, `mbstring`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`, `gd`)
- **Composer `>= 2.x`**
- **MySQL `8.0+` atau MariaDB `10.4+`** (disarankan via [Laragon](https://laragon.org/) atau XAMPP)
- **Node.js `>= 18.x` & npm** (opsional bila ingin meng-compile ulang Tailwind CSS)
- **Git** & browser modern (Chrome, Edge, Firefox, Safari)
- **Postman** *(opsional, untuk pengujian API menggunakan koleksi siap impor)*

---

## 7. Instalasi, Konfigurasi & Cara Menjalankan

### 7.1 Clone Repository

```powershell
git clone https://github.com/Lanciuy/FlipPlay.git
cd FlipPlay
```

---

### 7.2 Setup Backend (`flipplay2/`)

1. Pastikan layanan **MySQL** sudah aktif (melalui Laragon/XAMPP), lalu buat database kosong bernama **`flipplay2`**:
   ```sql
   CREATE DATABASE flipplay2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Masuk ke folder backend dan install dependensi Composer:
   ```powershell
   cd flipplay2
   composer install
   ```

3. Salin file konfigurasi environment `.env.example` menjadi `.env`:
   ```powershell
   copy .env.example .env
   ```
   *(Di macOS/Linux gunakan `cp .env.example .env`.)*

4. Sesuaikan kredensial database (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) dan `FRONTEND_URL` di file `.env` (lihat penjelasan lengkap di bagian [7.3](#73-penjelasan-variabel-env-backend)).

5. Generate `APP_KEY` dan `JWT_SECRET`:
   ```powershell
   php artisan key:generate
   php artisan jwt:secret
   ```

6. Jalankan migrasi tabel (termasuk index performa) sekaligus seeder data awal:
   ```powershell
   php artisan migrate --seed
   ```
   Perintah ini akan membuat:
   - Tabel `users`, `media`, `media_user`, serta tabel sistem Laravel (`cache`, `jobs`).
   - **38 entri katalog awal** (11 Anime, 11 Manga, 6 Film, 5 Drama, 5 Light Novel).
   - **2 akun demo** (`creator@flipplay2.test` dan `user@flipplay2.test`).

7. Buat symbolic link agar file cover di `storage/app/public/` bisa diakses lewat URL publik `/storage/...`:
   ```powershell
   php artisan storage:link
   ```

8. Jalankan server API Laravel:
   ```powershell
   php artisan serve
   ```
   Server backend aktif di **`http://127.0.0.1:8000`** dengan base endpoint API **`http://127.0.0.1:8000/api`**.

---

### 7.3 Penjelasan Variabel `.env` Backend

| Variabel | Nilai Default (`.env.example`) | Keterangan |
| :--- | :--- | :--- |
| `APP_NAME` | `"FlipPlay2 API"` | Nama aplikasi |
| `APP_ENV` | `local` | Environment (`local` saat development, `production` saat deploy) |
| `APP_KEY` | *(auto)* | Kunci enkripsi Laravel (`php artisan key:generate`) |
| `APP_DEBUG` | `true` | Tampilkan detail error (wajib `false` di production) |
| `APP_URL` | `http://127.0.0.1:8000` | URL dasar backend Laravel |
| `FRONTEND_URL` | `http://127.0.0.1:5500` | Origin frontend yang otomatis diizinkan di `config/cors.php` |
| `DB_CONNECTION` | `mysql` | Driver database |
| `DB_HOST` | `127.0.0.1` | Host server MySQL |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_DATABASE` | `flipplay2` | Nama database FlipPlay2 |
| `DB_USERNAME` | `root` | Username MySQL lokal |
| `DB_PASSWORD` | *(kosong)* | Password MySQL lokal |
| `FILESYSTEM_DISK` | `public` | Disk penyimpanan upload cover media |
| `CACHE_STORE` | `file` | Penyimpanan cache & daftar blacklist JWT |
| `JWT_SECRET` | *(auto)* | Secret signing HS256 (`php artisan jwt:secret`) |
| `JWT_BLACKLIST_ENABLED` | `true` | Mengaktifkan blacklist token saat logout/refresh |
| `JWT_TTL` | `60` *(opsional)* | Masa berlaku token JWT dalam menit (default 60 menit) |
| `JWT_REFRESH_TTL` | `20160` *(opsional)* | Jendela refresh token dalam menit (default 14 hari) |

> **Catatan tentang gambar cover:** Folder `flipplay2/storage/app/public/covers/` diabaikan oleh `.gitignore` bawaan Laravel. Saat instalasi baru, media hasil seeder tetap tampil rapi menggunakan **poster tipografi SVG otomatis** yang unik per judul dan format media. Kamu bisa mengunggah gambar cover baru langsung dari **Creator Studio**.

---

### 7.4 Setup Frontend (`flipplay2-frontend/`)

1. Buka terminal baru (biarkan server Laravel tetap berjalan), lalu masuk ke folder frontend:
   ```powershell
   cd flipplay2-frontend
   ```

2. Install dependensi dan compile Tailwind CSS v4 *(file `css/output.css` sudah tersedia, namun langkah ini wajib jika kamu mengubah `css/main.css` atau class Tailwind)*:
   ```powershell
   npm install
   npm run build:css
   ```
   Untuk mode development dengan auto-rebuild CSS saat file berubah:
   ```powershell
   npm run watch:css
   ```

3. Jalankan frontend melalui HTTP server lokal (pilih salah satu opsi):
   - **Opsi A — PHP Built-in Server (Direkomendasikan, port `5173`)**:
     ```powershell
     php -S 127.0.0.1:5173
     ```
     Lalu buka **`http://127.0.0.1:5173/index.html`**.
   - **Opsi B — VS Code Live Server (port `5500`)**:
     Klik kanan `index.html` → **Open with Live Server** → **`http://127.0.0.1:5500/index.html`**.
   - **Opsi C — Laragon Virtual Host**:
     Arahkan virtual host ke folder `flipplay2-frontend` dan buka **`http://flipplay2-frontend.test`**.

> **Penting:** Jangan membuka `index.html` langsung menggunakan protokol `file:///` (double-click file) karena browser akan memblokir ES Modules (`<script type="module">`) akibat kebijakan CORS.

---

### 7.5 Konfigurasi Base URL API & CORS

- **Di Frontend** (`flipplay2-frontend/js/config.js`):
  ```js
  export const API_BASE_URL =
    window.FLIPPLAY2_API_BASE_URL || "http://127.0.0.1:8000/api";
  ```
  Jika backend dijalankan di host/port lain (atau saat deploy ke Railway/VPS), cukup ubah nilai default di `js/config.js` atau definisikan `window.FLIPPLAY2_API_BASE_URL` sebelum `<script type="module">` dimuat.

- **Di Backend** (`flipplay2/config/cors.php`):
  Origin yang sudah diizinkan secara default:
  - Nilai `FRONTEND_URL` di `.env`
  - `http://flipplay2-frontend.test`
  - `http://localhost` & `http://127.0.0.1`
  - Port `5500`, `5173`, `3000`, `8080` (`localhost` maupun `127.0.0.1`)

  Jika frontend berjalan di domain/port lain, tambahkan ke `FRONTEND_URL` di `.env` backend lalu jalankan `php artisan config:clear`.

---

### 7.6 Akun Demo Hasil Seeder

| Role | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Creator** | `creator@flipplay2.test` | `password123` | Akses penuh: Katalog, Daftar Saya, Pelacak Pribadi, dan **Creator Studio** (CRUD + Upload/Hapus Cover + Statistik) |
| **User** | `user@flipplay2.test` | `password123` | Katalog publik, Daftar Saya, dan Pelacak Pribadi *(akses ke Creator Studio otomatis ditolak `403`)* |

> Seluruh pendaftaran akun baru melalui `POST /api/auth/register` **selalu** mendapatkan role default **`user`**. Kolom `role` sengaja tidak dimasukkan ke `$fillable` model `User` dan tidak dibaca dari request guna mencegah *privilege escalation*.

---

## 8. Daftar Fitur & Panduan Cara Penggunaan

### 8.1 Autentikasi JWT & Keamanan Sesi
- **Registrasi Akun Baru** (`register.html`)
  - Dilengkapi validasi inline (`422`), toggle tampil/sembunyi password, dan indikator kekuatan password (*Lemah / Cukup baik / Kuat*).
  - **Cara pakai**: Klik **Daftar** di pojok kanan atas → isi *Nama Lengkap*, *Email*, dan *Password* (minimal 6 karakter) → klik **Buat Akun** → kamu akan diarahkan ke `login.html` dengan notifikasi sukses.
- **Login & Autofill Akun Demo** (`login.html`)
  - Mendukung login standar maupun tombol 1-klik **Role Creator** / **Role User** untuk demo cepat.
  - **Cara pakai**: Klik **Masuk** → isi email & password (atau klik kartu **Isi Akun Creator** / **Isi Akun User**) → klik **Masuk**. Akun `creator` langsung diarahkan ke `creator-studio.html`, sedangkan akun `user` diarahkan ke `index.html`.
- **Silent JWT Auto-Refresh & Anti Ghost Login** (`js/api.js`, `js/auth.js`)
  - Saat token JWT kedaluwarsa, `apiFetch()` otomatis mencoba memperbarui token lewat `POST /api/auth/refresh` tanpa memutus aktivitas pengguna.
  - Saat membuka `index.html`, `verifySession()` memvalidasi sesi ke `/api/auth/me` sehingga token yang sudah invalid/di-blacklist langsung dibersihkan dari navbar.
- **Logout & Token Blacklist**
  - **Cara pakai**: Klik tombol **Keluar** di navbar desktop (atau di dalam menu drawer mobile). Backend akan mem-blacklist token aktif via `POST /api/auth/logout`, kemudian `localStorage` auth dibersihkan dan diarahkan ke `login.html`.
- **Rate Limiting & Proteksi PII**
  - Endpoint auth dibatasi dengan `throttle` (`register`: 10/mnt, `login`: 15/mnt, `refresh`: 30/mnt) untuk mencegah brute-force.
  - Endpoint publik `GET /api/media` dan `GET /api/media/{media}` tidak mengekspos `email` creator/kolektor (`PublicUserResource`).

---

### 8.2 Beranda Cinema (Billboard & Swimlanes)
- **Full-Bleed Billboard Hero**
  - Menampilkan 5 judul unggulan lintas format media dengan efek *Ken Burns* zoom halus, filmstrip selector di bagian bawah, *auto-advance* tiap 8 detik (berhenti otomatis saat cursor di atas hero atau modal terbuka), serta dukungan swipe kiri/kanan di mobile.
  - **Cara pakai**: Klik thumbnail pada filmstrip bawah untuk berpindah sorotan, klik **Lihat Detail** untuk membuka modal, **Daftar Saya** untuk menyimpan ke koleksi, atau **Acak** (shortcut **`R`**) untuk memilih judul secara acak.
- **Swimlanes Horizontal**
  - Tersedia rail **Lanjutkan Progresmu** *(muncul saat login & ada item aktif)*, **Baru Ditambahkan** *(menampilkan konten terbaru dari Creator Studio)*, **Top 10 di FlipPlay2 Hari Ini** *(dengan angka stroke besar)*, serta 5 rail kategori: **Film & Sinema**, **Anime Pilihan**, **Manga Terpopuler**, **Drama & Series**, dan **Light Novel Kurasi**.
  - Posisi scroll horizontal tiap rail **tetap terjaga** saat kamu menambah/menghapus koleksi atau menekan tombol `+1` progres.
  - **Cara pakai**: Hover di desktop untuk memunculkan tombol panah kiri/kanan atau swipe horizontal di mobile; klik **Lihat Semua** di kanan judul rail untuk langsung masuk ke mode Jelajahi terfilter kategori tersebut.

---

### 8.3 Mode Jelajahi, Multi-Filter & Command Palette
- **Filter Multi-Facet & Sortir** (`index.html?mode=explore`)
  - Kombinasi filter: **5 Tipe Media** (plus *Semua*), **Status Rilis** (*Ongoing / Completed / Upcoming*), **Genre Chips** dinamis (maks. 14 genre terpopuler), **Search bar** (judul, genre, sinopsis, tahun 4 digit), dan **5 Mode Sortir** (*Terbaru, Rating Tertinggi, Terpopuler, Tahun Terbaru, Judul A–Z*).
  - **Cara pakai**: Klik tab **Jelajahi** di navbar → pilih pill tipe/genre/status atau ketik di kolom pencarian (atau gunakan ikon kaca pembesar di navbar untuk pencarian cepat yang melebar otomatis). Klik **Reset filter** untuk mengembalikan semua filter.
- **Grid View vs List View**
  - **Cara pakai**: Gunakan tombol ikon Grid/List di sisi kanan filter bar. Pilihan tampilan otomatis tersimpan di `localStorage` dan bertahan setelah refresh.
- **URL Query State Sync**
  - Semua state mode, tipe, genre, status, sortir, pencarian, dan halaman disinkronkan otomatis ke URL (contoh: `index.html?mode=explore&type=anime&genre=Action&sort=rating_desc&page=1`).
  - **Cara pakai**: Salin URL dari address bar untuk membagikan hasil filter yang sama persis, atau gunakan tombol **Back / Forward** browser untuk berpindah riwayat filter.
- **Command Palette (`Ctrl+K` / `⌘K`)** (`js/commandPalette.js`)
  - Pencarian super cepat ke seluruh katalog beserta aksi instan (*Pilihan Acak*, *Jelajahi Semua Katalog*, *Buka Koleksi Saya*, *Buka Creator Studio* khusus creator, dan *Ganti Tema*).
  - **Cara pakai**: Tekan **`Ctrl+K`** (Windows/Linux) atau **`⌘K`** (macOS), atau klik tombol `⌘K` di navbar → ketik kata kunci → navigasi dengan `↑`/`↓` → tekan `Enter` untuk memilih → tekan `Esc` untuk menutup.

---

### 8.4 Modal Detail 16:9 & Rekomendasi Serupa
- Menampilkan hero backdrop 16:9, poster 2:3 dengan efek tilt magnetik halus, skor rating + bar visual, tahun, jumlah episode/chapter/volume atau durasi jam/menit, status rilis, sinopsis lengkap, genre interaktif, nama kurator, tanggal ditambahkan, dan avatar stack kolektor.
- **Rekomendasi Serupa ("Serupa dengan Ini")**: Menampilkan hingga 4 judul terkait yang dihitung berdasarkan kecocokan genre, format tipe, dan rating.
- **Cara pakai**:
  - Klik (atau fokus lalu tekan `Enter`/`Space`) kartu media mana pun.
  - Klik salah satu **Genre Pill** di dalam modal untuk langsung memfilter katalog berdasarkan genre tersebut.
  - Klik **Salin Tautan** untuk menyalin URL *deep-link* (`index.html?media=<id>`) yang langsung membuka judul tersebut ketika dibuka di tab baru.

---

### 8.5 Daftar Saya (Koleksi Pribadi) & Pelacak Progres
- **Simpan & Kelola Koleksi (Tersinkron ke MySQL)**
  - **Cara pakai**: Setelah login, klik tombol **`+`** / **Daftar Saya** pada billboard, kartu swimlane, grid/list explorer, atau modal detail. Duplikasi otomatis dicegah server (`409 Conflict`), dan double-click dicegah di frontend (`pendingCollectionToggles`).
- **Ringkasan Statistik & Distribusi Format**
  - Menampilkan KPI animasi *count-up*: **Total Judul**, **Selesai**, **Progres Tercatat**, **Rata-rata Skor** (plus rata-rata skor pribadi), dan **progress bar distribusi 5 format media**.
- **Rail Lanjutkan Progresmu & Quick Increment**
  - **Cara pakai**: Buka tab **Daftar Saya** (atau lihat rail teratas di Beranda) → klik tombol **`+1`** (untuk anime/manga/drama/light novel) atau **`+15`** menit (untuk film). Saat progres mencapai total episode/chapter/volume/durasi, status otomatis berubah menjadi **Selesai** dengan toast ucapan selamat.
- **Pelacak Progres Detail (di Modal Detail)**
  - Mengatur **Status Pribadi** (*Sedang Diikuti, Selesai, Rencana, Ditunda*), **input angka progres** langsung, **Skor Pribadi 1–10**, dan **Catatan Pribadi** dengan *autosave* (disimpan di `localStorage` per email akun).
- **Ekspor & Impor Backup JSON**
  - **Cara pakai**: Pada panel **Ringkasan Daftar Saya**, klik **Ekspor JSON** untuk mengunduh file cadangan `flipplay2-tracker-YYYY-MM-DD.json`. Untuk memulihkan di perangkat lain, klik **Impor JSON** dan pilih file backup tersebut.

---

### 8.6 Creator Studio (RBAC Khusus Role `creator`)
Akses halaman **`creator-studio.html`** melalui tombol emas **Creator Studio** di navbar (hanya tampil setelah login sebagai `creator`).

- **Route Guard Otomatis**:
  - Jika belum login atau login sebagai `user`, halaman otomatis memverifikasi `GET /api/auth/me`, menolak akses (`403`), dan mengalihkan ke `login.html` dengan pesan yang jelas.
- **KPI Dashboard Real-Time**:
  - Mengambil data agregat seluruh katalog dari `GET /api/creator/stats`: **Total Konten**, **Rata-rata Skor**, **Total Kolektor**, dan **Cover Terunggah**.
- **Tambah Konten Baru & Upload Cover Drag-and-Drop**:
  - **Cara pakai**:
    1. Seret & jatuhkan file gambar (`JPG`, `PNG`, atau `WEBP`, maks **5 MB**) ke area poster 2:3 — atau klik untuk memilih file dari komputer. Preview langsung muncul beserta ukuran file.
    2. Isi **Judul Media** (unik), **Tipe Media**, **Genre** (bisa klik chip cepat `+ Action`, `+ Fantasy`, dll.), **Rating (0–10)**, **Status Rilis**, **Tahun Rilis**, **Episode/Chapter/Vol/Menit**, dan **Sinopsis** (counter maks. 5000 karakter).
    3. Klik **Simpan Konten**. Jika ada input tidak valid (`422`), pesan error langsung muncul di bawah kolom terkait dan halaman otomatis scroll ke error pertama.
- **Edit Konten & Hapus Cover Lama**:
  - **Cara pakai**: Klik tombol **Edit** pada baris tabel → ubah data yang diinginkan → klik **Simpan Perubahan** (dikirim via `POST` + `_method=PATCH` agar mendukung multipart file upload di Laravel).
  - Untuk menghapus poster cover lama tanpa mengunggah gambar baru (kembali ke poster tipografi otomatis), klik tombol **Hapus** di bawah preview cover → simpan perubahan (frontend otomatis mengirim `remove_cover=1`).
  - Jika ada perubahan belum disimpan lalu kamu mencoba menutup tab/refresh, browser menampilkan peringatan *unsaved changes* (`beforeunload`).
- **Pencarian, Filter & Pagination Server-Side**:
  - Tabel dilengkapi kotak pencarian, filter **Tipe**, filter **Status**, dan navigasi halaman (`per_page=15`) yang diproses langsung oleh server (`GET /api/creator/media?...`) lengkap dengan proteksi *race condition* agar hasil filter selalu akurat.
- **Preview Read-Only & Hapus Permanen**:
  - Klik **Preview** untuk melihat tampilan modal detail persis seperti di katalog publik (tanpa mengotori URL Creator Studio).
  - Klik **Hapus** untuk menghapus konten beserta file cover fisiknya di disk `public` setelah konfirmasi melalui dialog kustom. *(Backend menolak `403` jika creator mencoba mengubah/menghapus konten milik creator lain.)*

---

### 8.7 Tema Dual Mode, Aksesibilitas & Responsivitas
- **Dual Theme**: Beralih instan antara **Dark Mode** (*Obsidian Cinema Editorial*) dan **Light Mode** (*Warm Print Paper*) lewat ikon Matahari/Bulan di navbar atau lewat Command Palette. Skrip inisialisasi inline di `<head>` mencegah *flash* warna (FOUC) saat refresh.
- **Aksesibilitas (a11y)**:
  - Skip-link **`Lewati ke konten utama`** untuk pengguna keyboard/screen reader.
  - `trapFocus()` pada **Modal Detail**, **Command Palette**, dan **Dialog Konfirmasi** sehingga fokus `Tab`/`Shift+Tab` tidak bocor keluar overlay.
  - Semua kartu media dapat difokuskan (`tabindex="0"`) dan dibuka dengan `Enter` atau `Space`.
  - Menghormati preferensi sistem `prefers-reduced-motion`.
- **Responsif Mobile & Touch**:
  - Navigation drawer untuk layar kecil, swipe gesture pada Billboard Hero, dan quick dock kartu yang tetap muncul pada perangkat layar sentuh (`@media (hover: none)`).

---

### 8.8 Pintasan Keyboard (Keyboard Shortcuts)

| Pintasan | Aksi |
| :--- | :--- |
| **`Ctrl+K`** / **`⌘K`** | Membuka / menutup Command Palette (pencarian & aksi cepat) |
| **`R`** | Memilih satu judul secara acak (*Surprise Me*) |
| **`↑` / `↓`** | Navigasi item di dalam Command Palette |
| **`Enter` / `Space`** | Membuka kartu media yang sedang difokuskan / memilih perintah |
| **`Esc`** | Menutup Modal Detail, Command Palette, Dialog Konfirmasi, atau search navbar |
| **`Tab` / `Shift+Tab`** | Navigasi fokus (terkunci rapi di dalam modal aktif) |

---

## 9. Referensi Ringkas REST API

> Dokumentasi lengkap dengan seluruh contoh payload tersedia di [`flipplay2/API.md`](./flipplay2/API.md).

Base URL lokal: **`http://127.0.0.1:8000/api`**

Seluruh endpoint terlindungi mewajibkan header:
```http
Authorization: Bearer <JWT_TOKEN>
Accept: application/json
```

### 9.1 Daftar Seluruh Endpoint (22 Endpoint)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/auth/register` | Tidak | Public | Daftar akun baru (role selalu `user`, throttle `10/mnt`) |
| `POST` | `/api/auth/login` | Tidak | Public | Login JWT + `expires_in` + `user` (throttle `15/mnt`) |
| `POST` | `/api/auth/refresh` | Token Lama | Public | Refresh token JWT yang masih dalam jendela refresh (throttle `30/mnt`) |
| `GET` | `/api/auth/me` | Bearer | `user`, `creator` | Profil pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Bearer | `user`, `creator` | Logout & blacklist token JWT aktif |
| `GET` | `/api/media` | Tidak | Public | Katalog publik (pagination, search, filter & sortir server-side) |
| `GET` | `/api/media/{media}` | Tidak | Public | Detail media (`creator` & `users` tanpa `email`, `cover_url` dinamis) |
| `POST` | `/api/media` | Bearer | `creator` | Tambah media baru (mendukung `multipart/form-data` `cover`) |
| `PUT/PATCH` | `/api/media/{media}` | Bearer | `creator` *(pemilik)* | Perbarui media (mendukung `POST` + `_method=PATCH` & `remove_cover=1`) |
| `DELETE` | `/api/media/{media}` | Bearer | `creator` *(pemilik)* | Hapus media & file cover di disk `public` |
| `GET` | `/api/collection` | Bearer | `user`, `creator` | Ambil daftar koleksi milik pengguna aktif |
| `POST` | `/api/collection` | Bearer | `user`, `creator` | Tambah media ke koleksi (`409` jika duplikat) |
| `DELETE` | `/api/collection/{media}` | Bearer | `user`, `creator` | Hapus media dari koleksi (`404` jika tidak ada) |
| `GET` | `/api/users/{user}/collection` | Bearer | Pemilik / `creator` | Koleksi user tertentu (kompatibilitas Modul 4) |
| `POST` | `/api/users/{user}/collection` | Bearer | Pemilik / `creator` | Tambah koleksi user tertentu (kompatibilitas Modul 4) |
| `DELETE` | `/api/users/{user}/collection/{media}` | Bearer | Pemilik / `creator` | Hapus koleksi user tertentu (kompatibilitas Modul 4) |
| `GET` | `/api/creator/stats` | Bearer | `creator` | KPI agregat katalog (total, avg rating, total kolektor, cover, per tipe) |
| `GET` | `/api/creator/media` | Bearer | `creator` | Daftar media Creator Studio (filter, sortir & pagination server-side) |
| `POST` | `/api/creator/media` | Bearer | `creator` | Tambah konten di Creator Studio (`FormData` + `cover` opsional) |
| `GET` | `/api/creator/media/{media}` | Bearer | `creator` | Detail konten di Creator Studio |
| `PUT/PATCH` | `/api/creator/media/{media}` | Bearer | `creator` *(pemilik)* | Update konten (`POST` + `_method=PATCH`, dukung `cover` & `remove_cover=1`) |
| `DELETE` | `/api/creator/media/{media}` | Bearer | `creator` *(pemilik)* | Hapus konten dari Creator Studio beserta file cover |

### 9.2 Parameter Query Katalog (`GET /api/media` & `GET /api/creator/media`)

| Parameter | Contoh | Keterangan |
| :--- | :--- | :--- |
| `search` | `?search=frieren` | Cari berdasarkan judul, genre, sinopsis, atau tahun 4 digit (`?search=2024`) |
| `type` | `?type=film` | `anime`, `film`, `manga`, `drama`, `light_novel`, atau `all` |
| `status` | `?status=ongoing` | `ongoing`, `completed`, `upcoming`, atau `all` |
| `genre` | `?genre=Fantasy` | Filter substring genre |
| `year` | `?year=2024` | Filter tahun rilis eksak |
| `min_rating` | `?min_rating=8.5` | Filter rating minimum |
| `sort` | `?sort=rating_desc` | `latest` *(default)*, `rating_desc`, `popular`, `year_desc`, `title_asc` |
| `page` | `?page=1` | Nomor halaman pagination |
| `per_page` | `?per_page=15` | Jumlah item per halaman (1–50; default `8` publik, `20` studio) |

### 9.3 Contoh Request & Response

**Login (`POST /api/auth/login`)**
```json
{
  "email": "creator@flipplay2.test",
  "password": "password123"
}
```
Response (`200 OK`):
```json
{
  "message": "Login successfully",
  "user": {
    "id": 1,
    "name": "FlipPlay2 Creator",
    "email": "creator@flipplay2.test",
    "role": "creator",
    "created_at": "2026-12-22T09:00:00.000000Z"
  },
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "expires_in": 3600
}
```

**Statistik Studio (`GET /api/creator/stats`)**
```json
{
  "data": {
    "total": 38,
    "avg_rating": 8.5,
    "total_collectors": 12,
    "with_cover": 0,
    "by_type": {
      "anime": 11,
      "film": 6,
      "manga": 11,
      "drama": 5,
      "light_novel": 5
    }
  }
}
```

### 9.4 Kode Status HTTP

| Status | Arti |
| :---: | :--- |
| `200 OK` | Permintaan berhasil (GET, PATCH, DELETE, Login, Refresh, Logout) |
| `201 Created` | Resource baru berhasil dibuat (Register, Create Media, Tambah Koleksi) |
| `401 Unauthorized` | Token tidak ada, tidak valid, kedaluwarsa, atau sudah di-logout |
| `403 Forbidden` | Role tidak berhak atau bukan pemilik media yang diedit/dihapus |
| `404 Not Found` | Resource atau ID tidak ditemukan |
| `409 Conflict` | Media sudah ada di koleksi pengguna |
| `422 Unprocessable Entity` | Validasi input gagal (mengembalikan pesan error per field) |
| `429 Too Many Requests` | Melebihi batas rate limit pada endpoint autentikasi |

---

## 10. Pengujian dengan Postman Collection

Tersedia 3 koleksi Postman siap impor di folder [`flipplay2/postman/`](./flipplay2/postman):
- `FlipPlay2_Modul4.postman_collection.json` — CRUD Media, Eloquent Relationship, Validasi & Koleksi
- `FlipPlay2_Modul5.postman_collection.json` — JWT Auth, RBAC, Creator Studio & File Upload
- `FlipPlay2_Modul6.postman_collection.json` — Koleksi lengkap final (juga disalin di `flipplay2-frontend/postman/`)

**Cara Menggunakan:**
1. Buka **Postman** → klik **Import** → pilih `flipplay2/postman/FlipPlay2_Modul6.postman_collection.json`.
2. Pastikan variable `base_url` bernilai `http://127.0.0.1:8000/api`.
3. Jalankan **POST Login User** / **POST Login Creator** → salin token JWT ke variable `user_token` / `creator_token`.
4. Uji skenario happy path maupun error path: `401` (tanpa token / setelah logout), `403` (user membuka Creator Studio), `409` (duplikat koleksi), dan `422` (validasi media gagal).

---

## 11. Skema Database & Indexing

| Tabel | Kolom Utama | Index & Constraint |
| :--- | :--- | :--- |
| **`users`** | `id`, `name`, `email`, `password`, `role` *(default: `'user'`)*, timestamps | `email` (`UNIQUE`) |
| **`media`** | `id`, `title`, `type`, `genre`, `synopsis`, `rating`, `release_year`, `episodes_or_chapters`, `status`, `cover_path`, `creator_id` *(FK → `users.id`, nullable, `nullOnDelete`)*, timestamps | `title` (`UNIQUE`), index pada `type`, `status`, `rating`, `release_year`, `created_at`, dan composite `['type', 'status']` |
| **`media_user`** | `id`, `media_id` *(FK → `media.id`, `cascadeOnDelete`)*, `user_id` *(FK → `users.id`, `cascadeOnDelete`)*, timestamps | `UNIQUE (media_id, user_id)` |

---

## 12. Troubleshooting Umum

| Gejala / Error | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Frontend gagal `import` modul / error CORS `file://` | File HTML dibuka langsung tanpa HTTP server | Jalankan via `php -S 127.0.0.1:5173`, Live Server, atau Laragon |
| Error **CORS policy blocked** saat fetch API | Origin frontend belum masuk whitelist backend | Pastikan `FRONTEND_URL` di `flipplay2/.env` sesuai origin frontend, lalu jalankan `php artisan config:clear` |
| Gambar cover tidak muncul (`404`) | Symlink storage belum dibuat | Jalankan `php artisan storage:link` di dalam folder `flipplay2/` |
| Login/Auth mengembalikan `500` JWT Secret | `JWT_SECRET` di `.env` belum di-generate | Jalankan `php artisan jwt:secret` lalu `php artisan config:clear` |
| Error `Class ... sodium` di PHP 8.2 | Paket compat belum terinstall | Jalankan `composer install` di dalam folder `flipplay2/` |
| Muncul pesan sesi berakhir (`401`) terus-menerus | Token di-blacklist saat logout atau kedaluwarsa | Login kembali melalui `login.html` |
| Perubahan class Tailwind tidak tampil | `css/output.css` belum di-compile ulang | Jalankan `npm run build:css` di folder `flipplay2-frontend/` |

---

## 13. Checklist Kesiapan Production Deploy

- [ ] Set `APP_ENV=production` dan `APP_DEBUG=false` di backend.
- [ ] Generate ulang `APP_KEY` dan `JWT_SECRET` khusus lingkungan production.
- [ ] Atur kredensial database production lalu jalankan `php artisan migrate --force`.
- [ ] Pasang persistent volume pada `storage/app/public` dan jalankan `php artisan storage:link`.
- [ ] Set `FRONTEND_URL` di backend sesuai domain production frontend (mis. Vercel / Netlify).
- [ ] Perbarui `API_BASE_URL` di `flipplay2-frontend/js/config.js` (atau `window.FLIPPLAY2_API_BASE_URL`) ke URL HTTPS backend production (mis. Railway / VPS).
- [ ] Pastikan file `.env` tidak pernah di-commit ke Git (sudah dilindungi `.gitignore`).
- [ ] Nonaktifkan atau ganti password akun demo seeder pada database production.

---

<p align="center">
  Dikembangkan sebagai proyek fullstack <strong>FlipPlay2</strong> &mdash; Laravel 12 REST API &amp; Vanilla JS / Tailwind CSS v4.
</p>
