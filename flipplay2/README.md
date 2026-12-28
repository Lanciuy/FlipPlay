# FlipPlay2 — REST API & Fullstack Integration (Modul 4, 5 & 6)

Aplikasi **FlipPlay2** adalah platform hiburan digital terpadu (Film, Anime, Drama, Manga, Light Novel) yang dikembangkan secara bertahap dari Modul 4 hingga Modul 6:
- **Modul 4 (`modul-4-demo`)**: Laravel 12 REST API (CRUD Media, Migration, Eloquent Relationship `belongsToMany`, Form Request Validation, API Resource `whenLoaded`, Custom Action Koleksi).
- **Modul 5 (`modul-5-demo`)**: Autentikasi JWT (`php-open-source-saver/jwt-auth`), Middleware `auth:api` & RBAC (`CheckRole`: `user` vs `creator`), Creator Studio, File Upload ke disk `public`, dan konfigurasi CORS.
- **Modul 6 (`modul-6-demo`)**: Integrasi Frontend Vanilla JS + Tailwind CSS v4 (`../flipplay2-frontend`), fungsi terpusat `apiFetch` (dengan silent JWT refresh), Route Guard Creator Studio, Dokumentasi lengkap, dan Postman Collection.

> Lihat panduan lengkap monorepo (instalasi, seluruh fitur + cara penggunaan, referensi 22 endpoint API, dan troubleshooting) di [`../README.md`](../README.md).

## Teknologi yang Digunakan
- **Backend**: Laravel 12, PHP 8.2, MySQL (`flipplay2`), `php-open-source-saver/jwt-auth` (dengan `paragonie/sodium_compat_ext_sodium` untuk kompatibilitas PHP 8.2 tanpa edit `php.ini`).
- **Frontend**: HTML5 Semantik, Tailwind CSS v4, Vanilla JavaScript (ES6+ Modules, Fetch API).
- **Pengujian & Dokumentasi**: Postman Collection, Markdown (`API.md`).

## Akun Demo (Hasil Seeder)

| Role | Email | Password | Hak Akses |
|---|---|---|---|
| **Creator** | `creator@flipplay2.test` | `password123` | Semua fitur + **Creator Studio** (CRUD & upload cover) |
| **User** | `user@flipplay2.test` | `password123` | Katalog publik + Koleksi pribadi (ditolak `403` ke Creator Studio) |

> Registrasi akun baru melalui `/api/auth/register` selalu mendapatkan role default **`user`** (field `role` dari request diabaikan).

## Struktur Folder

### Backend (`flipplay2/`)
```text
flipplay2/
├── app/
│   ├── Http/Controllers/      # AuthController, MediaController, UserCollectionController
│   ├── Http/Middleware/       # CheckRole (alias: 'role')
│   ├── Http/Requests/         # RegisterRequest, LoginRequest, StoreMediaRequest, CollectionRequest
│   └── Http/Resources/        # MediaResource, UserResource
├── app/Models/                # Media, User (JWTSubject)
├── config/                    # auth.php (guard api jwt), cors.php, jwt.php
├── database/
│   ├── migrations/            # users (+role), media (+cover_path, creator_id), media_user
│   └── seeders/               # MediaSeeder, CreatorSeeder, DatabaseSeeder
├── postman/                   # Postman Collection Modul 4, 5, dan 6
├── routes/api.php             # Pemisahan jelas Public / auth:api / role:creator
├── .env.example
├── API.md
└── README.md
```

### Frontend (`flipplay2-frontend/`)
```text
flipplay2-frontend/
├── css/                       # main.css -> output.css (Tailwind CSS v4)
├── js/
│   ├── config.js              # Base URL API terpusat
│   ├── api.js                 # apiFetch terpusat (auto Bearer, FormData, 401 handler)
│   ├── auth.js                # login, register, logout, renderNavigation, requireCreatorAccess
│   ├── utils.js               # escapeHTML, showFieldErrors, showBanner, flash message
│   ├── main.js                # Halaman katalog & koleksi
│   ├── loginPage.js           # Halaman login
│   ├── registerPage.js        # Halaman register
│   └── studio.js              # Halaman Creator Studio (CRUD + upload + _method=PATCH)
├── index.html
├── login.html
├── register.html
├── creator-studio.html
└── .env.example
```

## Cara Instalasi & Menjalankan Backend

1. Pastikan MySQL Laragon aktif dan buat database baru bernama **`flipplay2`**.
2. Masuk ke folder backend:
   ```powershell
   cd flipplay2
   ```
3. Install dependency & siapkan `.env` (jika belum ada):
   ```powershell
   composer install
   copy .env.example .env
   php artisan key:generate
   php artisan jwt:secret
   ```
4. Pastikan konfigurasi database di `.env` mengarah ke `DB_DATABASE=flipplay2`.
5. Jalankan migrasi, seeder, dan symbolic link storage:
   ```powershell
   php artisan migrate --seed
   php artisan storage:link
   ```
6. Jalankan server API:
   ```powershell
   php artisan serve
   ```
   API berjalan di `http://127.0.0.1:8000/api`.

## Cara Menjalankan Frontend (Modul 6)

1. Masuk ke folder frontend:
   ```powershell
   cd flipplay2-frontend
   ```
2. Install & compile Tailwind CSS (jika mengubah styling):
   ```powershell
   npm install
   npm run build:css
   ```
3. Buka `index.html` menggunakan **Live Server** (`http://127.0.0.1:5500`) atau melalui **Laragon** (`http://flipplay2-frontend.test`).
   > Jangan membuka file langsung lewat `file://` karena browser memblokir ES Modules (`<script type="module">`).

## Postman Collection
File koleksi siap impor tersedia di folder `postman/`:
- `FlipPlay2_Modul4.postman_collection.json`
- `FlipPlay2_Modul5.postman_collection.json`
- `FlipPlay2_Modul6.postman_collection.json`

## Dokumentasi Endpoint
Lihat dokumentasi lengkap setiap endpoint (method, auth, role, contoh request/response, status code) di [`API.md`](./API.md).

## Deploy Readiness Checklist
- [ ] Set `APP_ENV=production` dan `APP_DEBUG=false`.
- [ ] Generate ulang `APP_KEY` dan `JWT_SECRET` khusus production.
- [ ] Atur kredensial database production dan jalankan `php artisan migrate --force`.
- [ ] Pasang persistent volume pada `/app/storage/app/public` dan jalankan `php artisan storage:link`.
- [ ] Perbarui `FRONTEND_URL` di backend agar `config/cors.php` mengizinkan domain frontend production (mis. Vercel).
- [ ] Perbarui `API_BASE_URL` di frontend agar mengarah ke domain backend production (mis. Railway).
- [ ] Pastikan file `.env` tidak pernah ikut di-commit (sudah terdaftar di `.gitignore`).
