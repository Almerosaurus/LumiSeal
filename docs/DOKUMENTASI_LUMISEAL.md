# Dokumentasi LumiSeal
## Kerangka Aplikasi, Navigasi, Layar, Login, dan API Sendiri

| Item | Keterangan |
|---|---|
| Mata kuliah | II3140 Pengembangan Aplikasi Web dan Mobile (PWAM) |
| Nama / NIM | [Isi nama dan NIM anggota] |
| Repository | https://github.com/Almerosaurus/LumiSeal |
| Base URL API | https://navyseal.stei.site/api |
| Dokumentasi API | https://navyseal.stei.site/api/docs |
| Versi dokumen | 1.1 - 3 Desember 2026 |
| Status yang didokumentasikan | Aplikasi mobile dapat dijalankan, LumiSeal API v0.2.0 tersedia melalui Cloudflare Tunnel, dan klien mobile sudah terintegrasi ke `/student/reply` serta `/assessment/evaluate` lewat `src/services/apiClient.ts` dengan fallback lokal. Fitur login dan endpoint `/auth/*` belum tersedia pada OpenAPI v0.2.0 dan dibedakan secara eksplisit sebagai kontrak rencana. |

Dokumen ini mengikuti struktur contoh dokumentasi TrainTracker dengan isi dan status yang telah diselaraskan sepenuhnya terhadap kode LumiSeal dan OpenAPI v0.2.0.

---

## 1. Ringkasan

LumiSeal adalah aplikasi mobile bertema *Education and Learning Tools* yang menerapkan *learning by teaching*. Pengguna memperdalam pemahaman dengan menjelaskan suatu topik kepada **Lumi**, murid berbentuk anjing laut. Lumi meminta klarifikasi, contoh, dan pendalaman, kemudian aplikasi menampilkan penilaian atas ketepatan konsep, kelengkapan, kejelasan, dan penggunaan contoh.

Alur utama pengguna adalah `Welcome -> Beranda -> Buat Sesi -> Chat Lumi -> Penilaian -> Progres`. Pengguna dapat memilih tingkat kesulitan dan melampirkan PDF sebagai materi referensi. Pada klien mobile, state sesi disimpan dalam memori menggunakan Zustand, sementara panggilan balasan Lumi (`POST /student/reply`) dan evaluasi (`POST /assessment/evaluate`) diarahkan ke LumiSeal API melalui HTTPS dengan fallback lokal bila jaringan atau server tidak terjangkau.

---

## 2. Kerangka Aplikasi

### 2.1 Teknologi

| Bagian | Teknologi | Kegunaan |
|---|---|---|
| Aplikasi mobile | React Native 0.88.1, Expo SDK 58.1.0, TypeScript 6.0.3 | UI dan interaksi Android, iOS, serta web. |
| Navigasi | Expo Router 58.0.33, Stack dan NativeTabs | Root stack, tiga tab utama, dan parameter `sessionId`. |
| State global | Zustand 5.1.0 | Profil, sesi, chat, status penilaian, loading, dan error. |
| Komponen UI | React Native Paper 5.15.5 dan komponen internal | Button, card, input, dialog, safe area, dan design tokens. |
| Dokumen | `expo-document-picker` 58.0.5 | Memilih satu atau beberapa PDF; isi PDF belum diparsing oleh klien. |
| API sendiri | LumiSeal API 0.2.0, OpenAPI 3.0.3 | Health check, balasan Lumi, dan evaluasi penjelasan. |
| Akses publik | HTTPS dan Cloudflare Tunnel | Meneruskan `navyseal.stei.site/api` ke origin API pada port 80. |
| Pengujian | Jest 30 (`~30.5.2`), `jest-expo` 58 (`~58.0.16`), React Native Testing Library 14 (`^14.1.1`) | Unit test, component smoke test, dan test navigasi awal. |

### 2.2 Batas versi yang didokumentasikan

- Tujuh layar mobile sudah tersedia; layar Login adalah rancangan tambahan.
- Data awal profil dan riwayat berasal dari `src/data/mockSessions.ts` dan belum merepresentasikan akun server.
- Klien mobile sudah memanggil LumiSeal API melalui `src/services/apiClient.ts` untuk `POST /student/reply` dan `POST /assessment/evaluate`, dengan fallback lokal pada `StudentService` dan `AssessmentService` ketika request gagal.
- Mode yang dilaporkan `GET /health` saat `GEMINI_API_KEY` tidak diatur adalah `persona` (jika diatur, mode menjadi `gemini+fallback`).
- Fitur login (`/auth/*`), validasi skema JSON respons secara ketat, persistensi sesi di server, serta integrasi API kelompok lain digambarkan sebagai pekerjaan berikutnya.

### 2.3 Struktur folder

| Folder / file | Isi dan tanggung jawab |
|---|---|
| `src/app/_layout.tsx` | Root Stack, `PaperProvider`, `SafeAreaProvider`, `StatusBar`, dan splash handling. |
| `src/app/index.tsx` | Welcome dan pintu masuk ke `/(tabs)`. |
| `src/app/(tabs)/` | `NativeTabs` serta layar Beranda, Progres, dan Profil. |
| `src/app/create-session.tsx` | Form topik, tujuan, tingkat kesulitan, dan PDF picker. |
| `src/app/chat.tsx` | Percakapan, indikator mengetik, pengiriman pesan, dan konfirmasi akhir sesi. |
| `src/app/assessment.tsx` | Skor keseluruhan, metrik, miskonsepsi, konsep perbaikan, dan rekomendasi. |
| `src/components/ui/` | Komponen reusable: `AppButton`, `AppCard`, `ScreenContainer`, `SectionHeader`, `Mascot`, `LoadingState`, `ErrorState`, `EmptyState`, dan `ScoreBar`. |
| `src/data/` | Data awal profil dan riwayat sesi (`mockSessions.ts`). |
| `src/services/` | `apiClient.ts` (`getApiBaseUrl`, `postJson` dengan timeout 10 detik), serta `StudentService` dan `AssessmentService` (terintegrasi API dengan fallback lokal). |
| `src/store/` | Zustand store (`useLearningStore.ts`) dan selector (`selectors.ts`) untuk statistik serta progres. |
| `src/theme/` dan `src/types/` | Design tokens dan tipe domain TypeScript. |
| `src/utils/` | Validasi form, deduplikasi PDF, format ukuran file (`createSession.ts`), dan generator ID unik ber-sequence (`id.ts`). |
| `server/` | Implementasi LumiSeal API (`index.ts`, `openApiSpec.ts`, `personaEngine.ts`, `.env.example`). |
| `__tests__/` dan `test-utils/` | Lima suite Jest (`createSession`, `selectors`, `useLearningStore`, `services`, `welcome`) dan fixture bersama (`fixtures.ts`). |

### 2.4 Alur data

Layar tidak memiliki akses database. Interaksi layar mengubah Zustand store dan memanggil `StudentService` atau `AssessmentService`, yang meneruskan request ke `src/services/apiClient.ts` (`https://navyseal.stei.site/api` atau `EXPO_PUBLIC_API_URL`) dan otomatis jatuh ke fallback lokal apabila jaringan/server gagal. Pemisahan ini menjaga agar perubahan sumber data tidak memaksa perubahan pada komponen layar.

**ALUR INTEGRASI API AKTIF (DENGAN FALLBACK LOKAL)**
```text
Layar -> StudentService / AssessmentService -> apiClient.ts (POST JSON, timeout 10s)
      -> HTTPS navyseal.stei.site/api -> Cloudflare Tunnel -> origin API port 80
      -> JSON response (atau fallback lokal saat gagal) -> Zustand store -> Layar
```

> **Perbaikan yang sudah diterapkan:** Generator ID pada `src/utils/id.ts` menambahkan sequence counter pada timestamp sehingga dua sesi, pesan, atau dokumen yang dibuat dalam milidetik yang sama tidak lagi berbagi ID. Validasi form, format ukuran file, dan deduplikasi PDF juga diekstrak ke `src/utils/createSession.ts` agar dapat diuji secara terpisah.

---

## 3. Arsitektur Navigasi

Navigasi menggunakan file-based routing Expo Router. Root layout memasang `Stack` tanpa header bawaan. Welcome menggunakan `router.replace` untuk masuk ke grup `/(tabs)`, sedangkan halaman detail menggunakan `router.push` atau `router.replace` sesuai alur. Chat dan Penilaian menerima parameter `sessionId` untuk menemukan sesi pada store.

```text
Root Stack (src/app/_layout.tsx)
├─ Welcome (route: /)
├─ Main NativeTabs (route group: /(tabs))
│   ├─ Beranda (index)
│   ├─ Progres (progress)
│   └─ Profil (profile)
└─ Stack Screens
    ├─ Buat Sesi (/create-session — validasi + PDF)
    ├─ Chat Lumi (/chat?sessionId=...)
    └─ Penilaian (/assessment?sessionId=...)

Alur utama: Beranda -> Buat Sesi -> Chat -> Penilaian -> Progres
```

| Route | Navigator / peran | Perpindahan utama |
|---|---|---|
| `/` | Welcome di root Stack | Mulai Belajar -> `replace /(tabs)`. |
| `/(tabs)` | `NativeTabs` | Beranda, Progres, dan Profil. |
| `/(tabs)/progress` | Tab Progres | Membuka Penilaian berdasarkan `sessionId`. |
| `/(tabs)/profile` | Tab Profil | Profil dan ringkasan aktivitas; Logout direncanakan. |
| `/create-session` | Root Stack screen | Beranda -> Buat Sesi -> `replace /chat`. |
| `/chat?sessionId=...` | Root Stack screen | Akhiri & Nilai -> `replace /assessment`. |
| `/assessment?sessionId=...` | Root Stack screen | Menuju `/(tabs)/progress` atau `/(tabs)`. |
| `/login` (rencana) | Auth Stack di dalam root Stack | Belum login -> Login; sukses -> `/(tabs)`. |

### 3.1 Navigasi setelah login tersedia (rencana)

Root layout akan memilih Auth Stack atau Main NativeTabs berdasarkan status pemulihan sesi. Saat token diperiksa, aplikasi menampilkan loading. Pengguna tanpa sesi diarahkan ke `/login`; pengguna dengan sesi valid diarahkan ke `/(tabs)`. Rute utama tidak lagi dapat dibuka tanpa autentikasi, dan Logout mengembalikan pengguna ke `/login`.

---

## 4. Daftar Layar

| Layar | Isi dan fungsi | Data / endpoint |
|---|---|---|
| Welcome | Maskot, nama produk, penjelasan learning by teaching, tombol Mulai Belajar. | Tidak membutuhkan API. |
| Beranda | Sapaan, statistik, tombol Mulai Mengajar, dan lima sesi terbaru. | Zustand; sinkronisasi sesi server direncanakan. |
| Buat Sesi | Input topik dan tujuan, pilihan level, serta beberapa PDF dengan hapus/deduplikasi. | Validasi lokal (`src/utils/createSession.ts`); persistensi server direncanakan. |
| Chat Lumi | Riwayat bubble, indikator berpikir, input multiline, kirim, dan dialog Akhiri. | Aktif: `POST /student/reply` & `POST /assessment/evaluate` (fallback lokal). |
| Hasil Penilaian | Skor total, empat metrik, miskonsepsi, konsep perbaikan, dan rekomendasi. | Membaca hasil `POST /assessment/evaluate` dari Zustand store. |
| Progres | Rata-rata, skor tertinggi, tren, perbandingan topik, miskonsepsi, dan riwayat. | Selector Zustand; persistensi server direncanakan. |
| Profil | Identitas, bio, total sesi, dan sesi selesai. | Target setelah auth: `GET /auth/me`. |
| Login (rencana) | Email, password, validasi, loading, pesan error, dan pemulihan sesi. | Rencana: `POST /auth/login` dan `POST /auth/refresh`. |

### 4.1 Form dan validasi

| Aturan | Perilaku |
|---|---|
| Topik | Wajib, minimal 3 karakter setelah trim; error ditampilkan di bawah input. |
| Tujuan belajar | Wajib, minimal 8 karakter setelah trim. |
| Tingkat kesulitan | `Beginner`/Pemula, `Intermediate`/Menengah, atau `Advanced`/Lanjut. |
| PDF | Opsional dan dapat lebih dari satu; duplikat berdasarkan `name::size` atau `uri` dicegah. |
| Pesan chat | Tombol kirim nonaktif untuk pesan kosong atau ketika Lumi sedang mengetik. |
| Loading/error/empty | Komponen `LoadingState`, `ErrorState`, `EmptyState`, dan banner error chat tersedia. |

### 4.2 Status kondisi antarmuka

Beranda dan Progres memiliki cabang loading, error, dan data kosong. Chat menangkap kegagalan service dan menampilkan pesan yang dapat dipahami pengguna. Penilaian menampilkan `EmptyState` jika `sessionId` tidak ditemukan atau sesi belum selesai. Penanganan cache dan validasi skema untuk API kelompok lain akan ditambahkan bersama integrasi lintas kelompok.

---

## 5. Login dan Autentikasi (Rencana)

> **Status kontrak login:** OpenAPI LumiSeal v0.2.0 belum memiliki endpoint autentikasi. Seluruh route `/auth` pada bagian ini adalah rencana kontrak untuk rilis berikutnya dan belum dapat dipanggil. Nama field, masa berlaku token, serta respons final harus ditetapkan pada OpenAPI sebelum implementasi mobile.

### 5.1 Endpoint yang direncanakan

| Metode dan route rencana | Fungsi yang dijanjikan | Status |
|---|---|---|
| `POST /auth/register` | Membuat akun dengan nama, email, dan password. | Rencana; belum ada di v0.2.0. |
| `POST /auth/login` | Memvalidasi kredensial dan mengembalikan access/refresh token. | Rencana; belum ada di v0.2.0. |
| `POST /auth/refresh` | Mengganti access token dengan refresh token yang valid. | Rencana; belum ada di v0.2.0. |
| `POST /auth/logout` | Mencabut sesi/refresh token pada server. | Rencana; belum ada di v0.2.0. |
| `GET /auth/me` | Mengambil profil pengguna yang sedang login. | Rencana; belum ada di v0.2.0. |

### 5.2 Alur aplikasi yang akan diterapkan

1. Aplikasi membuka layar loading dan membaca refresh token dari penyimpanan terenkripsi perangkat.
2. Jika token tersedia, aplikasi memanggil `POST /auth/refresh`. Sesi valid membuka Main NativeTabs; sesi tidak valid membuka Login.
3. Form Login memvalidasi format email dan password, lalu memanggil `POST /auth/login` dengan loading dan pesan error umum.
4. Access token disimpan di memori; refresh token disimpan dengan mekanisme secure storage. `apiClient.ts` menambahkan `Authorization: Bearer <access-token>`.
5. Respons `401` memicu satu refresh dan satu retry. Jika refresh gagal, token dihapus dan pengguna dikembalikan ke Login.
6. Logout memanggil `POST /auth/logout`, menghapus token perangkat, membersihkan state akun, lalu kembali ke Login.

### 5.3 Berkas mobile yang akan ditambahkan / diperluas

| Berkas rencana | Tanggung jawab |
|---|---|
| `src/app/login.tsx` | Form Login dan navigasi setelah autentikasi. |
| `src/services/apiClient.ts` (diperluas) | Menambahkan header `Authorization`, refresh token, retry `401`, validasi JSON, dan error mapping. |
| `src/services/authService.ts` | Fungsi `register`, `login`, `refresh`, `logout`, dan `me`. |
| `src/store/useAuthStore.ts` | Status `restoring`, `signedOut`, `signedIn`, profil, serta token di memori. |
| Secure token storage | Menyimpan refresh token; token tidak ditanam sebagai variabel `EXPO_PUBLIC_*`. |

---

## 6. API Sendiri

### 6.1 Akses dan konvensi

| Item | Nilai |
|---|---|
| Base URL produksi | `https://navyseal.stei.site/api` |
| Swagger UI | `https://navyseal.stei.site/api/docs` |
| OpenAPI | `https://navyseal.stei.site/api/openapi.json` |
| Versi API | LumiSeal API `0.2.0`; OpenAPI `3.0.3` |
| Origin API | HTTP port `80` (`server/index.ts`). aaPanel port 1122 adalah administrasi, bukan API. |
| Format | JSON; `Content-Type: application/json` untuk `POST`. |
| Metode yang diumumkan CORS | `GET, POST, OPTIONS`; header `Content-Type` dan `Authorization`. |
| Autentikasi v0.2.0 | Belum ada security scheme pada OpenAPI; `Authorization` digunakan setelah auth tersedia. |

### 6.2 Endpoint yang tersedia

| Endpoint | Fungsi | Request dan respons |
|---|---|---|
| `GET /health` | Memeriksa service, port, mode aktif, dan timestamp. | Tanpa body; `200` berisi `ok`, `service`, `port`, `mode`, `timestamp`. |
| `POST /student/reply` | Menghasilkan satu pertanyaan/balasan Lumi berdasarkan sesi dan riwayat. | `SessionRequest`; `200 StudentReply`; `400` payload tidak valid. |
| `POST /assessment/evaluate` | Menilai penjelasan berdasarkan sesi dan transkrip. | `SessionRequest`; `200 Assessment`; `400` payload tidak valid. |

### 6.3 SessionRequest

| Field | Tipe / isi |
|---|---|
| `session.id` | `string`; ID sesi. |
| `session.topic` | `string`; topik yang diajarkan. |
| `session.objectives` | `string`; tujuan belajar. |
| `session.difficulty` | `Beginner`, `Intermediate`, atau `Advanced`. |
| `messages` | Array `ChatMessage`; dapat kosong untuk balasan pembuka. |
| `ChatMessage` | `id`, `sender`, `text`, `createdAt` (`date-time`), dan `replyType` opsional. |

Peran `sender`: `user` adalah pengajar/pemberi penjelasan; `student` adalah Lumi sebagai murid.

### 6.4 Bentuk respons

| Schema | Field dan tipe |
|---|---|
| `StudentReply` | `text: string`. `replyType: string` enum `clarify`, `probe-deeper`, `ask-example`, `check-understanding`, atau `wrap-up`. |
| `Assessment` - skor | `overall`, `conceptualAccuracy`, `completeness`, `clarity`, `useOfExamples`: `number`. |
| `Assessment` - daftar | `misconceptions`, `conceptsToImprove`, `recommendations`: array dengan item `string`. |

### 6.5 Contoh request dan respons

**Health check**
```http
GET https://navyseal.stei.site/api/health
```
```json
{
  "ok": true,
  "service": "lumiseal-api",
  "port": 80,
  "mode": "persona",
  "timestamp": "<timestamp server>"
}
```

**Balasan Lumi**
```http
POST https://navyseal.stei.site/api/student/reply
Content-Type: application/json

{
  "session": {
    "id": "session-1",
    "topic": "Fotosintesis",
    "objectives": "Menjelaskan peran cahaya dan klorofil.",
    "difficulty": "Beginner"
  },
  "messages": [
    {
      "id": "msg-1",
      "sender": "user",
      "text": "Fotosintesis memakai cahaya dan klorofil.",
      "createdAt": "2026-12-03T00:00:00.000Z"
    }
  ]
}
```
```json
{
  "text": "Kalau dipakai di situasi nyata, bagian mana yang paling kelihatan cara kerjanya?",
  "replyType": "ask-example"
}
```

**Evaluasi penjelasan (`personaEngine.ts`)**
```http
POST https://navyseal.stei.site/api/assessment/evaluate
Content-Type: application/json
```
*(Menggunakan body `SessionRequest` seperti contoh sebelumnya)*
```json
{
  "overall": 52,
  "conceptualAccuracy": 63,
  "completeness": 50,
  "clarity": 58,
  "useOfExamples": 35,
  "misconceptions": [
    "Penjelasan tentang Fotosintesis masih terlalu singkat sehingga hubungan sebab-akibat antarbagian belum terlihat jelas."
  ],
  "conceptsToImprove": [
    "Cakupan poin pada tujuan belajar \"Fotosintesis\" masih bisa diperdalam.",
    "Penggunaan contoh konkret atau analogi sehari-hari untuk memperjelas konsep."
  ],
  "recommendations": [
    "Mulailah dengan menjelaskan definisi inti dalam 1-2 kalimat sederhana, lalu lengkapi dengan contoh sederhana."
  ]
}
```

---

## 7. Hasil Pengujian Mobile dan Pekerjaan Lanjutan

| Pengujian | Hasil (3 Desember 2026) |
|---|---|
| Jest (`npm run test:coverage`) | **5 suite dan 22 test lulus**; mencakup validasi, PDF, generator ID, selector, store, services (`apiClient` + fallback), dan `WelcomeScreen`. |
| Coverage terkonfigurasi | **Statement 89,56%** (`utils` 100%, `store` 96,55%, `services` 88,39%); route, mock data, theme, dan types dikecualikan. |
| Lint dan TypeScript | `npm run lint` (`expo lint`) dan `npx tsc --noEmit` **lulus** (0 error). |
| Web export | `npx expo export --platform web` **berhasil** mem-bundle seluruh route ke `dist/`. |
| Expo Doctor | `19/20` pemeriksaan lulus; hanya terdapat pembaruan patch minor pada `expo` (`58.1.0` -> `~58.1.1`) dan `expo-router` (`58.0.33` -> `~58.0.34`). |

### 7.1 Pekerjaan lanjutan

1. Menambahkan validasi skema JSON respons secara eksplisit dan pesan error jaringan yang lebih rinci pada `src/services/apiClient.ts`, serta file `.env.example` di root untuk `EXPO_PUBLIC_API_URL`.
2. Menetapkan kontrak `/auth` pada OpenAPI sebelum membangun layar Login, `authService.ts`, `useAuthStore.ts`, dan protected routes.
3. Menambahkan persistensi sesi/profil di server, uji integrasi mobile-to-API, uji fungsional perangkat, serta integrasi nyata dengan minimal dua API kelompok lain.
