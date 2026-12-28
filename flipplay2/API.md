# Dokumentasi Endpoint API — FlipPlay2

Base URL lokal: `http://127.0.0.1:8000/api`

Seluruh endpoint terlindungi menerima header:
```http
Authorization: Bearer <JWT_TOKEN>
Accept: application/json
```

## Ringkasan Seluruh Endpoint

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Public | Mendaftarkan akun baru (role selalu default `user`, field `role` pada request diabaikan; rate limit 10/menit) |
| `POST` | `/api/auth/login` | Tidak | Public | Login dan mengembalikan token JWT, `expires_in`, serta data user (rate limit 15/menit) |
| `POST` | `/api/auth/refresh` | Token Lama | Public | Memperbarui token JWT yang masih berada di jendela refresh (rate limit 30/menit) |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Mengambil profil pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Logout dan mem-blacklist token JWT aktif |
| `GET` | `/api/media` | Tidak | Public | Daftar katalog media dengan pagination (`?page=&per_page=`), pencarian (`?search=`), filter (`?type=&status=&genre=&year=&min_rating=`), dan sortir (`?sort=latest\|rating_desc\|popular\|year_desc\|title_asc`) |
| `GET` | `/api/media/{media}` | Tidak | Public | Detail satu media beserta `users` (`whenLoaded`, tanpa `email`), `creator` (tanpa `email`), dan `cover_url` |
| `POST` | `/api/media` | Ya (Bearer) | `creator` | Menambah media baru (mendukung `multipart/form-data` upload `cover`) |
| `PUT/PATCH` | `/api/media/{media}` | Ya (Bearer) | `creator` (pemilik) | Memperbarui data media (mendukung `POST` + `_method=PATCH` untuk upload `cover` atau `remove_cover=1`) |
| `DELETE` | `/api/media/{media}` | Ya (Bearer) | `creator` (pemilik) | Menghapus media beserta file cover di disk `public` |
| `GET` | `/api/collection` | Ya (Bearer) | `user`, `creator` | Menampilkan koleksi media milik pengguna yang sedang login |
| `POST` | `/api/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media ke koleksi pribadi (`409` jika duplikat) |
| `DELETE` | `/api/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media dari koleksi pribadi (`404` jika tidak ada) |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | Pemilik / `creator` | Menampilkan koleksi milik user tertentu (kompatibilitas Modul 4) |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | Pemilik / `creator` | Menambahkan media ke koleksi user tertentu |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | Pemilik / `creator` | Menghapus media dari koleksi user tertentu |
| `GET` | `/api/creator/stats` | Ya (Bearer) | `creator` | Ringkasan statistik agregat katalog (total, rata-rata rating, total kolektor, cover terunggah, per tipe) |
| `GET` | `/api/creator/media` | Ya (Bearer) | `creator` | Daftar media untuk halaman Creator Studio (mendukung filter, sortir & pagination server-side) |
| `POST` | `/api/creator/media` | Ya (Bearer) | `creator` | Menambah konten baru di Creator Studio (upload `cover` opsional) |
| `GET` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Detail konten di Creator Studio |
| `PUT/PATCH` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` (pemilik) | Memperbarui konten di Creator Studio (gunakan `POST` + `_method=PATCH` jika mengirim file atau `remove_cover=1`) |
| `DELETE` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` (pemilik) | Menghapus konten dari Creator Studio |

## Contoh Request & Response

### 1. Login (`POST /api/auth/login`)
Request:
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
    "role": "creator"
  },
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
}
```

### 2. Tambah Konten + Upload Cover (`POST /api/creator/media`)
Gunakan `multipart/form-data`:
- `title`: `Dandadan` (wajib, unik)
- `type`: `anime` | `manga` | `drama` | `light_novel` | `film` (wajib)
- `genre`: `Action, Supernatural` (wajib)
- `rating`: `8.8` (opsional, 0–10)
- `release_year`: `2024` (opsional)
- `episodes_or_chapters`: `12` (opsional)
- `status`: `ongoing` | `completed` | `upcoming` (opsional)
- `synopsis`: teks ringkasan (opsional)
- `cover`: file gambar (`jpg`, `jpeg`, `png`, `webp`, maks `5120 KB`, opsional)

Response (`201 Created`):
```json
{
  "data": {
    "id": 11,
    "title": "Dandadan",
    "type": "anime",
    "genre": "Action, Supernatural",
    "synopsis": "...",
    "rating": 8.8,
    "release_year": 2024,
    "episodes_or_chapters": 12,
    "status": "completed",
    "cover_path": "covers/xxxxx.png",
    "cover_url": "http://127.0.0.1:8000/storage/covers/xxxxx.png",
    "creator_id": 1,
    "collectors_count": 0
  }
}
```

### 3. Update Konten dengan File (`POST /api/creator/media/{media}`)
Kirim sebagai `POST` (`multipart/form-data`) dan sertakan field `_method=PATCH` (method spoofing Laravel). Jika `cover` tidak dikirim, cover lama tetap dipertahankan. Untuk menghapus cover lama tanpa mengunggah gambar baru, kirim field `remove_cover=1`.

### 4. Statistik Studio (`GET /api/creator/stats`)
Response (`200 OK`):
```json
{
  "data": {
    "total": 38,
    "avg_rating": 8.5,
    "total_collectors": 12,
    "with_cover": 38,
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

## Kode Status HTTP
- `200 OK`: Permintaan berhasil (GET, PATCH, DELETE, Login, Logout).
- `201 Created`: Resource baru berhasil dibuat (Register, Create Media, Tambah Koleksi).
- `401 Unauthorized`: Belum login, token tidak valid, kedaluwarsa, atau sudah di-logout.
- `403 Forbidden`: Sudah login, tetapi role tidak berhak (misal `user` mengakses Creator Studio).
- `404 Not Found`: Resource / ID tidak ditemukan.
- `409 Conflict`: Data duplikat di koleksi pengguna.
- `422 Unprocessable Entity`: Validasi Form Request gagal (pesan error dikembalikan per field).
