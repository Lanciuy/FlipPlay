# FlipPlay2 — Fullstack Media Catalog & Personal Archive

Platform katalog dan pelacak media digital (Film, Anime, Manga, Drama, Light Novel) yang terdiri dari dua bagian dalam satu monorepo:

- **[`flipplay2/`](./flipplay2)** — Backend REST API menggunakan **Laravel 12**, MySQL, JWT Auth (`php-open-source-saver/jwt-auth`), RBAC (`user` vs `creator`), file upload, rate limiting, filter/sortir server-side, dan koleksi Postman Modul 4–6.
- **[`flipplay2-frontend/`](./flipplay2-frontend)** — Frontend menggunakan **HTML5**, **Tailwind CSS v4**, dan **Vanilla JavaScript (ES6+ Modules)** dengan Cinema Editorial UI, Creator Studio, Command Palette (`Ctrl+K`), dan pelacak progres pribadi.

## Dokumentasi & Koleksi Postman
- Dokumentasi endpoint API lengkap: [`flipplay2/API.md`](./flipplay2/API.md)
- Panduan backend: [`flipplay2/README.md`](./flipplay2/README.md)
- Panduan frontend: [`flipplay2-frontend/README.md`](./flipplay2-frontend/README.md)
- Postman collections: [`flipplay2/postman/`](./flipplay2/postman)

## Quick Start

### 1. Backend (`flipplay2/`)
```powershell
cd flipplay2
composer install
copy .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

### 2. Frontend (`flipplay2-frontend/`)
```powershell
cd flipplay2-frontend
npm install
npm run build:css
php -S 127.0.0.1:5173
```

Buka `http://127.0.0.1:5173/index.html` di browser.

## Akun Demo (Hasil Seeder)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Creator** | `creator@flipplay2.test` | `password123` |
| **User** | `user@flipplay2.test` | `password123` |
