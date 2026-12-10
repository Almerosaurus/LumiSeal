# Integrasi LumiSeal dengan API Kelompok RUAS

Dokumen ini menjelaskan integrasi outbound **LumiSeal** (OpenAPI `0.6.0`) terhadap API kelompok **RUAS** (*Risk-Aware Urban Route Recommendation System*, repositori `https://github.com/Skyx59/ruas`, produksi `https://antislop.stei.fun/api`).

> [!NOTE]
> Integrasi ini bersifat **dua arah** di level ekosistem:
> - **Inbound (RUAS → LumiSeal):** Layanan integrasi RUAS (`antislop-int.stei.fun`) memanggil Partner API LumiSeal (`/api/v1/sessions/*`) menggunakan `X-API-Key`. Lihat [PARTNER_API.md](./PARTNER_API.md).
> - **Outbound (LumiSeal → RUAS):** Backend LumiSeal (`server/ruasClient.ts`) memanggil Core RUAS (`https://antislop.stei.fun/api`) sebagai BFF proxy untuk aplikasi mobile LumiSeal.

---

## 1. Arsitektur & Prinsip Keamanan

```text
Mobile LumiSeal (Expo)
  ├── GET  /api/integrations/ruas/status                (Bearer LumiSeal)
  ├── GET  /api/integrations/ruas/study-cases           (Bearer LumiSeal + AsyncStorage cache)
  ├── POST /api/integrations/ruas/certifications        (Bearer LumiSeal + Outbox fallback)
  └── POST /api/integrations/ruas/certifications/retry  (Bearer LumiSeal, idempoten)
        │
        ▼
LumiSeal Backend Proxy (server/ruasClient.ts & server/index.ts)
  ├── TTL Cache (5 menit) + Timeout (8 detik) + Stale-While-Error Fallback
  ├── Pending Certification Outbox persisten di JsonStore (ruasCertificationOutbox)
  ├── Pemetaan akun: users.ruasUserId (PATCH /api/profile)
  ├── Publik RUAS:
  │     ├── GET /api/incidents
  │     ├── GET /api/environment/weather
  │     └── GET /api/credibility/guide  (200 OK: version "1.0")
  ├── API Key "integrasi" (RUAS_INTEGRATION_API_KEY, scope: certifications:write):
  │     ├── GET  /api/developer/usage
  │     └── POST /api/credibility/certifications
  └── API Key "mitra"/"bisnis" opsional (RUAS_RISK_API_KEY, scope: risk:read):
        └── GET /api/road-risks
```

- **API key RUAS tidak pernah ditanam di aplikasi mobile (`EXPO_PUBLIC_*`) maupun di-commit ke Git.** Semua kredensial hanya dibaca dari `server/.env`.
- **Skor & Miskonsepsi sertifikasi berasal dari server LumiSeal:** Endpoint `POST /api/integrations/ruas/certifications` mengambil `session.assessment.overall` dari `JsonStore` dan menghitung `misconceptionCodes` wajib (`incident_type`, `severity`) melalui `computeMisconceptionCodes()` untuk dikirim ke field `misconceptions` RUAS.
- **Tidak pernah menampilkan “Tersertifikasi” palsu:** Jika RUAS mengembalikan `503`/timeout/jaringan/`429`, LumiSeal menyimpan hasil ke outbox dan mengembalikan HTTP `202` (`status: 'pending_sync'`) agar UI menampilkan status **“Menunggu Sinkronisasi”**.

---

## 2. Konfigurasi `server/.env`

Salin `server/.env.example` menjadi `server/.env` pada host backend (tidak di-commit):

```dotenv
RUAS_BASE_URL=https://antislop.stei.fun/api
RUAS_INTEGRATION_API_KEY=<isi_key_integrasi_dari_ruas>
# Opsional: isi jika mendapat API key jenis mitra/bisnis dengan scope risk:read
RUAS_RISK_API_KEY=
RUAS_TIMEOUT_MS=8000
RUAS_CACHE_TTL_MS=300000
# Opsional: set true hanya untuk simulasi API RUAS mati saat demo outbox
RUAS_SIMULATE_UNAVAILABLE=false
```

### Status Scope API Key RUAS & Kuota

| Tipe Key RUAS | Scope | Endpoint yang Diizinkan | Kuota & 429 |
|---|---|---|---|
| `integrasi` (contoh: `NavySeal`, kuota 10.000/hari) | `certifications:write` | `GET /api/developer/usage`, `POST /api/credibility/certifications` | Jika `429`, patuhi `Retry-After` dan antrekan di outbox |
| `mitra` / `bisnis` (opsional) | `risk:read` | `GET /api/developer/usage`, `GET /api/road-risks` | Jika belum ada scope `risk:read`, studi kasus & saran outdoor tetap jalan memakai data cuaca/insiden publik |

---

## 3. Endpoint Proxy LumiSeal (`server/`)

Semua endpoint membutuhkan `Authorization: Bearer <accessToken>` milik akun LumiSeal yang login.

1. **`GET /api/integrations/ruas/status`**
   - Mengecek `GET /api/developer/usage` (tidak mengurangi kuota RUAS) dan `GET /api/credibility/guide`.
2. **`GET /api/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000`**
   - Mengambil kejadian aktif, cuaca, dan versi panduan aktual (`guide.version`) dari RUAS (+ `road-risks` bila `RUAS_RISK_API_KEY` aktif).
   - **Cache & Fallback:** TTL cache backend **5 menit** (`RUAS_CACHE_TTL_MS=300000`), timeout **8 detik** (`RUAS_TIMEOUT_MS=8000`), stale fallback saat gangguan, serta cache `AsyncStorage` (`lumiseal-ruas-cache-v1`) di perangkat.
3. **`POST /api/integrations/ruas/certifications`**
   - Body: `{ "sessionId": "<id_sesi_lumiseal>", "ruasUserId": "<uuid_v4_ruas>", "guideVersion": "<opsional>" }`.
   - Memvalidasi kepemilikan sesi, status `completed`, dan `assessment`, lalu memanggil `POST /api/credibility/certifications` di Core RUAS (idempoten per `session_id`):
     ```json
     {
       "session_id": "session-123",
       "user_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
       "guide_version": "1.0",
       "score": 82,
       "misconceptions": []
     }
     ```
   - **Respons & Error Mapping:**
     - `200`: `{ "status": "synced", "certification": { ... }, "session": { ... } }`
     - `202`: `{ "status": "pending_sync", "pending": { ... }, "session": { ... }, "retryAfterSeconds?": 120 }` saat RUAS `503`/timeout/jaringan/`429`.
     - `409`: Konflik hasil/sudah lulus/jeda 24 jam (ditandai `status: 'conflict'`, tidak di-retry otomatis).
     - `429`: Bila user mencoba kirim ulang sebelum cooldown `Retry-After` berakhir.
     - `404` / `400` / `502`: Kesalahan user ID tidak ditemukan, payload tidak valid, atau API key ditolak.
4. **`POST /api/integrations/ruas/certifications/retry`**
   - Body opsional: `{ "sessionId": "<id_sesi>" }`.
   - Mencoba ulang entri outbox milik pengguna yang berstatus `pending_sync` dan telah melewati jendela `Retry-After`.
5. **Pemetaan Akun (`lumisealUserId ↔ ruasUserId`):**
   - Disimpan pada profil LumiSeal melalui `PATCH /api/profile` dengan `{ "ruasUserId": "<uuid_v4>" }` (atau `null` untuk memutus tautan) dan dapat diatur dari tab **Profil**.

---

## 4. Kontak Kelompok Penyedia & Skenario Demo (Bagian B)

- **Penyedia API:** Kelompok **RUAS** (`https://antislop.stei.fun/api`, repo `https://github.com/Skyx59/ruas`) — PIC/Kontak: *(isi kontak PIC kelompok RUAS sebelum pengumpulan akhir)*.
- **Akun Uji:** Buat akun LumiSeal via layar **Register**, lalu tautkan UUID akun uji RUAS di tab **Profil**.
- **Skenario Demo (Bagian B):**
  1. Di tab **Profil**, simpan `RUAS User ID (UUIDv4)` uji.
  2. Buka **Buat Sesi** → tab **RUAS** → pilih **Panduan Pelaporan Kondisi Jalan RUAS (v1.0)**.
  3. Ajarkan `incident_type` (`flood`, `traffic`, `obstacle`) dan `severity` (`low`, `medium`, `high`) ke Lumi hingga skor ≥ 75 tanpa miskonsepsi wajib.
  4. Klik **Kirim Hasil ke RUAS** → verifikasi badge **Tersertifikasi** dari respons RUAS.
  5. Jalankan backend dengan `RUAS_SIMULATE_UNAVAILABLE=true` pada sesi lain → kirim hasil → verifikasi status **Menunggu Sinkronisasi** (bukan Tersertifikasi), lalu matikan simulasi dan klik **Coba Kirim Ulang ke RUAS**.
