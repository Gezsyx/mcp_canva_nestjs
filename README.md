# AI Canva Design Generator

Aplikasi generator desain berbasis AI yang mengintegrasikan **NestJS**,
**Gemini 2.5 Flash**, dan **Canva MCP**. Pengguna dapat mengirim prompt,
mengunggah gambar referensi, membuat desain Canva yang tetap dapat
diedit, melihat preview halaman desain, membuka desain di Canva, dan
mengunduh hasil ekspor PNG.

> **Status pengembangan:** autentikasi aplikasi, Canva OAuth per
> pengguna, integrasi Canva MCP, optimasi prompt Gemini, pembuatan
> desain, polling job, riwayat desain, upload gambar referensi, preview
> thumbnail halaman Canva, dan endpoint ekspor PNG telah
> diimplementasikan. Validasi hasil unduhan PNG masih dalam proses
> debugging.

## Daftar Isi

-   [Fitur](#fitur)
-   [Teknologi](#teknologi)
-   [Prasyarat](#prasyarat)
-   [Setup Proyek](#setup-proyek)
-   [Konfigurasi Environment](#konfigurasi-environment)
-   [Database](#database)
-   [Menjalankan Aplikasi](#menjalankan-aplikasi)
-   [Swagger](#swagger)
-   [Autentikasi](#autentikasi)
-   [Alur Kerja Generator](#alur-kerja-generator)
-   [Daftar Endpoint](#daftar-endpoint)
-   [Format Request](#format-request)
-   [Preview Desain](#preview-desain)
-   [Upload Gambar Referensi](#upload-gambar-referensi)
-   [Ekspor dan Download PNG](#ekspor-dan-download-png)
-   [Riwayat Desain](#riwayat-desain)
-   [Pengujian End-to-End](#pengujian-end-to-end)
-   [Struktur Data DesignJob](#struktur-data-designjob)
-   [Troubleshooting](#troubleshooting)
-   [Catatan Keamanan](#catatan-keamanan)

## Fitur

-   Registrasi dan login pengguna menggunakan JWT.
-   Koneksi akun Canva masing-masing pengguna melalui OAuth.
-   Penyimpanan access token dan refresh token Canva dalam bentuk
    terenkripsi.
-   Akses tools Canva melalui Model Context Protocol (MCP).
-   Optimasi prompt menggunakan Gemini 2.5 Flash.
-   Pembuatan desain melalui satu endpoint generator.
-   Pengaturan gaya, tone, orientasi, dan aspect ratio desain.
-   Upload beberapa gambar referensi ke Canva.
-   Polling status pembuatan desain berdasarkan kebijakan waktu dari
    Canva.
-   Penyimpanan job dan riwayat desain per pengguna.
-   Preview desain menggunakan thumbnail halaman dari Canva, bukan
    iframe editor.
-   Tautan untuk membuka desain di editor Canva.
-   Endpoint ekspor desain ke PNG dan pengiriman file sebagai
    attachment.

## Teknologi

-   Node.js dan NestJS
-   TypeScript
-   PostgreSQL
-   Prisma ORM
-   JSON Web Token (JWT) dan Passport
-   Canva OAuth
-   Canva MCP (`https://api.canva.com/connect/v1/mcp`)
-   Gemini 2.5 Flash (`@google/generative-ai`)
-   Axios
-   Swagger / OpenAPI
-   Vitest

## Prasyarat

1.  Node.js versi LTS yang kompatibel dengan proyek.
2.  npm.
3.  PostgreSQL.
4.  Akun Canva dan aplikasi Canva yang telah dikonfigurasi untuk OAuth
    serta akses Canva MCP.
5.  Gemini API key.

## Setup Proyek

### 1. Masuk ke direktori proyek

``` bash
cd path/ke/ai-canva-generator
```

### 2. Instal dependensi

``` bash
npm install
```

### 3. Siapkan environment

Buat file `.env` di root proyek. Contoh variabel berikut perlu
disesuaikan dengan nama yang benar-benar dibaca oleh `ConfigService`
pada source code:

``` env
PORT=3000
NODE_ENV=development

DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE"

CANVA_CLIENT_ID="YOUR_CANVA_CLIENT_ID"
CANVA_CLIENT_SECRET="YOUR_CANVA_CLIENT_SECRET"
CANVA_REDIRECT_URI="http://127.0.0.1:3000/api/canva/oauth/callback"
CANVA_MCP_URL="https://api.canva.com/connect/v1/mcp"

JWT_SECRET="YOUR_JWT_SECRET"

# Harus berupa 64 karakter hexadecimal (32 byte)
TOKEN_ENCRYPTION_KEY="YOUR_64_CHARACTER_HEX_KEY"

GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
GEMINI_MODEL="gemini-2.5-flash"

FRONTEND_URL="http://localhost:5173"
```

Catatan:

-   Pastikan redirect URI sama persis dengan URI yang didaftarkan pada
    konfigurasi Canva OAuth.
-   `TOKEN_ENCRYPTION_KEY` harus berisi 64 karakter hexadecimal.
-   `GEMINI_MODEL` secara default menggunakan `gemini-2.5-flash` jika
    implementasi tidak menetapkan nilai lain.
-   Jangan memasukkan secret asli ke README atau repository.

## Database

Pastikan PostgreSQL aktif dan `DATABASE_URL` mengarah ke database yang
benar.

Jalankan migration:

``` bash
npx prisma migrate dev
```

Generate Prisma Client:

``` bash
npx prisma generate
```

Untuk melihat data selama pengembangan:

``` bash
npx prisma studio
```

Model utama yang digunakan pada alur aplikasi meliputi:

-   `User`: akun pengguna aplikasi.
-   `OAuthState`: state dan PKCE verifier untuk proses OAuth.
-   `CanvaConnection`: koneksi Canva milik pengguna dengan token
    terenkripsi.
-   `DesignJob`: job generator, status, spesifikasi, hasil, dan
    informasi polling.

Gambar referensi diunggah ke Canva dan ID media digunakan untuk request
generate saat itu. Metadata/ID gambar referensi tidak disimpan sebagai
riwayat asset di database aplikasi.

## Menjalankan Aplikasi

Mode development:

``` bash
npm run start:dev
```

Build:

``` bash
npm run build
```

Mode production:

``` bash
npm run start:prod
```

Backend menggunakan global prefix `/api`. Dengan konfigurasi default,
base URL adalah:

``` text
http://localhost:3000
```

## Swagger

Buka:

``` text
http://localhost:3000/api/docs
```

Swagger digunakan untuk memeriksa route, DTO, skema request/response,
serta mencoba endpoint. Jika route aktual berbeda, ikuti dokumentasi
Swagger dari aplikasi yang sedang dijalankan.

## Autentikasi

Endpoint yang dilindungi menggunakan JWT aplikasi pada header:

``` http
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
```

Ada dua jenis token yang berbeda:

-   **JWT aplikasi** digunakan frontend/Postman untuk mengakses backend.
-   **Canva OAuth access token** dikelola backend untuk mengakses Canva
    MCP dan tidak dikirim oleh frontend sebagai token autentikasi
    aplikasi.

Setiap pengguna perlu menghubungkan akun Canva miliknya melalui alur
OAuth sebelum menggunakan fitur Canva.

## Alur Kerja Generator

1.  Pengguna login dan memperoleh JWT aplikasi.
2.  Pengguna menghubungkan akun Canva melalui OAuth.
3.  Frontend mengirim prompt dan pengaturan desain ke
    `POST /api/generator`.
4.  Backend meminta Gemini mengoptimalkan prompt menjadi spesifikasi
    desain.
5.  Adapter mengubah spesifikasi menjadi brief yang dapat digunakan
    Canva.
6.  Backend menjalankan Canva MCP `create-design`.
7.  Job disimpan ke database dan backend mengembalikan `jobId` internal.
8.  Frontend memanggil endpoint status setelah menunggu sesuai instruksi
    polling.
9.  Backend memeriksa status job Canva dan memperbarui data job.
10. Jika selesai, backend mengambil thumbnail halaman menggunakan tool
    MCP `get-design-pages`.
11. Frontend menampilkan preview dan tautan edit Canva.

Tombol **Generate** dan **Regenerate** menggunakan endpoint yang sama,
yaitu `POST /api/generator`. Setiap request membuat job desain baru; job
sebelumnya tetap tersedia di riwayat.

## Daftar Endpoint

Semua endpoint menggunakan base URL `http://localhost:3000`. Endpoint
yang dilindungi memerlukan JWT aplikasi.

  ------------------------------------------------------------------------------------
  Method                  Endpoint                             Kegunaan
  ----------------------- ------------------------------------ -----------------------
  `POST`                  `/api/generator`                     Membuat desain baru
                                                               atau regenerate dengan
                                                               membuat job baru

  `GET`                   `/api/generator/:jobId`              Memeriksa status job
                                                               dan mengambil hasil
                                                               desain/preview

  `GET`                   `/api/generator/history`             Mengambil riwayat
                                                               desain pengguna

  `GET`                   `/api/generator/history/:jobId`      Mengambil detail job
                                                               dari riwayat

  `GET`                   `/api/generator/:jobId/export/png`   Mengekspor dan
                                                               mengunduh desain
                                                               sebagai PNG

  `POST`                  `/api/canva/assets/upload`           Mengunggah satu gambar
                                                               referensi ke Canva

  `GET`                   `/api/canva/tools`                   Melihat tools Canva MCP
                                                               yang tersedia

  `POST`                  `/api/gemini/optimize`               Mengoptimalkan prompt
                                                               menjadi DesignSpec
  ------------------------------------------------------------------------------------

Route autentikasi dan Canva OAuth juga tersedia. Gunakan Swagger untuk
melihat path dan skema request aktual dari controller tersebut.

## Format Request

### 1. Generate atau regenerate desain

``` http
POST /api/generator
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
Content-Type: application/json
```

Contoh body berdasarkan payload frontend:

``` json
{
  "prompt": "Buat poster promosi coffee shop dengan diskon 20%",
  "preferredStyle": "Modern Minimalist",
  "tone": "Friendly",
  "orientation": "Portrait",
  "aspectRatio": "4:5",
  "references": [
    "CANVA_MEDIA_ID_1",
    "CANVA_MEDIA_ID_2"
  ]
}
```

Field payload frontend:

  -----------------------------------------------------------------------
  Field                   Tipe                    Keterangan
  ----------------------- ----------------------- -----------------------
  `prompt`                `string`                Deskripsi desain yang
                                                  ingin dibuat

  `preferredStyle`        `string`                Gaya visual

  `tone`                  `string`                Tone atau nuansa
                                                  komunikasi

  `orientation`           `string`                Orientasi desain

  `aspectRatio`           `string`                Rasio desain

  `references`            `string[]`              ID media referensi
                                                  hasil upload ke Canva;
                                                  opsional
  -----------------------------------------------------------------------

Rasio yang telah digunakan pada alur frontend:

-   `1:1`
-   `4:5`
-   `9:16`
-   `5:4`
-   `16:9`

Pemetaan format Canva yang telah diterapkan:

  Aspect ratio   Format Canva
  -------------- -------------------------
  `1:1`          Instagram Post
  `4:5`          Instagram Portrait Post
  `9:16`         Instagram Story
  `5:4`          Photo (Landscape)
  `16:9`         Presentation (16:9)

Sesuaikan nama field dan validasi dengan DTO backend yang aktif apabila
implementasi berubah. Jangan mengirim field yang tidak diizinkan oleh
`ValidationPipe`.

Respons generate mengandung `data.jobId`, status awal, spesifikasi, dan
instruksi polling. `jobId` tersebut merupakan ID internal database
aplikasi, bukan Canva job ID.

### 2. Memeriksa status job

``` http
GET /api/generator/DATABASE_JOB_ID
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
```

Ganti `DATABASE_JOB_ID` dengan `data.jobId` dari respons generate.

Status yang dapat dijumpai:

  Status               Arti
  -------------------- ------------------------------------------------
  `pending`            Job menunggu atau masih diproses
  `in_progress`        Canva sedang memproses desain
  `polled_too_early`   Polling dilakukan sebelum waktu yang diizinkan
  `completed`          Desain berhasil dibuat
  `failed`             Pembuatan desain gagal

Ikuti `retryAfterSeconds` atau informasi `polling.waitSeconds` yang
dikembalikan backend. Jangan melakukan polling lebih cepat dari
instruksi tersebut.

Ketika job selesai, data desain dapat berisi `id`, `url`, `edit_url`,
dan `pages`. Setiap item `pages` berisi indeks halaman serta URL dan
dimensi thumbnail.

## Preview Desain

Preview menggunakan thumbnail halaman dari Canva MCP `get-design-pages`.
Implementasi ini tidak menggunakan iframe editor Canva karena halaman
Canva membatasi embedding melalui Content Security Policy
(`frame-ancestors`).

Data preview dikembalikan di dalam objek `design.pages` pada respons
status job. Frontend menampilkan thumbnail untuk setiap halaman dan
menyediakan tautan **Edit di Canva** melalui `edit_url`.

Preview thumbnail merupakan gambar pratinjau halaman, bukan editor Canva
interaktif.

## Upload Gambar Referensi

Endpoint upload menerima satu file per request:

``` http
POST /api/canva/assets/upload
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
Content-Type: multipart/form-data
```

Nama field multipart:

``` text
file
```

Ketentuan upload yang diterapkan:

-   Format gambar: JPEG, PNG, atau WebP.
-   Ukuran maksimum: 10 MB per file.
-   Upload dilakukan ke Canva melalui backend.
-   Respons menyediakan `mediaId` dari Canva.

Untuk beberapa gambar, frontend mengirim satu request upload untuk
setiap file, mengumpulkan `mediaId`, lalu mengirim daftar ID tersebut
pada field `references` di `POST /api/generator`.

Contoh frontend:

``` ts
const formData = new FormData();
formData.append("file", file, file.name);

const response = await api.post("/canva/assets/upload", formData);
const mediaId = response.data.data.mediaId;
```

Jangan menetapkan header `Content-Type: multipart/form-data` secara
manual pada Axios. Biarkan Axios/browser membuat boundary multipart
secara otomatis.

ID media referensi digunakan untuk proses generate saat itu dan tidak
disimpan sebagai metadata asset di database aplikasi.

## Ekspor dan Download PNG

Endpoint ekspor:

``` http
GET /api/generator/DATABASE_JOB_ID/export/png
Authorization: Bearer YOUR_JWT_ACCESS_TOKEN
```

Endpoint ini:

1.  Memastikan job berstatus `completed` dan dimiliki pengguna yang
    sedang login.
2.  Meminta format ekspor yang didukung melalui Canva MCP
    `get-export-formats`.
3.  Memanggil Canva MCP `export-design` dengan format PNG.
4.  Mengambil file dari URL unduhan sementara yang diberikan Canva.
5.  Mengirim data file sebagai respons binary dengan
    `Content-Type: image/png` dan `Content-Disposition: attachment`.

Frontend harus meminta respons sebagai `Blob`, bukan JSON:

``` ts
async exportPng(jobId: string): Promise<Blob> {
  const response = await api.get(
    `/generator/${jobId}/export/png`,
    { responseType: "blob" },
  );

  return response.data;
}
```

Contoh proses download di browser:

``` ts
const blob = await generatorService.exportPng(jobId);

if (blob.size === 0) {
  throw new Error("File PNG kosong.");
}

const downloadUrl = window.URL.createObjectURL(blob);
const link = document.createElement("a");

link.href = downloadUrl;
link.download = `design-${jobId}.png`;

document.body.appendChild(link);
link.click();
link.remove();

window.setTimeout(() => {
  window.URL.revokeObjectURL(downloadUrl);
}, 1000);
```

**Catatan status:** endpoint ekspor telah diimplementasikan, tetapi
validitas file hasil unduhan masih perlu diverifikasi. Jika file PNG
berukuran sangat kecil atau tidak dapat dibuka, periksa log backend
untuk status HTTP, `Content-Type`, ukuran buffer, dan signature PNG.
File PNG valid harus diawali signature byte:

``` text
89 50 4E 47 0D 0A 1A 0A
```

Jangan menganggap file berhasil diekspor hanya karena endpoint
mengembalikan status sukses; pastikan byte yang diterima benar-benar
merupakan file PNG.

## Riwayat Desain

Riwayat menyimpan job desain yang dibuat pengguna. Implementasi
mendukung pagination, filter status, pencarian prompt, dan pengurutan
sesuai parameter yang disediakan service/controller.

Endpoint:

``` http
GET /api/generator/history
GET /api/generator/history/DATABASE_JOB_ID
```

Parameter query yang tersedia pada service meliputi:

-   `page`
-   `limit`
-   `status`
-   `search`
-   `sort`

Nilai default pagination adalah halaman pertama dengan 10 item, dan
urutan default terbaru terlebih dahulu. Periksa Swagger untuk nama
parameter dan format respons aktual.

## Pengujian End-to-End

1.  Jalankan PostgreSQL dan backend.
2.  Register akun aplikasi dan login.
3.  Simpan JWT aplikasi dari respons login.
4.  Hubungkan akun Canva melalui OAuth.
5.  Panggil `GET /api/canva/tools` dan pastikan daftar tools MCP dapat
    diambil.
6.  Upload satu atau beberapa gambar referensi melalui
    `POST /api/canva/assets/upload` jika diperlukan.
7.  Kirim prompt dan pengaturan desain melalui `POST /api/generator`.
8.  Simpan `data.jobId` dari respons.
9.  Tunggu sesuai instruksi polling, lalu panggil
    `GET /api/generator/:jobId`.
10. Ulangi polling sesuai `retryAfterSeconds` sampai status `completed`
    atau `failed`.
11. Jika selesai, pastikan preview halaman muncul dan tautan edit Canva
    tersedia.
12. Uji download melalui `GET /api/generator/:jobId/export/png`; buka
    file untuk memastikan PNG valid.
13. Periksa `GET /api/generator/history` dan detail job.
14. Uji isolasi data dengan mencoba mengakses job milik akun lain;
    pengguna lain tidak boleh dapat membaca job tersebut.

## Struktur Data DesignJob

Model `DesignJob` menyimpan data proses generator. Kolom utama:

  -----------------------------------------------------------------------
  Kolom                               Kegunaan
  ----------------------------------- -----------------------------------
  `id`                                ID internal job aplikasi

  `userId`                            Pemilik job

  `canvaJobId`                        ID job dari Canva

  `continuationToken`                 Token lanjutan polling Canva; hanya
                                      untuk backend dan disimpan
                                      terenkripsi

  `status`                            Status proses pembuatan desain

  `prompt`                            Prompt pengguna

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

Data gambar referensi tidak perlu disimpan pada `DesignJob` sebagai
metadata asset. ID referensi hanya diteruskan untuk request generate
yang sedang berlangsung.

## Troubleshooting

  -----------------------------------------------------------------------
  Masalah                             Hal yang perlu diperiksa
  ----------------------------------- -----------------------------------
  `401 Unauthorized`                  JWT hilang, salah, atau kedaluwarsa

  `403 Forbidden`                     Periksa guard, izin, dan
                                      konfigurasi akses

  Prisma gagal terhubung              Periksa PostgreSQL dan
                                      `DATABASE_URL`

  Tabel tidak ditemukan               Jalankan migration dan
                                      `npx prisma generate`

  Gemini gagal                        Periksa API key, nama model, dan
                                      kuota

  Canva OAuth gagal                   Periksa client ID, client secret,
                                      redirect URI, scope, dan callback

  Canva MCP gagal                     Periksa koneksi, `CANVA_MCP_URL`,
                                      dan status token OAuth

  Upload gambar gagal                 Pastikan field multipart bernama
                                      `file`, MIME didukung, ukuran tidak
                                      melebihi 10 MB, dan jangan set
                                      multipart Content-Type secara
                                      manual

  Preview tidak muncul                Pastikan job completed, tool MCP
                                      yang dipanggil bernama
                                      `get-design-pages`, dan respons
                                      memiliki `items[].thumbnail.url`

  Iframe Canva ditolak                Canva membatasi embedding editor
                                      melalui CSP; gunakan thumbnail
                                      `get-design-pages` dan tautan edit
                                      Canva

  Download PNG corrupt atau sangat    Periksa status dan header respons
  kecil                               URL ekspor Canva, ukuran buffer,
                                      isi awal respons, serta signature
                                      PNG

  Job belum selesai                   Tunggu sesuai polling policy yang
                                      dikembalikan backend

  `404 Design job`                    Pastikan ID benar dan job dimiliki
                                      pengguna yang login

  Respons MCP tidak sesuai            Periksa `structuredContent` atau
                                      text content dari respons MCP
  -----------------------------------------------------------------------

## Catatan Keamanan

-   Jangan commit file `.env`.
-   Gunakan JWT aplikasi untuk autentikasi API.
-   Jangan mengirim Canva OAuth access token ke frontend.
-   Simpan access token dan refresh token Canva dalam bentuk
    terenkripsi.
-   `TOKEN_ENCRYPTION_KEY` harus dijaga kerahasiaannya.
-   Continuation token Canva hanya boleh digunakan oleh backend.
-   Jangan mengembalikan token OAuth atau continuation token dalam
    respons API.
-   Pastikan query job selalu membatasi data berdasarkan `userId`.
-   Validasi MIME type, signature file, dan ukuran file upload.
-   Gunakan HTTPS pada deployment.
-   Hapus atau nonaktifkan endpoint debug sebelum production.
-   Jangan menampilkan API key atau secret di log.

## Catatan Pengembangan

Dokumentasi ini diperbarui berdasarkan implementasi dan alur yang telah
dibahas. Nama route, DTO, variabel environment, dan detail respons dapat
berubah mengikuti source code terbaru. Gunakan Swagger serta
implementasi controller/service sebagai acuan akhir jika terdapat
perbedaan.
