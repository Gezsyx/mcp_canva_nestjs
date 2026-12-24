# AI Canva Generator — Backend

Backend REST API untuk aplikasi AI Canva Generator. Aplikasi ini menggunakan NestJS, Prisma, PostgreSQL, Canva MCP, dan 9Router sebagai AI provider untuk menghasilkan spesifikasi desain sebelum membuat desain melalui Canva.

## 1. Tech Stack

| Teknologi | Kegunaan |
|---|---|
| NestJS | Backend REST API |
| TypeScript | Bahasa pemrograman |
| PostgreSQL | Database |
| Prisma ORM | Database ORM |
| Canva OAuth | Autentikasi akun Canva |
| Canva MCP | Integrasi pembuatan desain |
| 9Router | AI model routing |
| Gemini | Model AI untuk membuat spesifikasi desain |
| JWT | Autentikasi pengguna |
| Swagger | Dokumentasi dan pengujian API |

## 2. Requirements

Pastikan perangkat sudah memiliki:

- Node.js (disarankan versi LTS).
- npm.
- PostgreSQL atau database PostgreSQL terkelola.
- Git.
- Canva Developer Account.
- 9Router yang sudah berjalan dan memiliki konfigurasi model.

## 3. Project Installation

### 3.1 Clone Repository

```bash
git clone <REPOSITORY_URL>
```

Masuk ke direktori proyek:

```bash
cd ai-canva-generator
```

### 3.2 Install Dependencies

```bash
npm install
```

### 3.3 Environment Configuration

Buat file `.env` pada root proyek.

Salin konfigurasi dari `.env.example`:

```bash
cp .env.example .env
```

Pada Windows CMD, gunakan:

```cmd
copy .env.example .env
```

Isi konfigurasi `.env`:

```env
# SERVER
PORT=3000
NODE_ENV=development

# DATABASE
DATABASE_URL="DB_URL"

# CANVA OAUTH
CANVA_CLIENT_ID="CLIENT_ID"
CANVA_CLIENT_SECRET="CLIENT_SECRET"
CANVA_REDIRECT_URI=http://127.0.0.1:3000/api/canva/oauth/callback

# CANVA MCP
CANVA_MCP_URL=https://api.canva.com/connect/v1/mcp

# AUTHENTICATION
JWT_SECRET="JWT_SECRET"

# TOKEN ENCRYPTION
# 64 karakter hexadecimal (32 byte)
TOKEN_ENCRYPTION_KEY="ENCRYPTION_KEY"

# AI PROVIDER - 9ROUTER
AI_BASE_URL=http://localhost:20128/v1
AI_API_KEY="9ROUTER_API_KEY"
AI_MODEL=ai-canva-generator
```

**Keterangan konfigurasi:**

| Variable | Keterangan |
|---|---|
| `PORT` | Port backend |
| `NODE_ENV` | Environment aplikasi |
| `DATABASE_URL` | Connection string PostgreSQL |
| `CANVA_CLIENT_ID` | Client ID aplikasi Canva |
| `CANVA_CLIENT_SECRET` | Client Secret aplikasi Canva |
| `CANVA_REDIRECT_URI` | OAuth callback URL |
| `CANVA_MCP_URL` | Endpoint Canva MCP |
| `JWT_SECRET` | Secret untuk signing JWT |
| `TOKEN_ENCRYPTION_KEY` | Kunci enkripsi token OAuth |
| `AI_BASE_URL` | Base URL API 9Router |
| `AI_API_KEY` | API key 9Router |
| `AI_MODEL` | Nama model atau konfigurasi Combo di 9Router |

Jangan menggunakan nilai placeholder pada `.env` untuk menjalankan aplikasi.

## 4. Database Setup

Proyek menggunakan PostgreSQL dan Prisma ORM.

### 4.1 Configure Database

Pastikan PostgreSQL sudah berjalan dan database sudah tersedia.

Masukkan connection string ke `DATABASE_URL`.

Contoh format:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
```

Sesuaikan dengan konfigurasi database yang digunakan.

### 4.2 Generate Prisma Client

```bash
npx prisma generate
```

### 4.3 Run Database Migration

Untuk development:

```bash
npx prisma migrate dev
```

Jika repository sudah menyediakan migration dan ingin menerapkannya tanpa membuat migration baru:

```bash
npx prisma migrate deploy
```

**Catatan:** Gunakan migration yang tersedia di repository. Jangan menjalankan kedua perintah tersebut secara sembarangan pada database production.

## 5. 9Router Setup

Backend menggunakan 9Router sebagai OpenAI-compatible API endpoint.

### 5.1 Start 9Router

Jalankan layanan 9Router dan pastikan API dapat diakses.

Contoh konfigurasi backend:

```env
AI_BASE_URL=http://localhost:20128/v1
AI_API_KEY="YOUR_API_KEY"
AI_MODEL=ai-canva-generator
```

### 5.2 Configure AI Model

Pada konfigurasi 9Router:

1. Buat atau pilih konfigurasi model Combo.
2. Gunakan Gemini sebagai provider.
3. Pastikan API key provider sudah valid.
4. Berikan nama konfigurasi model `ai-canva-generator`, atau sesuaikan `AI_MODEL` dengan nama yang digunakan.
5. Pastikan model yang dipilih mendukung format JSON terstruktur yang digunakan backend.

### 5.3 Test 9Router Connection

Periksa daftar model:

```bash
curl http://localhost:20128/v1/models \
  -H "Authorization: Bearer YOUR_9ROUTER_API_KEY"
```

Pastikan konfigurasi `ai-canva-generator` tersedia.

Backend dan 9Router harus dapat saling mengakses. Jika berjalan pada container atau mesin berbeda, sesuaikan `AI_BASE_URL` dengan alamat yang dapat dijangkau backend.

## 6. Canva Developer Setup

### 6.1 Create Canva App

1. Buka Canva Developer Portal.
2. Buat aplikasi baru.
3. Konfigurasikan OAuth.
4. Aktifkan metode integrasi Canva MCP.
5. Salin Client ID dan Client Secret.

### 6.2 Configure OAuth Redirect URI

Tambahkan redirect URI berikut pada konfigurasi aplikasi Canva:

```text
http://127.0.0.1:3000/api/canva/oauth/callback
```

Pastikan nilainya sama dengan `CANVA_REDIRECT_URI` di `.env`.

### 6.3 Configure Scopes

Pastikan scope OAuth yang diperlukan untuk integrasi Canva MCP sudah dikonfigurasi pada aplikasi Canva.

Scope yang digunakan harus sesuai dengan operasi MCP yang dipanggil oleh backend.

### 6.4 Canva MCP Endpoint

Backend menggunakan:

```text
https://api.canva.com/connect/v1/mcp
```

Endpoint tersebut dikonfigurasi melalui:

```env
CANVA_MCP_URL=https://api.canva.com/connect/v1/mcp
```

## 7. Run Backend

### Development

```bash
npm run start:dev
```

### Production Build

```bash
npm run build
```

### Start Production

```bash
npm run start:prod
```

Jika berhasil, backend berjalan pada:

```text
http://localhost:3000
```

Swagger API documentation:

```text
http://localhost:3000/api/docs
```

## 8. API Testing

Pengujian API dapat dilakukan menggunakan Swagger UI, Postman, atau Insomnia.

### 8.1 Authentication

Lakukan registrasi dan login menggunakan endpoint autentikasi yang tersedia pada modul Auth.

Setelah login, gunakan JWT access token untuk mengakses endpoint yang dilindungi.

Header:

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### 8.2 Canva OAuth

Endpoint yang tersedia:

| Method | Endpoint | Kegunaan |
|---|---|---|
| GET | `/api/canva/oauth/connect` | Membuat URL OAuth Canva |
| GET | `/api/canva/oauth/callback` | Menangani callback OAuth |
| GET | `/api/canva/oauth/status` | Memeriksa status koneksi |
| DELETE | `/api/canva/oauth/disconnect` | Memutus koneksi Canva |

Pengujian:

1. Login ke backend.
2. Panggil endpoint connect.
3. Buka URL otorisasi Canva.
4. Login dan berikan izin.
5. Pastikan callback berhasil.
6. Periksa status koneksi Canva.

### 8.3 Generate Design

Endpoint:

```http
POST /api/generator
```

Header:

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json
```

Contoh request:

```json
{
  "prompt": "Buat poster promosi kopi dengan gaya minimalis.",
  "designType": "poster",
  "targetAudience": "Mahasiswa",
  "preferredStyle": "Minimal",
  "tone": "Casual",
  "orientation": "Portrait",
  "aspectRatio": "4:5"
}
```

Contoh konfigurasi lain yang dapat digunakan:

- `preferredStyle`: `Realistic`, `Illustration`, `Minimal`, `Vibrant`.
- `tone`: `Professional`, `Casual`, `Playful`.
- `orientation`: `Landscape`, `Portrait`.
- `aspectRatio`: `1:1`, `4:5`, `9:16`, `5:4`, `16:9`.

Pastikan akun Canva sudah terhubung sebelum melakukan Generate.

### 8.4 Check Job Status

Endpoint:

```http
GET /api/generator/:jobId
```

Contoh:

```http
GET /api/generator/JOB_ID
```

Digunakan untuk memeriksa status proses pembuatan desain.

### 8.5 Design History

Endpoint:

```http
GET /api/generator/history
```

Mengambil riwayat desain milik pengguna yang sedang login.

### 8.6 Design Detail

Endpoint:

```http
GET /api/generator/history/:jobId
```

Mengambil detail desain berdasarkan job ID.

### 8.7 Export Design PNG

Endpoint:

```http
GET /api/generator/:jobId/export/png
```

Digunakan untuk mengunduh desain Canva dalam format PNG.

### 8.8 Reference Image Upload

Gunakan endpoint upload gambar Canva yang tersedia pada modul Canva Asset.

Endpoint dan field multipart mengikuti konfigurasi aktual controller upload.

Format gambar yang didukung:

- JPEG
- PNG
- WebP

Batas ukuran file:

```text
10 MB per gambar
```

Setelah upload berhasil, backend mengembalikan `mediaId` dari Canva.

## 9. Automated Testing

Jalankan unit test:

```bash
npm run test
```

Jalankan unit test dengan watch mode:

```bash
npm run test:watch
```

Jalankan test dengan coverage:

```bash
npm run test:cov
```

Jalankan end-to-end test:

```bash
npm run test:e2e
```

Perintah tersebut mengikuti script standar NestJS. Pastikan script yang digunakan tersedia pada `package.json`.

## 10. Troubleshooting

### Database Connection Error

Periksa:

- PostgreSQL sedang berjalan.
- `DATABASE_URL` sudah benar.
- Username dan password database valid.
- Database sudah dibuat.
- Migration sudah diterapkan.

### Prisma Client Error

Jalankan:

```bash
npx prisma generate
```

### 9Router Connection Error

Periksa:

- 9Router sudah berjalan.
- `AI_BASE_URL` benar.
- `AI_API_KEY` valid.
- Model `ai-canva-generator` tersedia.
- Provider Gemini memiliki kuota yang cukup.

### AI Provider Error

Jika muncul HTTP 401 atau 403, periksa API key dan autentikasi provider.

Jika muncul HTTP 429, periksa rate limit atau kuota provider.

Jika muncul HTTP 402, periksa saldo atau kredit provider yang digunakan.

### Canva OAuth Error

Periksa:

- Client ID dan Client Secret.
- Redirect URI harus sama dengan konfigurasi Canva Developer Portal.
- Scope OAuth sudah sesuai.
- Aplikasi Canva sudah dikonfigurasi dengan benar.

### Canva MCP Error

Periksa:

- Akun Canva sudah terhubung.
- Token OAuth masih valid.
- Operasi MCP yang dipanggil tersedia.
- Akun Canva memiliki izin dan AI credits yang mencukupi.

### Image Upload Error

Periksa:

- Format gambar JPEG, PNG, atau WebP.
- Ukuran gambar tidak melebihi 10 MB.
- File berhasil dibaca oleh backend.
- Upload URL dari Canva masih valid.

## 11. Security Notes

- Jangan mengunggah file `.env` ke repository.
- Jangan membagikan API key dan Client Secret.
- Gunakan `.env.example` hanya untuk dokumentasi konfigurasi.
- Gunakan `JWT_SECRET` yang kuat.
- Gunakan `TOKEN_ENCRYPTION_KEY` berupa 64 karakter hexadecimal.
- Jangan menyimpan token OAuth dalam bentuk plaintext.
- Validasi file gambar sebelum diproses atau diunggah.

## 12. Project Status

Fitur utama yang sudah tersedia:

- User authentication menggunakan JWT.
- Canva OAuth connect dan disconnect.
- Canva MCP integration.
- AI prompt optimization melalui 9Router.
- Generate Canva design.
- Design job status dan polling.
- Design history dan detail.
- Export desain ke PNG.
- Upload reference image ke Canva.

**Planned enhancement: Reference Image Awareness**

Pengembangan berikutnya adalah analisis gambar referensi menggunakan Gemini Vision saat proses upload, penyimpanan hasil analisis sementara, dan penggunaan hasil tersebut saat Generate.

---

## License

Private project. All rights reserved.