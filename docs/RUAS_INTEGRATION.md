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
  └── GET  /api/integrations/ruas/study-cases           (Bearer LumiSeal + AsyncStorage cache)
        │
        ▼
LumiSeal Backend Proxy (server/ruasClient.ts & server/index.ts)
  ├── TTL Cache (5 menit) + Timeout (8 detik) + Stale-While-Error Fallback
  ├── Publik RUAS:
  │     ├── GET /api/incidents
  │     ├── GET /api/environment/weather
  │     └── GET /api/credibility/guide  (200 OK: version "1.0")
  ├── API Key "integrasi" (RUAS_INTEGRATION_API_KEY):
  │     └── GET  /api/developer/usage
  └── API Key "mitra"/"bisnis" opsional (RUAS_RISK_API_KEY, scope: risk:read):
        └── GET /api/road-risks
```

- **API key RUAS tidak pernah ditanam di aplikasi mobile (`EXPO_PUBLIC_*`) maupun di-commit ke Git.** Semua kredensial hanya dibaca dari `server/.env`.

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
| `integrasi` (contoh: `NavySeal`, kuota 10.000/hari) | `certifications:write` | `GET /api/developer/usage` | Jika `429`, patuhi `Retry-After` |
| `mitra` / `bisnis` (opsional) | `risk:read` | `GET /api/developer/usage`, `GET /api/road-risks` | Jika belum ada scope `risk:read`, studi kasus & saran outdoor tetap jalan memakai data cuaca/insiden publik |

---

## 3. Endpoint Proxy LumiSeal (`server/`)

Semua endpoint membutuhkan `Authorization: Bearer <accessToken>` milik akun LumiSeal yang login.

1. **`GET /api/integrations/ruas/status`**
   - Mengecek `GET /api/developer/usage` (tidak mengurangi kuota RUAS) dan `GET /api/credibility/guide`.
2. **`GET /api/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000`**
   - Mengambil kejadian aktif, cuaca, dan versi panduan aktual (`guide.version`) dari RUAS (+ `road-risks` bila `RUAS_RISK_API_KEY` aktif).
   - **Cache & Fallback:** TTL cache backend **5 menit** (`RUAS_CACHE_TTL_MS=300000`), timeout **8 detik** (`RUAS_TIMEOUT_MS=8000`), stale fallback saat gangguan, serta cache `AsyncStorage` (`lumiseal-ruas-cache-v1`) di perangkat.

---

## 4. Kontak Kelompok Penyedia & Skenario Demo (Bagian B)

- **Penyedia API:** Kelompok **RUAS** (`https://antislop.stei.fun/api`, repo `https://github.com/Skyx59/ruas`) — PIC/Kontak: *(isi kontak PIC kelompok RUAS sebelum pengumpulan akhir)*.
- **Akun Uji:** Buat akun LumiSeal via layar **Register**.
- **Skenario Demo (Bagian B):**
  1. Buka **Buat Sesi** → tab **RUAS** → pilih **Panduan Pelaporan Kondisi Jalan RUAS (v1.0)** atau salah satu studi kasus kejadian RUAS.
  2. Ajarkan `incident_type` (`flood`, `traffic`, `obstacle`) dan `severity` (`low`, `medium`, `high`) ke Lumi lalu akhiri sesi untuk melihat hasil evaluasi di layar **Penilaian**.
