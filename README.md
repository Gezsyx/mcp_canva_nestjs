# AI Canva Design Generator

Aplikasi backend berbasis **NestJS** yang mengintegrasikan **Gemini 2.5
Flash** dan **Canva MCP** untuk mengubah prompt pengguna menjadi desain
Canva yang dapat diedit.

> Status pengembangan: integrasi autentikasi Canva, MCP, Gemini, dan
> alur pembuatan desain telah diuji. Penyimpanan job dan endpoint
> polling telah diimplementasikan serta perlu diverifikasi melalui
> langkah pengujian di bawah. Fitur riwayat desain dan finishing dapat
> dikembangkan berikutnya.

## Daftar Isi

-   [Teknologi](#teknologi)
-   [Prasyarat](#prasyarat)
-   [Setup Proyek](#setup-proyek)
-   [Konfigurasi Environment](#konfigurasi-environment)
-   [Menjalankan Aplikasi](#menjalankan-aplikasi)
-   [Swagger](#swagger)
-   [Autentikasi API](#autentikasi-api)
-   [Daftar Endpoint](#daftar-endpoint)
-   [Pengujian API](#pengujian-api)
-   [Alur Pengujian End-to-End](#alur-pengujian-end-to-end)
-   [Struktur Data DesignJob](#struktur-data-designjob)
-   [Troubleshooting](#troubleshooting)
-   [Catatan Keamanan](#catatan-keamanan)

## Teknologi

-   Node.js dan NestJS
-   TypeScript
-   PostgreSQL
-   Prisma ORM
-   JSON Web Token (JWT)
-   Canva OAuth dan Canva MCP
-   Gemini 2.5 Flash
-   Swagger / OpenAPI

## Prasyarat

Pastikan perangkat sudah memiliki:

1.  Node.js versi LTS yang kompatibel dengan versi NestJS proyek.
2.  npm.
3.  PostgreSQL yang berjalan.
4.  Akun Canva dan aplikasi/integrasi Canva yang sudah dikonfigurasi
    untuk OAuth dan MCP.
5.  Gemini API key.
6.  Git (opsional, untuk mengambil source code).

## Setup Proyek

### 1. Masuk ke direktori proyek

``` bash
cd path/ke/ai-canva-generator
```

### 2. Instal dependensi

``` bash
npm install
```

### 3. Buat file environment

Buat file `.env` di root proyek. Contoh variabel inti:

``` env
PORT=3000
NODE_ENV=development

DATABASE_URL="DB_URL"

CANVA_CLIENT_ID="Your_Client_ID"
CANVA_CLIENT_SECRET="Your_Client_Secret"

CANVA_REDIRECT_URI=http://127.0.0.1:3000/api/canva/oauth/callback

CANVA_MCP_URL=https://api.canva.com/connect/v1/mcp

JWT_SECRET="Your_JWT_Secret"

# 64 karakter hexadecimal (32 byte)
TOKEN_ENCRYPTION_KEY="Your_Token_Encryption_Key"

GEMINI_API_KEY="ISI_GEMINI_API_KEY"
GEMINI_MODEL=gemini-3.5-flash-lite
```

Aplikasi juga memerlukan konfigurasi autentikasi aplikasi dan Canva
OAuth. Nama variabel untuk JWT secret, enkripsi token, Canva client ID,
Canva client secret, redirect URI, dan konfigurasi OAuth lainnya harus
mengikuti nama yang digunakan pada `ConfigService`/kode OAuth di source
proyek. Jangan mengganti nama variabel yang sudah dipakai oleh kode
tanpa memperbarui implementasinya.

Contoh nilai yang perlu disediakan (gunakan nama persis dari source
proyek):

-   JWT secret aplikasi.
-   Kunci enkripsi untuk access token dan refresh token Canva.
-   Canva OAuth client ID.
-   Canva OAuth client secret.
-   Canva OAuth redirect/callback URI.

Jangan memasukkan nilai rahasia asli ke README, Git, screenshot, atau
dokumentasi yang dibagikan.

### 4. Setup database Prisma

Pastikan database PostgreSQL sudah dibuat dan `DATABASE_URL` mengarah ke
database tersebut.

Jalankan migration:

``` bash
npx prisma migrate dev
```

Jika migration `DesignJob` belum diterapkan di lingkungan baru, jalankan
migration yang tersedia pada repository. Untuk membuat migration baru
saat schema berubah:

``` bash
npx prisma migrate dev --name nama_migration
```

Generate Prisma Client:

``` bash
npx prisma generate
```

Buka Prisma Studio untuk memeriksa data:

``` bash
npx prisma studio
```

Tabel utama yang digunakan antara lain `User`, `OAuthState`,
`CanvaConnection`, dan `DesignJob`.

## Menjalankan Aplikasi

Mode development:

``` bash
npm run start:dev
```

Build:

``` bash
npm run build
```

Menjalankan hasil build:

``` bash
npm run start:prod
```

Secara default contoh request pada dokumentasi ini menggunakan:

``` text
http://localhost:3000
```

Jika port atau global prefix di konfigurasi proyek berbeda, sesuaikan
URL. Proyek menggunakan global prefix `/api`, sehingga endpoint
generator menjadi `/api/generator`.

## Swagger

Buka dokumentasi API interaktif pada alamat Swagger yang dikonfigurasi
di `main.ts`, umumnya:

``` text
http://localhost:3000/api/docs
```

Jika alamat tersebut tidak tersedia, periksa pemanggilan
`SwaggerModule.setup(...)` di `src/main.ts`. Swagger dapat digunakan
untuk melihat route aktual, skema DTO, dan mencoba request.

## Autentikasi API

Endpoint generator dan endpoint Gemini dilindungi JWT.

Setelah berhasil register dan login, salin access token JWT dari respons
login. Sertakan token tersebut pada header request:

``` http
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
Content-Type: application/json
```

Ganti `YOUR_JWT_ACCESS_TOKEN` dengan token yang valid. Jangan
menggunakan Canva OAuth access token sebagai JWT aplikasi.

**Perbedaan token:**

-   **JWT aplikasi**: digunakan oleh frontend/Postman untuk mengakses
    API backend.
-   **Canva OAuth access token**: disimpan dan dikelola backend untuk
    mengakses Canva MCP. Token ini tidak dikirim oleh pengguna pada
    request generator.

Route register, login, dan OAuth Canva dapat dilihat secara akurat
melalui Swagger karena path-nya mengikuti controller autentikasi yang
ada pada source proyek.

## Daftar Endpoint

Semua endpoint di bawah menggunakan base URL:

``` text
http://localhost:3000
```

  -------------------------------------------------------------------------------
  Method            Endpoint                  Autentikasi       Kegunaan
  ----------------- ------------------------- ----------------- -----------------
  `POST`            `/api/gemini/optimize`    JWT               Mengoptimalkan
                                                                prompt menjadi
                                                                DesignSpec

  `GET`             `/api/canva/tools`        JWT               Melihat daftar
                                                                tools Canva MCP
                                                                yang tersedia

  `POST`            `/api/generator`          JWT               Membuat job
                                                                desain baru

  `GET`             `/api/generator/:jobId`   JWT               Melihat status
                                                                dan hasil job;
                                                                melakukan polling
                                                                Canva jika sudah
                                                                waktunya
  -------------------------------------------------------------------------------

Route register/login dan route OAuth Canva tersedia pada controller
autentikasi. Gunakan Swagger untuk melihat path, metode, dan body
persisnya.

### 1. Optimasi prompt Gemini

**Request**

``` http
POST /api/gemini/optimize
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
Content-Type: application/json
```

Contoh body (sesuaikan dengan DTO aktual pada Swagger):

``` json
{
  "prompt": "Buat poster promosi coffee shop dengan diskon 20%, gaya modern minimalis.",
  "designType": "Poster",
  "targetAudience": "Anak muda dan pekerja",
  "preferredStyle": "Modern Minimalist"
}
```

Endpoint ini menghasilkan spesifikasi desain terstruktur (DesignSpec),
misalnya judul, ukuran, tujuan, target audiens, gaya, palet warna,
tipografi, layout, elemen, konten, dan arahan visual.

### 2. Melihat Canva MCP tools

**Request**

``` http
GET /api/canva/tools
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
```

Tidak membutuhkan request body. Backend mengambil access token Canva
milik pengguna yang sedang login, lalu meminta daftar tools dari Canva
MCP.

### 3. Membuat desain

**Request**

``` http
POST /api/generator
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
Content-Type: application/json
```

Contoh body:

``` json
{
  "prompt": "Buat poster promosi coffee shop dengan diskon 20%, gaya modern minimalis.",
  "designType": "Poster",
  "targetAudience": "Anak muda dan pekerja",
  "preferredStyle": "Modern Minimalist"
}
```

Field yang didukung oleh DTO generator:

  --------------------------------------------------------------------------
  Field              Tipe                             Wajib Keterangan
  ------------------ ---------------- --------------------- ----------------
  `prompt`           string                              Ya Deskripsi desain
                                                            yang ingin
                                                            dibuat

  `designType`       string                           Tidak Jenis desain,
                                                            misalnya Poster
                                                            atau
                                                            Presentation

  `targetAudience`   string                           Tidak Sasaran audiens

  `preferredStyle`   string                           Tidak Gaya visual yang
                                                            diinginkan

  `brandKitId`       string                           Tidak ID Brand Kit
                                                            Canva jika
                                                            digunakan

  `references`       string\[\]                       Tidak Referensi
                                                            desain, maksimal
                                                            10 item
  --------------------------------------------------------------------------

Contoh respons saat job berhasil dikirim ke Canva:

``` json
{
  "success": true,
  "message": "Design generation job submitted",
  "data": {
    "jobId": "DATABASE_JOB_ID",
    "status": "pending",
    "specification": {},
    "polling": {
      "waitSeconds": 15,
      "instructions": "Wait at least 15 seconds before polling again."
    }
  }
}
```

`jobId` pada respons adalah ID internal database aplikasi. ID job Canva
disimpan di backend dan digunakan untuk polling.

### 4. Memeriksa status job dan mengambil hasil desain

**Request**

``` http
GET /api/generator/DATABASE_JOB_ID
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
```

Ganti `DATABASE_JOB_ID` dengan `data.jobId` dari respons pembuatan
desain. Tidak ada request body.

Kemungkinan status:

  -----------------------------------------------------------------------
  Status                              Arti
  ----------------------------------- -----------------------------------
  `pending`                           Job menunggu atau masih diproses

  `in_progress`                       Canva sedang mengerjakan desain

  `polled_too_early`                  Polling dilakukan terlalu cepat;
                                      tunggu sesuai polling policy

  `completed`                         Desain berhasil dibuat

  `failed`                            Pembuatan desain gagal
  -----------------------------------------------------------------------

Jika belum waktunya polling, backend mengembalikan `retryAfterSeconds`.
Tunggu hingga waktu tersebut sebelum memanggil endpoint kembali.

Contoh respons ketika masih diproses:

``` json
{
  "success": true,
  "message": "Design generation is still processing",
  "data": {
    "jobId": "DATABASE_JOB_ID",
    "status": "pending",
    "retryAfterSeconds": 12,
    "instructions": "Wait 12 seconds before polling again."
  }
}
```

Contoh respons ketika selesai:

``` json
{
  "success": true,
  "message": "Design generation completed",
  "data": {
    "jobId": "DATABASE_JOB_ID",
    "status": "completed",
    "design": {
      "id": "CANVA_DESIGN_ID",
      "url": "https://canva.link/your-design",
      "edit_url": "https://canva.link/your-design"
    }
  }
}
```

Buka `design.url` untuk melihat desain dan `design.edit_url` untuk
membukanya di editor Canva jika field tersebut tersedia.

Contoh respons ketika gagal:

``` json
{
  "success": true,
  "message": "Design generation failed",
  "data": {
    "jobId": "DATABASE_JOB_ID",
    "status": "failed",
    "failure": {
      "code": "quota_exceeded",
      "message": "AI credits exhausted."
    }
  }
}
```

## Pengujian API

Pengujian dapat dilakukan menggunakan Postman, Insomnia, atau Swagger.

### Persiapan

1.  Pastikan PostgreSQL berjalan.
2.  Pastikan konfigurasi `.env` benar.
3.  Jalankan migration dan generate Prisma Client.
4.  Jalankan backend dengan `npm run start:dev`.
5.  Pastikan pengguna sudah terdaftar dan login.
6.  Pastikan pengguna sudah menghubungkan akun Canva melalui OAuth.
7.  Salin JWT aplikasi dari respons login.
8.  Siapkan request Postman dengan header autentikasi.

### Pengujian 1 --- Autentikasi

1.  Buka route register pada Swagger.
2.  Daftarkan akun pengujian.
3.  Jalankan route login.
4.  Salin JWT access token.
5.  Gunakan token tersebut pada request yang membutuhkan autentikasi.

Route dan format body register/login harus mengikuti Swagger.

### Pengujian 2 --- Koneksi Canva

1.  Selesaikan proses Canva OAuth melalui endpoint yang tersedia di
    Swagger.
2.  Pastikan callback OAuth berhasil.
3.  Pastikan status koneksi Canva pengguna aktif melalui endpoint status
    koneksi yang tersedia di controller Canva.
4.  Panggil `GET /api/canva/tools`.
5.  Pastikan backend mengembalikan daftar tools Canva MCP.

Jika koneksi gagal, periksa status OAuth, scope, masa berlaku token, dan
konfigurasi Canva MCP.

### Pengujian 3 --- Gemini prompt optimization

1.  Pilih `POST /api/gemini/optimize`.
2.  Masukkan JWT pada header.
3.  Masukkan prompt pada body.
4.  Kirim request.
5.  Pastikan respons berisi DesignSpec yang valid.

### Pengujian 4 --- Membuat desain Canva

1.  Pilih `POST /api/generator`.
2.  Masukkan JWT pada header.
3.  Isi body dengan prompt desain.
4.  Kirim request.
5.  Pastikan respons memiliki `success: true`, `data.jobId`, dan status
    awal job.
6.  Buka Prisma Studio.
7.  Periksa tabel `DesignJob` dan pastikan job baru tersimpan.

### Pengujian 5 --- Polling job

1.  Salin `data.jobId` dari respons `POST /api/generator`.
2.  Perhatikan `data.polling.waitSeconds` dan
    `data.polling.instructions`.
3.  Tunggu selama waktu yang ditentukan.
4.  Panggil `GET /api/generator/:jobId`.
5.  Jika backend mengembalikan `retryAfterSeconds`, tunggu kembali
    sesuai nilai tersebut.
6.  Ulangi sampai status menjadi `completed` atau `failed`.
7.  Periksa bahwa status, continuation token internal, dan hasil desain
    diperbarui di tabel `DesignJob`.
8.  Jika selesai, buka URL desain Canva yang dikembalikan.

Jangan melakukan polling lebih cepat dari waktu yang ditentukan Canva.
Polling terlalu cepat tidak mempercepat pembuatan desain.

### Pengujian 6 --- Isolasi data pengguna

1.  Buat job menggunakan akun A.
2.  Login menggunakan akun B dan ambil JWT akun B.
3.  Panggil `GET /api/generator/:jobId` menggunakan ID job milik akun A.
4.  Pastikan akun B tidak dapat membaca job tersebut. Respons yang
    diharapkan adalah `404 Not Found`.

### Pengujian 7 --- Token dan autentikasi

1.  Panggil endpoint generator tanpa header Authorization.
2.  Pastikan backend menolak request dengan `401 Unauthorized`.
3.  Coba token JWT yang tidak valid atau kedaluwarsa.
4.  Pastikan request ditolak.
5.  Pastikan continuation token Canva tidak muncul dalam respons API
    maupun log aplikasi.

## Alur Pengujian End-to-End

``` text
Register / Login
      |
      v
Dapatkan JWT aplikasi
      |
      v
Hubungkan akun Canva melalui OAuth
      |
      v
GET /api/canva/tools
      |
      v
POST /api/generator
      |
      v
Gemini membuat DesignSpec
      |
      v
Adapter mengubah DesignSpec menjadi brief
      |
      v
Canva MCP create-design
      |
      v
Simpan job ke PostgreSQL
      |
      v
GET /api/generator/:jobId
      |
      v
Periksa polling policy dan tunggu
      |
      v
Canva MCP get-create-design-async-job
      |
      +---- pending / in_progress ----+
      |                               |
      |         Tunggu sesuai policy  |
      |                               |
      +----------- polling ulang -----+
      |
      +---- completed ----> Simpan URL desain
      |
      +---- failed -------> Simpan informasi error
```

## Struktur Data DesignJob

Model `DesignJob` menyimpan informasi job pembuatan desain.

  -----------------------------------------------------------------------
  Kolom                               Kegunaan
  ----------------------------------- -----------------------------------
  `id`                                ID internal job aplikasi

  `userId`                            Pemilik job

  `canvaJobId`                        ID job dari Canva

  `continuationToken`                 Token lanjutan polling Canva; hanya
                                      untuk backend

  `status`                            Status proses pembuatan desain

  `prompt`                            Prompt asli pengguna

  `specification`                     DesignSpec hasil Gemini

  `designResult`                      Informasi desain hasil Canva

  `failure`                           Detail kegagalan jika ada

  `pollingWaitSeconds`                Durasi tunggu polling

  `nextPollAt`                        Waktu paling awal polling
                                      berikutnya

  `createdAt`                         Waktu job dibuat

  `updatedAt`                         Waktu job terakhir diperbarui

  `completedAt`                       Waktu job selesai
  -----------------------------------------------------------------------

## Troubleshooting

  -----------------------------------------------------------------------
  Masalah                             Hal yang perlu diperiksa
  ----------------------------------- -----------------------------------
  `401 Unauthorized`                  JWT hilang, salah, atau kedaluwarsa

  `403 Forbidden`                     Periksa izin atau konfigurasi akses

  Prisma gagal terhubung              Periksa PostgreSQL dan
                                      `DATABASE_URL`

  Tabel tidak ditemukan               Jalankan `npx prisma migrate dev`

  Gemini gagal                        Periksa `GEMINI_API_KEY`, nama
                                      model, dan kuota API

  Canva OAuth gagal                   Periksa client ID, client secret,
                                      redirect URI, scope, dan callback

  Canva MCP gagal                     Periksa koneksi internet,
                                      `CANVA_MCP_URL`, dan token OAuth
                                      Canva

  Job belum selesai                   Tunggu sesuai
                                      `polling_policy.wait_seconds`

  `404 Design job`                    Pastikan ID benar dan job dimiliki
                                      pengguna yang login

  Respons Canva tidak valid           Periksa `structuredContent` atau
                                      text content dari respons MCP
  -----------------------------------------------------------------------

## Catatan Keamanan

-   Jangan commit file `.env`.
-   Gunakan JWT aplikasi untuk autentikasi API; jangan menggunakan Canva
    OAuth token sebagai JWT.
-   Simpan access token dan refresh token Canva dalam bentuk
    terenkripsi.
-   Continuation token Canva harus disimpan dan digunakan hanya oleh
    backend.
-   Jangan mengembalikan token OAuth atau continuation token pada
    respons API.
-   Pastikan setiap query job memeriksa `userId` pemilik job.
-   Gunakan HTTPS pada deployment.
-   Hapus atau nonaktifkan endpoint debug token OAuth sebelum
    production.
-   Jangan menampilkan API key atau secret dalam log error.

## Catatan Pengembangan

Dokumentasi ini mencakup setup dan endpoint yang telah diketahui dari
implementasi proyek. Untuk route autentikasi dan OAuth Canva, gunakan
Swagger sebagai sumber path dan skema request yang aktual. Jika nama
variabel environment, port, atau lokasi Swagger berbeda pada source
code, ikuti konfigurasi aktual proyek.