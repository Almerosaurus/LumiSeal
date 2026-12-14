# LumiSeal

LumiSeal adalah aplikasi mobile React Native/Expo untuk belajar dengan mengajari Lumi, maskot anjing laut. Pengguna membuat sesi, memilih PDF opsional, menjelaskan topik melalui chat, lalu melihat penilaian dan progres.

## Status implementasi

- Autentikasi tersedia: Register, Login, pemulihan sesi, rotasi refresh token, protected routes, dan Logout.
- Access token hanya disimpan di memori. Refresh token menggunakan Expo SecureStore pada Android/iOS; versi web memakai penyimpanan browser sebagai fallback pengembangan.
- Profil dan sesi disimpan per akun pada backend. Riwayat mock tidak dicampur dengan data pengguna nyata.
- Chat dan penilaian menggunakan API LumiSeal dengan timeout, validasi respons, satu refresh + satu retry pada HTTP 401, serta fallback lokal yang ditampilkan kepada pengguna untuk kegagalan jaringan/server.
- Perubahan offline disimpan dalam cache perangkat dan antrean sinkronisasi. Data cache dibersihkan saat logout dan tidak dipakai lintas akun. Penolakan auth/401 membersihkan sesi; kegagalan jaringan sementara tidak menghapus cache.
- Pemilihan beberapa PDF dan deduplikasi tersedia. Isi PDF belum diparsing/digunakan sebagai konteks; URI lokal tidak dikirim sebagai dokumen persisten.
- Profile `preview` pada `eas.json` menyediakan APK, tetapi artefak APK belum dibangun.
- Backend Open Host Service (`/api/v1/*`) dengan `X-API-Key`, kuota harian, manajemen key CLI/admin, dan webhook HMAC-SHA256 sudah tersedia untuk kelompok mitra (lihat [docs/PARTNER_API.md](docs/PARTNER_API.md)).
- Integrasi outbound ke API kelompok **TrainTracker** (`https://oktoirghi.stei.fun/api`) tersedia untuk fitur **Belajar Teknik Olahraga** melalui proxy `/api/integrations/traintracker/*` dengan `ETag` (`If-None-Match`), cache TTL 45 menit (`AsyncStorage` + memori), label fallback **“Data mungkin kedaluwarsa”**, perbandingan referensi teknik (`keyPoints`, `commonMistakes`, `cue`, `easier`, `harder`) di layar Penilaian, serta rekomendasi kondisi luar ruangan (cuaca/risiko RUAS + alternatif indoor) untuk latihan outdoor/lari (lihat [docs/TRAINTRACKER_INTEGRATION.md](docs/TRAINTRACKER_INTEGRATION.md)).
- Integrasi outbound ke API kelompok **RUAS** (`https://github.com/Skyx59/ruas`, produksi `https://antislop.stei.fun/api`) tersedia melalui backend BFF proxy (`/api/integrations/ruas/*`) dengan timeout, cache bertingkat, pemetaan `lumisealUserId ↔ ruasUserId` di tab Profil, evaluasi konsep wajib (`incident_type`, `severity`), serta **pending certification outbox** (**“Menunggu Sinkronisasi”**) dan retry idempoten (lihat [docs/RUAS_INTEGRATION.md](docs/RUAS_INTEGRATION.md)).

## Menjalankan aplikasi dan API lokal

Prasyarat: Node.js 22.13 atau lebih baru dan npm.

```bash
npm ci
```

Jalankan backend pada terminal pertama (contoh PowerShell):

```powershell
$env:PORT=8080
npm run api
```

Backend menggunakan penyimpanan JSON persisten di `server/data/lumiseal.json`. Folder data runtime tidak dimasukkan ke Git. Konfigurasi yang tersedia dapat dilihat di `server/.env.example`; environment variable perlu diberikan melalui shell atau konfigurasi proses deployment.

Penyimpanan ditulis sebagai JSON minified dan dikompaksi otomatis saat startup serta setiap mutasi. Retensi dibatasi hingga 50 sesi per pengguna, 200 pesan terakhir per sesi, sesi mitra terminal selama 30 hari, dan 100 item outbox RUAS; token kedaluwarsa/dicabut dibuang. Jalankan `npm run compact-data` untuk membuat backup berekstensi timestamp lalu memadatkan file data secara manual.

Daftar sesi dimuat sebagai ringkasan berpaginasi (`summary`, `limit`, dan `offset`) dengan `messageCount`; transkrip lengkap baru diambil saat chat atau penilaian dibuka. Penghapusan permanen melalui `DELETE /sessions/:id` selalu meminta konfirmasi, memeriksa kepemilikan di server, dan baru menghapus cache/antrean lokal setelah server berhasil. Jika server offline atau permintaan gagal, data lokal tetap dipertahankan. Service `api` pada `compose.yaml` dibatasi hingga 256 MiB RAM dan 0,5 CPU.

Untuk Android emulator, buat `.env.local`:

```bash
EXPO_PUBLIC_API_URL=http://10.0.2.2:8080/api
```

Untuk web lokal, gunakan `http://localhost:8080/api`. Contoh konfigurasi juga tersedia di `.env.example`. Jangan menaruh token atau secret pada variable `EXPO_PUBLIC_*`.

Jalankan aplikasi pada terminal kedua:

```bash
npm start
```

Perintah lain:

```bash
npm run android     # buka melalui emulator/perangkat Android
npm run ios         # buka melalui simulator/perangkat iOS yang didukung
npm run web         # jalankan versi web
```

Pengguna membuat akun melalui layar Register; tidak ada akun demo atau kredensial yang ditanam dalam aplikasi.

## Test harness dan pemeriksaan kualitas

```bash
npm test -- --runInBand       # Jest mobile dan unit/service tests
npm run test:server          # integrasi HTTP, auth, ownership, dan persistensi backend
npx tsc --noEmit
npm run typecheck:server
npm run lint
npx expo-doctor
npx expo export --platform web
```

Pada 14 Desember 2026, mobile memiliki 15 suite/94 test dan backend memiliki 25 test. Lint, TypeScript, Expo Doctor, dan web export juga lulus. Pengujian mencakup validasi form, selector, store, remote success/fallback, timeout, respons tidak valid, refresh/retry, logout, sinkronisasi offline, isolasi data akun, rotasi/reuse token, kepemilikan sesi, CORS, batas payload, integrasi TrainTracker/RUAS, pagination/lazy-load, konfirmasi dan kegagalan penghapusan, kompaksi/retensi penyimpanan, serta persistensi setelah restart.

## Struktur penting

```text
src/
  app/                 route Expo Router, auth screens, dan protected app screens
  components/ui/       komponen antarmuka reusable dan status sinkronisasi
  services/            API client, auth, sessions, validators, dan token storage
  store/               auth store, learning store, persistence, dan selectors
  theme/               warna, tipografi, spacing, dan layout
  types/               tipe domain serta kontrak auth/API
  utils/               validasi form dan generator ID
server/
  index.ts             HTTP routes dan server factory
  auth.ts              password hashing dan token lifecycle
  store.ts             penyimpanan JSON minified, atomik, retensi, dan antrean mutasi
  compactData.ts       backup dan kompaksi manual melalui npm run compact-data
  validation.ts        validasi payload dan batas input
  openApiSpec.ts       OpenAPI 0.6.1
  __tests__/           integrasi API backend
__tests__/             unit/component test mobile
test-utils/            fixture dan Jest setup
scripts/               utilitas proyek
docs/                  catatan produk dan dokumentasi
```

## Status API produksi dan versi lokal

API produksi yang sudah terverifikasi sebelumnya tetap berada di:

- Base URL: `https://navyseal.stei.site/api`
- Swagger UI: `https://navyseal.stei.site/api/docs`
- OpenAPI: `https://navyseal.stei.site/api/openapi.json`
- `GET /health`
- `POST /student/reply`
- `POST /assessment/evaluate`

Implementasi backend di repository sekarang menggunakan **OpenAPI 0.6.1** dan menambahkan:

- `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`
- `GET /auth/me`
- `GET/PATCH /profile` (termasuk pemetaan opsional `ruasUserId`)
- `GET /sessions` (ringkasan/pagination), `GET/PUT/DELETE /sessions/:id`
- `GET /integrations/traintracker/exercises`, `GET /integrations/traintracker/exercises/:id`, `GET /integrations/traintracker/outdoor-advice`
- `GET /integrations/ruas/status`, `GET /integrations/ruas/study-cases`, `POST /integrations/ruas/certifications`, `POST /integrations/ruas/certifications/retry`
- `POST/GET /admin/api-keys`, `DELETE /admin/api-keys/:id` (atau lewat CLI `npm run api-key`)
- `GET /v1/usage`, `POST/GET /v1/sessions`, `GET /v1/sessions/:id`, `POST /v1/sessions/:id/{reply,complete,cancel}`, `POST /v1/student/reply`, `POST /v1/assessment/evaluate` (`X-API-Key`)

Endpoint baru tersebut perlu dideploy ke origin produksi sebelum dipakai pada build produksi. Jalankan backend lokal untuk pengembangan. Origin API menggunakan port 80; aaPanel pada port 1122 adalah panel administrasi dan bukan target tunnel/API publik.

## Ringkasan Integrasi Kelompok Lain

| Integrasi | Tujuan | Autentikasi | Cache & Timeout | Perilaku Saat API Mati | Dokumentasi |
|---|---|---|---|---|---|
| **TrainTracker** (`oktoirghi.stei.fun/api`) | Katalog teknik olahraga & alternatif indoor | Publik (katalog) via Bearer LumiSeal di BFF | `ETag` + TTL 45 menit (`AsyncStorage` & memori), timeout 8s | Tampilkan cache berlabel **“Data mungkin kedaluwarsa”**; error jika cache kosong (tanpa data palsu) | [TRAINTRACKER_INTEGRATION.md](docs/TRAINTRACKER_INTEGRATION.md) |
| **RUAS** (`antislop.stei.fun/api`) | Studi kasus jalan, cuaca/risiko, & sertifikasi pelapor | `X-API-Key` di `server/.env` + `ruasUserId` di Profil | TTL 5 menit (`AsyncStorage` & memori), timeout 8s | Studi kasus pakai cache/degraded; sertifikasi masuk outbox **“Menunggu Sinkronisasi”** (tanpa sertifikasi palsu) | [RUAS_INTEGRATION.md](docs/RUAS_INTEGRATION.md) |

> [!NOTE]
> Catat kontak PIC kedua kelompok penyedia dan lampirkan screenshot/log pemanggilan API (skenario Demo A: TrainTracker + Demo B: RUAS Tersertifikasi & Menunggu Sinkronisasi) sebelum pengumpulan akhir.

## Build APK

Profile `preview` pada `eas.json` menghasilkan APK untuk distribusi internal:

```bash
npx eas-cli@latest build --platform android --profile preview
```

Perintah tersebut memerlukan akun Expo/EAS dan kredensial build. Deploy backend v0.6.1 terlebih dahulu agar seluruh fitur Login, sinkronisasi, dan integrasi pada APK dapat memakai `EXPO_PUBLIC_API_URL` produksi.

`.easignore` mengecualikan backend, dokumentasi, test, dan tooling pengembangan dari arsip upload EAS tanpa menghapusnya dari repository. File `src/`, `assets/`, `app.json`, `eas.json`, dan konfigurasi aplikasi tetap disertakan.

## Pekerjaan eksternal yang tersisa

1. Isi API key `mitra` (`risk:read`) dari RUAS (`RUAS_RISK_API_KEY`) jika ingin mengaktifkan `/api/road-risks` penuh selain cuaca publik.
2. Catat kontak PIC kelompok TrainTracker dan RUAS serta lampirkan screenshot/log bukti pemanggilan untuk video/README.
3. Pengujian fungsional pada perangkat fisik dan build APK melalui akun EAS masih perlu dilakukan.
4. Parsing/retrieval isi PDF merupakan pekerjaan lanjutan di luar integrasi auth, API, dan persistensi saat ini.
